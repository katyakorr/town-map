function renderRoutePostcard(route) {
    return `<details class="route-postcard">
        <summary><h2>Открытка пройденного пути</h2>${icon('nav-arrow-down')}</summary>
        <div class="postcard-workspace">
            <div class="postcard-preview">
                <canvas width="1200" height="820" role="img" aria-label="Предпросмотр открытки" hidden></canvas>
                <p class="postcard-loading" role="status">Готовим открытку…</p>
            </div>
            <div class="postcard-settings">
                <fieldset>
                    <legend>Остановки на открытке</legend>
                    <p class="postcard-instruction">Маршрут на карте пройдёт от первой до последней выбранной остановки.</p>
                    ${route.points.map((point, index) => `<label class="postcard-stop">
                        <input type="checkbox" value="${index}" checked>
                        <span>${esc(point.name)}</span></label>`).join('')}
                </fieldset>
                <div class="actions postcard-actions">
                    <button class="button dark" type="button" data-postcard-save disabled>${icon('download')} Скачать PNG</button>
                    <button class="text-link" type="button" data-postcard-copy hidden>Скопировать открытку</button>
                </div>
                <p class="postcard-status" role="status" data-postcard-status></p>
            </div>
        </div>
    </details>`;
}

function postcardLines(context, text, width) {
    const lines = [];
    let line = '';
    for (const word of text.split(/\s+/)) {
        const next = line ? `${line} ${word}` : word;
        if (line && context.measureText(next).width > width) {
            lines.push(line);
            line = word;
        } else line = next;
    }
    if (line) lines.push(line);
    return lines;
}

function drawPostcardPhoto(context, photo, winter, x, y, width, height) {
    if (!photo) {
        context.fillStyle = winter ? '#344e59' : '#772826';
        context.fillRect(x, y, width, height);
        context.fillStyle = '#fffdf8';
        context.font = '500 74px "Guide Serif", Georgia, serif';
        context.fillText('Коломна', x + 36, y + height / 2, width - 72);
        return;
    }
    const scale = Math.max(width / photo.naturalWidth, height / photo.naturalHeight);
    const cropWidth = width / scale, cropHeight = height / scale;
    context.drawImage(photo, (photo.naturalWidth - cropWidth) / 2, (photo.naturalHeight - cropHeight) * .42,
        cropWidth, cropHeight, x, y, width, height);
}

function drawPostcard(canvas, route, selected, walk, base, photo, logo, snow, winter) {
    const context = canvas.getContext('2d');
    const paper = 28, x = 56, width = 592, photoX = 673;
    const titleFont = '500 54px "Guide Serif", Georgia, serif';
    const stopFont = '560 25px "Guide Serif", Georgia, serif';
    context.font = titleFont;
    const title = postcardLines(context, route.name, width);
    context.font = stopFont;
    const rows = selected.map(index => ({
        index, lines: postcardLines(context, route.points[index].name, width - 42)
    }));
    const map = { x, y: 189 + (title.length - 1) * 55, width, height: 282 };
    const listTop = map.y + map.height + 54;
    const rowHeight = ({ lines }) => 21 + 29 * lines.length;
    canvas.height = Math.max(820, listTop + rows.reduce((sum, row) => sum + rowHeight(row), 0) + 60);

    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = winter ? '#f0f3ef' : '#f7f1e7';
    context.fillRect(paper, paper, photoX - paper, canvas.height - paper * 2);
    drawPostcardPhoto(context, photo, winter, photoX, paper, canvas.width - photoX - paper, canvas.height - paper * 2);
    if (logo) context.drawImage(logo, x, 49, 51, 52);
    if (logo && snow) context.drawImage(snow, x, 49, 51, 52);

    context.fillStyle = '#772826';
    context.font = '600 19px Golos, sans-serif';
    context.fillText(`Городские тропы · Коломна${winter ? ' · Зима' : ''}`, logo ? x + 64 : x, 81);
    context.fillStyle = '#29231f';
    context.font = titleFont;
    title.forEach((value, i) => context.fillText(value, x, 156 + i * 55, width));

    drawPostcardMap(context, map, walk, base, winter);
    context.font = '500 16px Golos, sans-serif';
    context.fillStyle = '#68594e';
    const mapCaption = base || walk.distance !== null ? '© OpenStreetMap contributors' : 'Схема расположения остановок';
    context.fillText(mapCaption, x, map.y + map.height + 23);
    if (walk.distance !== null && walk.distance > 0) {
        context.textAlign = 'right';
        const length = selected.length === route.points.length && route.length_km != null
            ? route.length_km : Math.max(1, Math.round(walk.distance / 10)) / 100;
        context.fillText(fmtKm(length), x + width, map.y + map.height + 23);
        context.textAlign = 'left';
    }

    let y = listTop;
    for (const row of rows) {
        context.fillStyle = winter ? '#c1cfd0' : '#d3b9ab';
        context.fillRect(x, y, width, 1);
        context.fillStyle = '#772826';
        context.font = '650 21px Golos, sans-serif';
        context.fillText(String(row.index + 1), x, y + 31);
        context.fillStyle = '#29231f';
        context.font = stopFont;
        row.lines.forEach((value, i) => context.fillText(value, x + 40, y + 31 + i * 29, width - 40));
        y += rowHeight(row);
    }
    if (!rows.length) context.fillText('Выберите остановки для открытки.', x, listTop + 23);
}

