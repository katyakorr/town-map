function walkCardMapLayers(base, position, width, height) {
    const groupOrder = ['green', 'water', 'buildings', 'path', 'road', 'main', 'wall'];
    return groupOrder.map(kind => {
        const shapes = (base.groups[kind] || []).map(shape => {
            const rings = (shape.type === 'Polygon' ? shape.coordinates : [shape.coordinates])
                .map(ring => ring.map(([lng, lat]) => position([lat, lng])));
            const points = rings.flat();
            if (points.every(([x]) => x < 0) || points.every(([x]) => x > width)
                || points.every(([, y]) => y < 0) || points.every(([, y]) => y > height)) return '';
            const part = rings.map(ring => `M${ring.map(point => point.join(',')).join('L')}${shape.type === 'Polygon' ? 'Z' : ''}`);
            return `<path d="${part.join(' ')}"/>`;
        }).join('');
        return `<g class="map-${kind}">${shapes}</g>`;
    }).join('');
}

function walkCardDiagram(stops, path, base) {
    const width = 500, height = 280, padding = 47;
    const longitudeScale = Math.cos(stops[0][0] * Math.PI / 180);
    const project = ([lat, lng]) => [lng * longitudeScale, -lat];
    const line = (path || stops).map(project);
    const locations = stops.map(project);
    const points = [...line, ...locations];
    const xs = points.map(point => point[0]);
    const ys = points.map(point => point[1]);
    const left = Math.min(...xs), top = Math.min(...ys);
    const spanX = Math.max(...xs) - left, spanY = Math.max(...ys) - top;
    const scale = spanX || spanY
        ? Math.min((width - padding * 2) / spanX, (height - padding * 2) / spanY) : 1;
    const fit = ([x, y]) => [
        Math.round((x - left) * scale + (width - spanX * scale) / 2),
        Math.round((y - top) * scale + (height - spanY * scale) / 2)
    ];
    const position = pair => fit(project(pair));
    const labels = [];
    const markers = locations.map((location, index) => {
        const [x, y] = fit(location);
        const offsets = [[0, 0], [0, -26], [0, 26], [-26, 0], [26, 0], [-26, -26], [26, -26]];
        const label = offsets.map(([dx, dy]) => [x + dx, y + dy]).find(([lx, ly]) =>
            lx > 13 && lx < width - 13 && ly > 13 && ly < height - 13
            && labels.every(([px, py]) => Math.hypot(lx - px, ly - py) >= 24)) || [x, y];
        labels.push(label);
        const [lx, ly] = label;
        return `<line x1="${x}" y1="${y}" x2="${lx}" y2="${ly}" stroke="#772826" stroke-width="2"/>
            <circle cx="${lx}" cy="${ly}" r="10" fill="#fff" stroke="#772826" stroke-width="2"/>
            <text x="${lx}" y="${ly}" dy=".35em" text-anchor="middle" fill="#772826" font-size="14" font-weight="700">${index + 1}</text>`;
    }).join('');

    const streets = base ? base.labels.map(([name, lat, lng, type]) => {
        const [x, y] = position([lat, lng]);
        const label = name.replace(/улица/g, 'ул.');
        const margin = label.length * 3.4 + 6;
        if (x < margin || x > width - margin || y < 22 || y > height - 18
            || labels.some(([lx, ly]) => Math.abs(lx - x) < margin && Math.abs(ly - y) < 20)) return '';
        return `<text class="map-label ${type === 'river' ? 'map-river' : ''}" x="${x}" y="${y}">${esc(label)}</text>`;
    }).join('') : '';

    const meters = 100 * scale / 111195 < 30 ? 200 : 100;
    const scaleWidth = Math.round(meters * scale / 111195);
    const track = line.map(point => fit(point).join(',')).join(' ');
    return `<svg class="walk-map" viewBox="0 0 ${width} ${height}" role="img" aria-label="Пешеходный маршрут с пронумерованными остановками">
        <rect class="map-paper" width="${width}" height="${height}"/>
        ${base ? walkCardMapLayers(base, position, width, height) : ''}${streets}
        <polyline class="map-track-outline" points="${track}"/>
        <polyline class="map-track${path ? '' : ' map-track-dashed'}" points="${track}"/>
        ${markers}
        <g class="map-key" transform="translate(${width - 25} 14)"><text y="11" text-anchor="middle">С</text>
            <path d="M0 17l-5 12 5-3 5 3Z"/></g>
        ${scaleWidth > 0 ? `<g class="map-key" transform="translate(10 ${height - 15})"><path d="M0-3v3h${scaleWidth}v-3" fill="none" stroke="currentColor"/>
            <text y="-7">${meters} м</text></g>` : ''}</svg>`;
}

