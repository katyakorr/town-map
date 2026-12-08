const fs = require('node:fs/promises');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { PGlite } = require('@electric-sql/pglite');
const { transform } = require('esbuild');
const { assets } = require('../backend/models');
const { hotelQr, qrPath } = require('../backend/hotel-qr');
const { placeData, routeData } = require('../backend/site-data');
const vendorAssets = require('../backend/vendor-assets');

const root = path.resolve(__dirname, '..');
const frontend = path.join(root, 'frontend');
const output = path.join(root, 'dist');
const migrations = path.join(root, 'backend/migrations');
const read = file => fs.readFile(file, 'utf8');

async function restoreDump(db) {
    const dump = (await read(path.join(root, 'kolomnabackup.sql'))).replaceAll('\r\n', '\n');
    let position = 0;
    for (const match of dump.matchAll(/^(COPY public\.\w+ \([^\n]+\)) FROM stdin;\n([\s\S]*?)^\\\.$/gm)) {
        await db.exec(dump.slice(position, match.index));
        await db.query(`${match[1]} FROM '/dev/blob'`, [], { blob: new Blob([match[2]]) });
        position = match.index + match[0].length;
    }
    await db.exec(dump.slice(position));
    for (const file of (await fs.readdir(migrations)).filter(file => file.endsWith('.sql')).sort()) {
        await db.exec(await read(path.join(migrations, file)));
    }
}

const relativeAsset = value => value?.replace(/^\/(?!\/)/, '') ?? null;

function staticPlace(row) {
    const place = placeData(row);
    for (const field of ['image_url', 'image_2_url', 'model_3d', 'model_poster']) {
        place[field] = relativeAsset(place[field]);
    }
    if (place.model_winter) {
        place.model_winter.src = relativeAsset(place.model_winter.src);
        place.model_winter.poster = relativeAsset(place.model_winter.poster);
    }
    return place;
}

async function buildSnapshot() {
    const db = await PGlite.create();
    try {
        await restoreDump(db);
        const { rows: places } = await db.query(`
            SELECT p.id, p.name, p.description, p.facts, p.address, p.latitude, p.longitude,
                   p.place_type_id, p.image_url, p.image_2_url, pt.name AS type_name
            FROM public.place p LEFT JOIN public.place_type pt ON pt.id = p.place_type_id
            ORDER BY p.id
        `);
        const { rows: routes } = await db.query(`
            SELECT r.id, r.name, r.description, r.length_km, r.season, r.image_url, rc.name AS category
            FROM public.route r LEFT JOIN public.route_category rc ON rc.id = r.route_category_id
            ORDER BY r.id
        `);
        const { rows: stops } = await db.query(`
            SELECT rp.route_id, rp.place_id, rp.order_number, rp.arrival_time, rp.stay_minutes,
                   p.name, p.latitude::float8, p.longitude::float8
            FROM public.route_point rp JOIN public.place p ON p.id = rp.place_id
            ORDER BY rp.route_id, rp.order_number
        `);
        return {
            places: places.map(staticPlace),
            routes: routes.map(route => {
                const points = stops.filter(stop => stop.route_id === route.id);
                return {
                    ...routeData(route),
                    image_url: relativeAsset(route.image_url),
                    points,
                    points_count: points.length,
                    total_minutes: points.reduce((total, point) => total + (point.stay_minutes ?? 0), 0)
                };
            })
        };
    } finally {
        await db.close();
    }
}

async function writeBundle(index, pattern, loader, destination) {
    const files = [...index.matchAll(pattern)].map(match => match[1]);
    if (!files.length) throw new Error(`В index.html нет файлов для сборки ${loader}`);
    const sources = await Promise.all(files.map(file => read(path.join(frontend, file))));
    const { code } = await transform(sources.join(loader === 'js' ? '\n;\n' : '\n'), {
        loader, charset: 'utf8', minifySyntax: true, minifyWhitespace: true
    });
    const version = createHash('sha256').update(code).digest('hex').slice(0, 12);
    const file = `${loader}/guide.${version}.${loader}`;
    await fs.writeFile(path.join(destination, file), code);
    const tag = loader === 'js' ? `<script src="${file}" defer></script>` : `<link rel="stylesheet" href="${file}">`;
    let first = true;
    return index.replace(pattern, () => {
        if (!first) return '';
        first = false;
        return tag;
    });
}

async function writeSite(snapshot, destination) {
    const copy = async (file, name) => {
        const target = path.join(destination, name);
        await fs.mkdir(path.dirname(target), { recursive: true });
        await fs.copyFile(file, target);
    };
    for (const directory of ['css', 'data', 'fonts', 'js', 'media']) {
        await fs.cp(path.join(frontend, directory), path.join(destination, directory), {
            recursive: true,
            filter: file => !path.basename(file).startsWith('.')
        });
    }
    await copy(path.join(frontend, 'credits.html'), 'credits.html');
    for (const [name, file] of Object.entries(vendorAssets)) await copy(file, `vendor/${name}`);
    for (const asset of assets) {
        for (const { file, src } of Object.values(asset.variants)) {
            await copy(file, relativeAsset(src).split('?')[0]);
        }
    }
    let index = await read(path.join(frontend, 'index.html'));
    const bootScript = '<script src="js/season.js"></script>';
    if (!index.includes(bootScript)) throw new Error('В index.html не найден скрипт сезонного оформления');
    const season = await read(path.join(frontend, 'js/season.js'));
    const boot = await transform(`window.SITE_CONFIG = { dataMode: "static" };\n${season}`, {
        loader: 'js', charset: 'utf8', minifySyntax: true, minifyWhitespace: true
    });
    index = index.replace(bootScript, () => `<script>${boot.code}</script>`);
    index = await writeBundle(index, /<link rel="stylesheet" href="(css\/[^"]+)">/g, 'css', destination);
    index = await writeBundle(index, /<script src="((?:js|data)\/[^"]+)"><\/script>/g, 'js', destination);
    await fs.writeFile(path.join(destination, 'index.html'), index);
    await fs.writeFile(path.join(destination, 'data/site.json'), JSON.stringify(snapshot));
    await fs.mkdir(path.dirname(path.join(destination, qrPath)), { recursive: true });
    await fs.writeFile(path.join(destination, qrPath), hotelQr());
    await fs.writeFile(path.join(destination, '.nojekyll'), '');
}

async function checkAssets(snapshot, destination) {
    const photosAndModels = snapshot.places.flatMap(place => [
        place.image_url, place.image_2_url, place.model_3d, place.model_poster,
        place.model_winter?.src, place.model_winter?.poster
    ]);
    const covers = snapshot.routes.map(route => route.image_url);
    for (const asset of new Set([...photosAndModels, ...covers].filter(Boolean))) {
        await fs.access(path.join(destination, asset.split('?')[0]));
    }
}

async function main() {
    const snapshot = await buildSnapshot();
    if (!snapshot.places.some(place => place.facts) || !snapshot.routes.length) {
        throw new Error('В сборку не попали описания или маршруты');
    }
    const temporary = await fs.mkdtemp(path.join(root, 'dist-'));
    try {
        await writeSite(snapshot, temporary);
        await checkAssets(snapshot, temporary);
        await fs.rm(output, { recursive: true, force: true });
        await fs.rename(temporary, output);
    } finally {
        await fs.rm(temporary, { recursive: true, force: true });
    }
    console.log(`dist: ${snapshot.places.length} мест, ${snapshot.routes.length} маршрутов`);
}

main().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