function loadPostcardImage(src) {
    if (!src) return Promise.resolve(null);
    const image = new Image();
    image.src = src;
    return image.decode().then(() => image).catch(() => null);
}

function loadPostcardPhoto(route, season) {
    const regular = routeImage(route);
    const winter = season === 'winter' && winterRouteImage(route);
    return winter ? loadPostcardImage(winter).then(image => image || loadPostcardImage(regular))
        : loadPostcardImage(regular);
}

function mountRoutePostcard(element, route, stops) {
    const canvas = element.querySelector('canvas');
    const inputs = [...element.querySelectorAll('input[type="checkbox"]')];
    const status = element.querySelector('[data-postcard-status]');
    const loading = element.querySelector('.postcard-loading');
    const save = element.querySelector('[data-postcard-save]');
    const copy = element.querySelector('[data-postcard-copy]');
    const photos = new Map();
    const canCopyPng = !!navigator.clipboard?.write && typeof ClipboardItem === 'function'
        && (ClipboardItem.supports?.('image/png') ?? true);
    const slug = route.name.toLocaleLowerCase('ru').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
    const filename = `открытка-${slug || 'коломна'}.png`;
    let pathRequest, baseRequest, logoRequest, snowRequest, file, revision = 0;
    let previewSeason, previewSelection, outgoingPreview;
    copy.hidden = !canCopyPng;

    async function render() {
        if (!element.open) return;
        const id = ++revision;
        const season = document.documentElement.dataset.season;
        const winter = season === 'winter';
        const selected = inputs.filter(input => input.checked).map(input => Number(input.value));
        status.textContent = selected.length ? '' : 'Выберите хотя бы одну остановку.';
        file = null;
        save.disabled = true;
        copy.disabled = true;
        if (!photos.has(season)) photos.set(season, loadPostcardPhoto(route, season));
        pathRequest ??= getWalkPath(stops);
        baseRequest ??= loadGuideBasemap().catch(() => {
            baseRequest = undefined;
            return null;
        });
        logoRequest ??= loadPostcardImage('media/icons/Logotip_1.svg');
        if (winter) snowRequest ??= loadPostcardImage('media/decoration/brand-snow.svg');
        const current = () => revision === id && element.isConnected && element.open;

        try {
            const [photo, path, base, logo, snow] = await Promise.all([
                photos.get(season), pathRequest, baseRequest, logoRequest, winter ? snowRequest : null,
                document.fonts.ready
            ]);
            if (!current()) return;
            const walk = postcardWalk(stops, path, selected);
            const selection = selected.join(',');
            let snapshot;
            if (!canvas.hidden && previewSeason !== season && previewSelection === selection
                && !matchMedia('(prefers-reduced-motion: reduce)').matches && isPreviewOnscreen(canvas)) {
                snapshot = document.createElement('canvas');
                snapshot.width = canvas.width;
                snapshot.height = canvas.height;
                snapshot.className = 'postcard-outgoing';
                snapshot.setAttribute('aria-hidden', 'true');
                const context = snapshot.getContext('2d');
                context.drawImage(canvas, 0, 0);
                if (outgoingPreview) {
                    context.globalAlpha = Number(getComputedStyle(outgoingPreview).opacity);
                    context.drawImage(outgoingPreview, 0, 0);
                }
            }
            outgoingPreview?.remove();
            outgoingPreview = snapshot;
            drawPostcard(canvas, route, selected, walk, base, photo, logo, snow, winter);
            previewSeason = season;
            previewSelection = selection;
            canvas.setAttribute('aria-label', [`Открытка «${route.name}»`,
                ...selected.map(index => route.points[index].name)].join('. '));
            canvas.hidden = false;
            loading.hidden = true;
            if (snapshot) {
                canvas.after(snapshot);
                const animation = snapshot.animate([{ opacity: 1 }, { opacity: 0 }], seasonPreviewMotion);
                animation.onfinish = () => {
                    snapshot.remove();
                    if (outgoingPreview === snapshot) outgoingPreview = undefined;
                };
            }
            if (!selected.length) return;

            const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
            if (!current()) return;
            if (!blob) throw new Error('Пустой PNG');
            file = blob;
            save.disabled = false;
            copy.disabled = !canCopyPng;
        } catch {
            if (!current()) return;
            loading.hidden = true;
            status.textContent = 'Не удалось подготовить открытку. Закройте и снова откройте этот раздел.';
        }
    }

    element.addEventListener('toggle', render);
    element.addEventListener('change', render);
    element.addEventListener('postcardrefresh', render);
    save.onclick = () => {
        if (!file) return;
        const url = URL.createObjectURL(file);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        save.after(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 30_000);
    };
    copy.onclick = async () => {
        const image = file;
        if (!image) return;
        try {
            await navigator.clipboard.write([new ClipboardItem({ 'image/png': image })]);
            if (file === image) status.textContent = 'Открытка скопирована.';
        } catch {
            if (file === image) status.textContent = 'Не удалось скопировать открытку. Можно скачать PNG.';
        }
    };
}

document.addEventListener('seasonchange', () => {
    document.querySelector('.route-postcard[open]')?.dispatchEvent(new Event('postcardrefresh'));
});