function walkCardHasRetracing(path) {
    const segments = new Set();
    for (let i = 1; i < path.length; i++) {
        const from = path[i - 1].join(','), to = path[i].join(',');
        if (from !== to && segments.has(`${to};${from}`)) return true;
        segments.add(`${from};${to}`);
    }
    return false;
}

function walkCardHtml(route, path, stops, base) {
    const { walking, sightseeing, total } = routeTimes(route);
    const hasDiagram = stops.length > 1 && stops.every(Boolean);
    const rows = route.points.map(point => {
        const note = routeVisitNote(route, point);
        const time = [point.arrival_time?.slice(0, 5), point.stay_minutes && `${fmtDuration(point.stay_minutes)} на месте`].filter(Boolean).join(' · ');
        return `<li><div><h2>${esc(point.name)}</h2>
            <p>${esc(placeAddress(point.place) || 'Адрес уточняется')}</p>
            ${note ? `<p>${esc(note)}</p>` : ''}</div>${time ? `<span class="time">${esc(time)}</span>` : ''}</li>`;
    }).join('');

    return `<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(route.name)} — Городские тропы</title><style>
    * { box-sizing: border-box; }
    body { margin: auto; max-width: 760px; padding: 28px clamp(16px, 5vw, 36px); background: #f7f1e7; color: #29231f; font: 16px/1.45 system-ui, sans-serif; }
    header { border-top: 2px solid #772826; padding-top: 14px; }
    h1, h2, p, figure { margin: 0; }
    h1 { margin: 7px 0 15px; font: 500 clamp(32px, 7vw, 52px)/1 Georgia, serif; }
    h2 { margin-bottom: 4px; font: 600 21px/1.2 Georgia, serif; }
    .stats { line-height: 1.65; }
    figure { margin: 17px 0; border: 1px solid #c1afa0; break-inside: avoid; }
    .walk-map { display: block; width: 100%; height: auto; overflow: hidden; }
    .map-paper { fill: #eee8dc; }
    .map-green { fill: #dfe4d3; }
    .map-water { fill: #bfd5d9; }
    .map-buildings { fill: #d6cbbd; }
    .map-water, .map-buildings, .map-green { fill-rule: evenodd; }
    .map-path, .map-road, .map-main, .map-wall, .map-track, .map-track-outline { fill: none; stroke-linecap: round; stroke-linejoin: round; }
    .map-path { stroke: #faf7f0; stroke-width: 1.5; }
    .map-road { stroke: #fffaf1; stroke-width: 4; }
    .map-main { stroke: #fffaf1; stroke-width: 6; }
    .map-wall { stroke: #b28e78; stroke-width: 1.6; }
    .map-label, .map-key { fill: #54473d; font-size: 13px; paint-order: stroke; stroke: #fffaf1; stroke-width: 2.4; stroke-linejoin: round; }
    .map-label { text-anchor: middle; }
    .map-river { fill: #365f6a; font-style: italic; }
    .map-key { color: #54473d; font-weight: 650; }
    .map-track-outline { stroke: #fffaf1; stroke-width: 7; }
    .map-track { stroke: #772826; stroke-width: 4; }
    .map-track-dashed { stroke-dasharray: 4 4; }
    figcaption { padding: 8px 11px; border-top: 1px solid #c1afa0; }
    figcaption strong { display: block; color: #772826; }
    a { color: #772826; text-underline-offset: .18em; }
    figcaption, footer, .note { color: #625348; font-size: 13px; }
    ol { counter-reset: stop; margin: 17px 0; padding: 0; list-style: none; }
    li { counter-increment: stop; display: grid; grid-template-columns: 30px minmax(0,1fr) auto; gap: 8px; padding: 11px 0; border-top: 1px solid #c1afa0; break-inside: avoid; }
    li::before { content: counter(stop); display: grid; place-items: center; width: 26px; height: 26px; border: 1px solid #772826; border-radius: 50%; color: #772826; font-weight: 700; }
    li p + p { margin-top: 5px; }
    .time { font-size: 13px; white-space: nowrap; }
    footer { display: flex; flex-wrap: wrap; gap: 4px 12px; align-items: baseline; }
    button { font: inherit; margin-top: 17px; padding: 8px 12px; border: 1px solid #772826; border-radius: 4px; background: #772826; color: #fff; cursor: pointer; }
    @media (max-width: 420px) { li { grid-template-columns: 30px minmax(0,1fr); } .time { grid-column: 2; } }
    @media print { @page { margin: 12mm; } body { padding: 0; background: #fff; } .walk-map { height: 170px; } button { display: none; } }
</style></head>
<body><header><p>Городские тропы · Коломна</p><h1>${esc(route.name)}</h1>
<p class="stats">${[route.length_km != null && fmtKm(route.length_km), walking !== null && `${formatEstimatedTime(walking)} пешком`,
    sightseeing !== null && `${fmtDuration(sightseeing)} на остановках`, total !== null && `${formatEstimatedTime(total)} всего`].filter(Boolean).join(' · ')}</p></header>
${hasDiagram ? `<figure>${walkCardDiagram(stops, path, base)}<figcaption>
    <strong>Порядок остановок: ${stops.map((_, i) => i + 1).join(' → ')}</strong>
    ${path && walkCardHasRetracing(path) ? 'На отдельных участках прогулка проходит по одной и той же улице в обе стороны.' : ''}
    ${path ? '' : 'Пунктир показывает порядок остановок. Пешие переходы не построены.'}</figcaption></figure>` : ''}
${route.points.some(point => point.arrival_time) ? '<p class="note">В списке — пример расписания с паузами. Время в сводке — переходы и остановки.</p>' : ''}
<ol role="list">${rows}</ol>
<footer>${path || base ? '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>' : ''}</footer>
<button type="button" onclick="window.print()">Печать / PDF</button></body></html>`;
}

async function downloadWalkCard(route, button) {
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    try {
        const stops = route.points.map(coordinates);
        const hasStops = stops.length > 1 && stops.every(Boolean);
        const [path, base] = hasStops ? await Promise.all([
            getWalkPath(stops), getJson('data/base-map.json').catch(() => null)
        ]) : [null, null];
        if (!button.isConnected) return;

        const bounds = base?.bounds;
        const usableBase = bounds && base.groups && base.labels && (path?.length ? path : stops).every(([lat, lng]) =>
            lat >= bounds[0][0] && lat <= bounds[1][0] && lng >= bounds[0][1] && lng <= bounds[1][1]);

        const filename = route.name.toLocaleLowerCase('ru').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
        const url = URL.createObjectURL(new Blob([walkCardHtml(route, path?.length ? path : null, stops, usableBase ? base : null)], { type: 'text/html;charset=utf-8' }));
        const link = document.createElement('a');
        link.href = url;
        link.download = `${filename || 'прогулка'}.html`;
        button.after(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 30_000);
    } finally {
        button.disabled = false;
        button.removeAttribute('aria-busy');
    }
}
