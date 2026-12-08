const app = document.getElementById('app');
let mapInstance = null;
let placesLayer = null;
let routeLayer = null;
let activeRouteId = null;
let activeRouteDetail = null;
let selectedMapStop = null;
let renderedMapHash = null;
let currentMapTab = 'routes';
const catalogFilters = { category: '', season: '', duration: '' };
let mapRouteCategory = '';
let mapPlaceType = '';
let pendingPlaceId = null;
let mapResizeObserver = null;
let routeRequest = 0;
let sidebarRequest = 0;
let mapQuery = '';
const mapQueries = { routes: '', places: '' };
const narrowMap = matchMedia('(max-width: 760px)');
let mapPopupPlaceId = null;
let mapPlaces = [];
let mapPlacesRequest;
let hotelOrigin = null;
let hotelLayer = null;
let focusedPlace = null;
let pageVersion = 0;

// ---------- вспомогательные функции ----------
function esc(value) {
    return String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

function placeImage(place) {
    return place && (place.image_url || place.photo_url || place.image || place.photo) || '';
}

const photoSizes = {
    hero: '(max-width: 760px) calc(100vw - 34px), 58vw',
    story: '(max-width: 760px) calc(100vw - 34px), 65vw',
    catalog: '(max-width: 600px) max(81px, 26vw), (max-width: 880px) 160px, 20vw',
    stop: '(max-width: 600px) 120px, max(130px, 15vw)',
    mapList: '100px',
    mapRoute: '(max-width: 760px) calc(100vw - 30px), clamp(250px, 22vw, 350px)',
    mapPopup: '(max-width: 337px) calc(100vw - 47px), 290px'
};

function photoSrcset(src) {
    const path = /^((?:\.\/|\/)?media\/photos\/)([^/?#]+)(?:[?#].*)?$/.exec(src);
    const variants = path && typeof photoVariants !== 'undefined' && Object.hasOwn(photoVariants, path[2])
        ? photoVariants[path[2]] : null;
    return variants ? Object.entries(variants).map(([width, name]) => `${path[1]}${name} ${width}w`).join(', ') : '';
}

function photoMarkup(src, alt, sizes, attributes = 'loading="lazy" decoding="async"') {
    const sources = photoSrcset(src);
    return `<img src="${esc(src)}" alt="${esc(alt)}" ${attributes} sizes="${esc(sizes)}"
        ${sources ? `srcset="${esc(sources)}"` : ''} onerror="photoLoadError(this)">`;
}

function photoLoadError(img) {
    if (img.hasAttribute('srcset')) {
        img.removeAttribute('srcset');
        return;
    }
    if (img.dataset.routeWinter && img.getAttribute('src') === img.dataset.routeWinter && img.dataset.routeRegular) {
        setRoutePhoto(img, img.dataset.routeRegular);
        return;
    }
    img.closest('.media')?.classList.remove('has-img');
    img.remove();
}

function media(label, height, src, sizes, priority = false, route = null) {
    const loading = priority ? 'fetchpriority="high"' : 'loading="lazy"';
    const attributes = `${loading} decoding="async"`;
    const img = route ? routePhotoMarkup(route, label, sizes, attributes)
        : src ? photoMarkup(src, label, sizes, attributes) : '';
    return `<div class="media ${img ? 'has-img' : ''}" style="height:${height}px">${img}<span>${esc(label)}</span></div>`;
}

function fmtDuration(min) {
    const m = parseInt(min, 10);
    if (!m) return '—';
    if (m < 60) return `${m} мин`;
    const h = Math.floor(m / 60), rest = m % 60;
    return rest ? `${h} ч ${rest} мин` : `${h} ч`;
}

const WALKING_SPEED_KMH = 4;

function routeTimes(route) {
    const distance = Number(route.length_km);
    const stay = Number(route.total_minutes);
    const walking = Number.isFinite(distance) && distance > 0
        ? Math.max(1, Math.round(distance / WALKING_SPEED_KMH * 60)) : null;
    const sightseeing = Number.isFinite(stay) && stay > 0 ? stay : null;
    const total = walking !== null && sightseeing !== null ? walking + sightseeing : null;
    return { walking, sightseeing, total };
}

function formatEstimatedTime(minutes) {
    return minutes === null ? '—' : `≈ ${fmtDuration(minutes)}`;
}

function routeTimeSummary(route) {
    const { sightseeing, total } = routeTimes(route);
    if (total !== null) return `${formatEstimatedTime(total)} всего`;
    return sightseeing === null ? '' : `${fmtDuration(sightseeing)} на осмотр`;
}

function fmtKm(km) {
    if (km === null || km === undefined || km === '') return '—';
    const distance = Number(km);
    if (!Number.isFinite(distance) || distance < 0) return '—';
    return distance < 1 && Math.round(distance * 1000) < 1000
        ? `${Math.round(distance * 1000)} м`
        : `${new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 }).format(distance)} км`;
}

function validateCoordinates(point) {
    const pair = [point.latitude, point.longitude].map(value =>
        typeof value === 'number' || (typeof value === 'string' && value.trim()) ? Number(value) : NaN);
    return Math.abs(pair[0]) <= 90 && Math.abs(pair[1]) <= 180
        ? { valid: true, pair }
        : { valid: false, code: 'INVALID_COORDINATES' };
}

function coordinates(point) {
    return validateCoordinates(point).pair ?? null;
}

function loadError(container, retry, error) {
    const message = error?.name === 'TimeoutError' ? 'Сервер не ответил вовремя.' : 'Не удалось загрузить данные.';
    container.innerHTML = `<div class="load-error"><p role="alert">${message}</p><button type="button" class="button">Повторить</button></div>`;
    container.querySelector('button').onclick = retry;
}

function routeImage(route) {
    return route.image_url || '';
}

function winterRouteImage(route) {
    const filename = `route-${Number(route.id)}-winter.webp`;
    return Object.hasOwn(photoVariants, filename) ? `${homePhotos}${filename}` : '';
}

function routePhotoMarkup(route, alt, sizes, attributes, regular = routeImage(route)) {
    const winter = winterRouteImage(route);
    const showWinter = document.documentElement.dataset.season === 'winter' && !!winter;
    const src = showWinter ? winter : regular;
    return src ? photoMarkup(src, alt, sizes,
        `${attributes} data-route-photo-id="${esc(route.id)}" data-route-regular="${esc(regular)}" data-route-winter="${esc(winter)}" data-route-photo-season="${showWinter ? 'winter' : 'regular'}"`) : '';
}

function setRoutePhoto(image, src) {
    if (!src || image.getAttribute('src') === src) return;
    const srcset = photoSrcset(src);
    if (srcset) image.srcset = srcset;
    else image.removeAttribute('srcset');
    image.src = src;
    image.dataset.routePhotoSeason = src === image.dataset.routeWinter ? 'winter' : 'regular';
}

const routePhotoTransitions = new WeakMap();
const seasonPreviewMotion = { duration: 480, easing: 'cubic-bezier(.33, .05, .25, 1)', fill: 'both' };

function isPreviewOnscreen(element) {
    const bounds = element.getBoundingClientRect();
    return bounds.bottom > 0 && bounds.top < innerHeight && bounds.right > 0 && bounds.left < innerWidth;
}

function decodeRoutePhoto(image, isCurrent) {
    return image.decode().then(() => true, () => {
        if (!isCurrent() || !image.hasAttribute('srcset')) return false;
        image.removeAttribute('srcset');
        return image.decode().then(() => true, () => false);
    });
}

async function transitionRoutePhoto(image, src) {
    if (!src) return;
    const pending = routePhotoTransitions.get(image);
    if (pending?.animation) {
        const showIncoming = src === pending.src;
        if (showIncoming !== pending.showIncoming) {
            pending.showIncoming = showIncoming;
            pending.animation.reverse();
        }
        return;
    }
    if (pending?.src === src) return;
    pending?.incoming.remove();
    routePhotoTransitions.delete(image);
    if (image.getAttribute('src') === src) return;
    if (!image.naturalWidth || !isPreviewOnscreen(image)) {
        setRoutePhoto(image, src);
        return;
    }

    const incoming = image.cloneNode();
    incoming.classList.add('route-photo-incoming');
    incoming.setAttribute('aria-hidden', 'true');
    incoming.removeAttribute('onerror');
    incoming.loading = 'eager';
    setRoutePhoto(incoming, src);
    image.after(incoming);
    const transition = { src, incoming, showIncoming: true, animation: null };
    routePhotoTransitions.set(image, transition);
    const isCurrent = () => routePhotoTransitions.get(image) === transition && image.isConnected;

    const decoded = await decodeRoutePhoto(incoming, isCurrent);
    if (!isCurrent()) return;

    function finish() {
        routePhotoTransitions.delete(image);
        if (decoded && transition.showIncoming) {
            incoming.classList.remove('route-photo-incoming');
            incoming.removeAttribute('aria-hidden');
            incoming.setAttribute('onerror', image.getAttribute('onerror'));
            if (image.hasAttribute('loading')) incoming.loading = image.loading;
            else incoming.removeAttribute('loading');
            image.remove();
        } else incoming.remove();
        transition.animation?.cancel();
    }

    if (!decoded || matchMedia('(prefers-reduced-motion: reduce)').matches || !isPreviewOnscreen(image)) {
        finish();
        return;
    }
    transition.animation = incoming.animate([{ opacity: 0 }, { opacity: 1 }], seasonPreviewMotion);
    transition.animation.onfinish = finish;
}

document.addEventListener('seasonchange', ({ detail: { season } }) => {
    for (const image of document.querySelectorAll('img[data-route-winter]:not(.route-photo-incoming)')) {
        if (!image.dataset.routeWinter) continue;
        transitionRoutePhoto(image, season === 'winter' ? image.dataset.routeWinter : image.dataset.routeRegular);
    }
});

function routeCard(route) {
    const time = routeTimeSummary(route);
    return `<article class="route-card">
        <a class="route-cover" href="#route/${route.id}" tabindex="-1" aria-hidden="true">${media('', 170, '', photoSizes.catalog, false, route)}</a>
        <div class="route-card-body">
            ${route.category ? `<p class="route-category">${esc(route.category)}</p>` : ''}
            <h2><a href="#route/${route.id}">${esc(route.name)}</a></h2>
            <p class="route-excerpt">${routeDescription(route)}</p>
            <div class="meta">
                ${route.season === 'Зимний' ? `<span>${icon('season-snow')} Зима</span>` : ''}
                ${route.length_km != null ? `<span>${icon('ruler')} ${fmtKm(route.length_km)}</span>` : ''}
                ${route.points_count ? `<span>${icon('map-pin')} ${stopCount(route.points_count)}</span>` : ''}
                ${time ? `<span>${icon('clock')} ${time}</span>` : ''}
            </div>
        </div>
    </article>`;
}

function bindRouteSnow(grid) {
    const motion = matchMedia('(any-hover: hover) and (prefers-reduced-motion: no-preference)');
    const photoSelector = '.route-cover .media.has-img';
    let emission;

    grid.addEventListener('pointerover', event => {
        const photo = event.target.closest(photoSelector);
        if (!photo || photo.contains(event.relatedTarget) || event.pointerType === 'touch') return;
        clearTimeout(emission);

        function drop() {
            if (!photo.isConnected || !photo.matches(':hover') || document.hidden
                || !motion.matches || document.documentElement.dataset.season !== 'winter') return;

            const depth = Math.random();
            const flake = document.createElement('div');
            flake.className = 'route-snow-flake';
            flake.setAttribute('aria-hidden', 'true');
            flake.innerHTML = icon('season-snow');
            flake.style.left = `${8 + Math.random() * 81}%`;
            flake.style.opacity = .52 + depth * .29;
            flake.style.setProperty('--flake-size', `${6 + depth * 4}px`);
            flake.style.setProperty('--flake-angle', `${Math.random() * 60}deg`);
            flake.style.setProperty('--flake-sway', `${Math.random() * 14 - 7}px`);
            flake.style.setProperty('--flake-drift', `${Math.random() * 26 - 13}px`);
            flake.style.setProperty('--flake-duration', `${(photo.clientHeight + 15) / (22 + depth * 12)}s`);
            flake.addEventListener('animationend', () => flake.remove(), { once: true });
            flake.addEventListener('animationcancel', () => flake.remove(), { once: true });
            photo.append(flake);
            emission = setTimeout(drop, 230 + Math.random() * 200);
        }

        drop();
    });

    grid.addEventListener('pointerout', event => {
        const photo = event.target.closest(photoSelector);
        if (photo && !photo.contains(event.relatedTarget)) clearTimeout(emission);
    });
}

function uniq(list) {
    return [...new Set(list.filter(Boolean))];
}

// ---------- КАТАЛОГ ----------
function renderCatalog() {
    return `<div class="wrap catalog">
        <header class="catalog-head"><h1>Маршруты по городу</h1>
            <a class="text-link" href="#map" onclick="selectMapTab('routes')">${icon('map')} Маршруты на карте</a></header>
        <div class="catalog-layout">
            <aside class="catalog-rail" aria-label="Фильтры маршрутов">
                <button type="button" class="filter-toggle" id="catalog-filter-toggle" aria-expanded="true" aria-controls="catalog-filters">${icon('filter-list')} Фильтры ${icon('nav-arrow-down', 'toggle-arrow')}</button>
                <div class="filter-panel open" id="catalog-filters"></div>
            </aside>
            <div class="catalog-results">
                <p class="filter-found" id="catalog-found" role="status"></p>
                <div class="route-grid" id="catalog-routes"></div>
            </div>
        </div>
    </div>`;
}

// ---------- 3. КАРТА ----------
function routeMapHash(routeId, stopNumber) {
    if (!routeId) return '#map';
    return `#map?route=${routeId}${stopNumber ? `&stop=${stopNumber}` : ''}`;
}

function readMapLocation(hash) {
    if (hash.split('?')[0] !== '#map') return null;
    const params = new URLSearchParams(hash.slice('#map?'.length));
    const route = params.get('route');
    const stop = params.get('stop');
    const routeId = /^[1-9]\d*$/.test(route) && Number(route) <= 2147483647 ? Number(route) : null;
    const stopNumber = routeId && /^[1-9]\d*$/.test(stop) && Number.isSafeInteger(Number(stop)) ? Number(stop) : null;
    return { routeId, stopNumber };
}

function saveMapLocation() {
    const map = mapInstance;
    if (!map || location.hash !== renderedMapHash) return;
    const hash = routeMapHash(activeRouteId, selectedMapStop);
    const center = map.getCenter();
    const view = document.querySelector('.map-workspace').dataset.view;
    const mapCamera = activeRouteId ? { center: [center.lat, center.lng], zoom: map.getZoom(), view } : null;
    // Keep the map entry immediately before the detail page in browser history.
    history.replaceState({ ...history.state, mapCamera }, '', hash);
    renderedMapHash = hash;
}

function renderMap(savedView) {
    const view = narrowMap.matches || savedView === 'map' ? 'map' : 'split';
    return `<div class="map-workspace" data-view="${view}">
        <header class="map-intro"><h1>Карта Коломны</h1>
            <div class="map-intro-actions">
                <button type="button" class="button map-find-place" onclick="focusMapPlaceSearch()">${icon('search')} Найти место</button>
                <div class="map-view-switch" role="group" aria-label="Вид карты">
                    <button type="button" class="view-split" data-map-view="split" aria-pressed="${view === 'split'}" onclick="setMapView('split')">${icon('list')} Карта и список</button>
                    <button type="button" class="view-map" data-map-view="map" aria-pressed="${view === 'map'}" onclick="setMapView('map')">${icon('map')} <span class="view-map-wide">Только карта</span><span class="view-map-narrow">Карта</span></button>
                    <button type="button" class="view-list" data-map-view="list" aria-pressed="false" onclick="setMapView('list')">${icon('list')} Список</button>
                </div>
            </div>
        </header>
        <section class="map-page" aria-label="Интерактивная карта Коломны">
            <aside class="map-sidebar" aria-label="Маршруты и места">
                <div class="side-top">
                    <div class="side-tabs" role="group" aria-label="Раздел путеводителя">
                        <button type="button" data-map-tab="routes" aria-pressed="${currentMapTab === 'routes'}" onclick="switchMapTab('routes')">Маршруты</button>
                        <button type="button" data-map-tab="places" aria-pressed="${currentMapTab === 'places'}" onclick="switchMapTab('places')">Места</button>
                    </div>
                    <div id="map-browse">
                        <div class="side-controls">
                            <label class="map-search">${icon('search')}<span class="sr-only" id="map-search-label">${mapSearchLabel(currentMapTab)}</span><input id="map-search" type="search" placeholder="${mapSearchPlaceholder(currentMapTab)}" autocomplete="off" value="${esc(mapQuery)}"></label>
                            <button type="button" class="icon-button" id="map-filter-toggle" aria-label="Фильтры" title="Фильтры" aria-expanded="false" aria-controls="map-filters">${icon('filter-list')}</button>
                        </div>
                        <div class="side-filters" id="map-filters" role="group" hidden></div>
                        <div class="side-status"><div id="map-found" role="status"></div><button type="button" class="text-link" id="map-filter-reset" onclick="resetMap()" hidden>Сбросить</button></div>
                    </div>
                </div>
                <div class="side-list" id="map-sidebar-list">${mapListSkeleton(currentMapTab === 'places')}</div>
            </aside>
            <div class="map-main"><div class="map-canvas">
                <div id="map" aria-label="Места и маршруты на карте"></div>
                <div class="map-context" id="map-context" hidden>
                    <div class="map-context-head"><div><strong id="map-crumb"></strong><p id="map-context-meta"></p></div>
                        <button class="icon-button" type="button" aria-label="Сбросить выбор маршрута" title="Сбросить выбор маршрута" onclick="backToMapResults()">${icon('xmark')}</button></div>
                    <button class="text-link hotel-route-button" id="hotel-route-button" type="button" hidden>${icon('map-pin')} От гостиницы</button>
                </div>
                <div class="map-messages"><p id="map-tile-error" role="status" hidden></p><div id="map-data-error" hidden></div></div>
                <div class="map-route-note" id="map-route-note" role="status" hidden></div>
            </div>
            <div class="map-stop-dock" id="map-stop-dock" role="group" aria-label="Остановки маршрута" hidden>
                <button class="icon-button map-stop-prev" type="button" aria-label="Предыдущая остановка" disabled>${icon('arrow-right')}</button>
                <button class="map-stop-open" type="button" aria-haspopup="dialog" aria-controls="map-stop-sheet">
                    <span>${icon('list')} Остановки</span>
                    <span id="map-stop-position" aria-live="polite"></span>
                </button>
                <button class="icon-button map-stop-next" type="button" aria-label="Следующая остановка">${icon('arrow-right')}</button>
            </div>
            </div>
        </section>
        <dialog class="map-stop-sheet" id="map-stop-sheet" aria-labelledby="map-stop-sheet-title">
            <header><div><h2 id="map-stop-sheet-title">Остановки</h2><p id="map-stop-sheet-route"></p></div>
                <button class="icon-button map-stop-close" type="button" aria-label="Закрыть список остановок" autofocus>${icon('xmark')}</button></header>
            <div class="map-stop-sheet-list"></div>
        </dialog>
    </div>`;
}

function setMapView(view) {
    const workspace = document.querySelector('.map-workspace');
    if (!workspace || workspace.dataset.view === view) return;
    workspace.dataset.view = view;
    workspace.querySelectorAll('[data-map-view]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.mapView === view)));
    if (view !== 'list') mapInstance?.invalidateSize({ pan: false });
    if (activeRouteId && view !== 'list') saveMapLocation();
}

narrowMap.addEventListener('change', () => {
    if (!narrowMap.matches) document.getElementById('map-stop-sheet')?.close();
    const view = document.querySelector('.map-workspace')?.dataset.view;
    if (view && view !== 'map') setMapView(narrowMap.matches ? 'map' : 'split');
});

async function resetMap() {
    mapQuery = ''; mapQueries[currentMapTab] = '';
    if (currentMapTab === 'places') mapPlaceType = ''; else mapRouteCategory = '';
    document.getElementById('map-search').value = '';
    clearActiveRoute();
    await loadMapSidebar();
    if (mapInstance) fitMapOverview();
}

function fitMapOverview() {
    const map = mapInstance;
    if (!map || !map.getContainer().offsetWidth) return;
    map.closePopup();
    const bounds = L.latLngBounds([]);
    if (routeLayer) {
        routeLayer.eachLayer(layer => {
            if (layer.getBounds) bounds.extend(layer.getBounds());
        });
    } else if (placesLayer?.getLayers().length) {
        bounds.extend(placesLayer.getBounds());
    }
    if (bounds.isValid()) map.fitBounds(bounds, { padding: [45, 45], maxZoom: routeLayer ? 16 : 15, animate: false });
    else map.setView([55.104, 38.765], 15, { animate: false });
}

async function backToMapResults() {
    const list = document.getElementById('map-sidebar-list');
    const before = activeRouteId;
    const sidebarFocused = list.contains(document.activeElement);
    clearActiveRoute();
    await loadMapSidebar();
    if (!list.isConnected) return;
    fitMapOverview();
    if (sidebarFocused) list.querySelector(`[data-locate="${before}"]`)?.focus();
}

// ---------- 4. СТРАНИЦА МАРШРУТА ----------
async function renderRoutePage(id) {
    app.innerHTML = detailSkeleton('route');
    const version = pageVersion;
    let route;
    try {
        route = await fetchRouteDetails(id);
    } catch (error) {
        if (version === pageVersion) loadDetailError(app.firstElementChild, () => renderRoutePage(id), error);
        return;
    }
    if (version !== pageVersion || !document.body.matches('[data-page=route]') || window.location.hash.split('/')[1] !== String(id)) return;
    if (!route) { app.innerHTML = `<div class="wrap section"><h1>Маршрут не найден</h1><a class="text-button" href="#catalog">Ко всем маршрутам</a></div>`; return; }

    const points = route.points || [];
    const first = points[0], last = points[points.length - 1];
    const { walking, sightseeing, total } = routeTimes(route);
    const shortWinterWalk = Number(route.id) === winterShortWalkId;
    const outdoorWalk = Number(route.id) === posadRiverWalkId;
    const timeNote = shortWinterWalk ? 'Около 20 минут в тепле и 20 минут на улице. Время примерное.'
        : outdoorWalk ? 'Время включает остановки на улице. Для посещения музеев выделите дополнительное время.'
        : total !== null ? 'Итог включает переходы и осмотр без дополнительных пауз.' : '';

    const stopsHtml = points.length ? points.map((point, index) => {
        const place = point.place || {};
        const isPartner = place.is_partner === true || /партн/i.test(String(place.place_type || place.type_name || ''));
        const label = index === 0 ? 'Начало' : (index === points.length - 1 ? 'Финиш' : '');

        const time = point.stay_minutes ? `${fmtDuration(point.stay_minutes)}${shortWinterWalk ? '' : ' на осмотр'}` : '';
        const visitNote = routeVisitNote(route, point);

        return `
            <li class="stop">
                <div class="stop-index" aria-hidden="true">${index + 1}</div>
                <div class="stop-body">
                    ${media(point.name, 145, placeImage(place), photoSizes.stop)}
                    <div>
                        <div class="stop-time">${[label, point.arrival_time?.slice(0,5), time].filter(Boolean).map(esc).join(' · ')}</div>
                        ${isPartner ? '<span class="badge">Партнёр</span>' : ''}
                        <h3>${esc(point.name)}</h3>
                        ${visitNote ? `<p class="stop-visit-note">${esc(visitNote)}</p>` : ''}

                        <div class="stop-actions"><a class="text-link" href="#place/${point.place_id}">${isPartner ? 'О месте и предложении' : 'О месте'}</a>
                            ${place.model_3d ? `<a class="text-link" href="#place/${point.place_id}/3d">${icon('cube')} 3D-модель</a>` : ''}</div>
                    </div>
                </div>
            </li>`;
    }).join('') : '';

    const stops = points.map(coordinates);
    const yandexUrl = stops.length && stops.every(Boolean)
        ? `https://yandex.ru/maps/?rtext=${stops.join('~')}&rtt=pd`
        : '';

    app.innerHTML = `
    <div class="wrap route-detail">
        <div class="breadcrumb"><a href="#home">Главная</a> <span>/</span> <a href="#catalog">Маршруты</a> <span>/</span> <span>${esc(route.name)}</span></div>
        <section class="detail-hero">
            <div>

                <h1>${esc(route.name)}</h1>

                <div class="lead rich-text">${routeDescription(route)}</div>

                <div class="facts">
                    <div><span class="value">${fmtKm(route.length_km)}</span><span class="label">Расстояние</span></div>
                    <div><span class="value">${formatEstimatedTime(walking)}</span><span class="label">Пешком</span></div>
                    <div><span class="value">${fmtDuration(sightseeing)}</span><span class="label">${shortWinterWalk || outdoorWalk ? 'На остановках' : 'На осмотр'}</span></div>
                    <div><span class="value">${formatEstimatedTime(total)}</span><span class="label">Всего</span></div>
                    <div><span class="value">${points.length}</span><span class="label">Остановок</span></div>
                    <div><span class="value route-theme">${esc(route.category || route.season || '—')}</span><span class="label">Тема</span></div>
                </div>
                ${walking !== null ? `<p class="route-time-note">Пешее время оценено для темпа ${WALKING_SPEED_KMH} км/ч. ${timeNote}</p>` : ''}

                <div class="route-actions" role="group" aria-label="Начать прогулку">
                    <a class="button dark" href="${routeMapHash(route.id)}">${icon('map')} Маршрут на карте</a>
                    ${yandexUrl ? `<a class="button" href="${yandexUrl}" target="_blank" rel="noopener">${icon('arrow-up-right')} Яндекс Карты</a>` : ''}
                    ${points.length ? `<button class="text-link" type="button" data-walk-card title="Скачать карточку прогулки">${icon('download')} Взять с собой</button>` : ''}
                </div>
            </div>
            ${media(route.name, 360, '', photoSizes.hero, true, route)}
        </section>

        <div class="itinerary">
            ${first && last ? `<aside class="itinerary-index" aria-label="Откуда и куда"><h2>Путь</h2><div class="start-end">
                <div><span class="field-label">Начало</span><strong>${esc(first.name)}</strong></div>
                <div><span class="field-label">Финиш</span><strong>${esc(last.name)}</strong></div>
            </div></aside>` : ''}
            <section class="itinerary-stops"><h2>Остановки маршрута</h2>
                ${points.some(point => point.arrival_time) ? '<p class="itinerary-note">Время прибытия указано для примера.</p>' : ''}
                ${stopsHtml ? `<ol class="itinerary-list" role="list">${stopsHtml}</ol>` : '<p class="empty">В этом маршруте пока нет остановок.</p>'}
            </section>
        </div>
        ${stops.length > 1 && stops.every(Boolean) ? renderRoutePostcard(route) : ''}
    </div>`;
    const cardButton = app.querySelector('[data-walk-card]');
    if (cardButton) cardButton.onclick = () => downloadWalkCard(route, cardButton);
    const postcard = app.querySelector('.route-postcard');
    if (postcard) mountRoutePostcard(postcard, route, stops);
}

// ---------- 5. СТРАНИЦА МЕСТА ----------
function renderPlaceVisit(place, visit) {
    const address = placeAddress(place);
    const rows = [['Адрес', address || 'Адрес уточняется'], ...(visit?.details || [])];
    return `<section class="place-visit" aria-labelledby="place-visit-title">
        <h2 id="place-visit-title" tabindex="-1">Перед визитом</h2>
        <dl>${rows.map(([label, value]) => `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>
        <div class="place-visit-actions">
            <a class="text-link" href="https://yandex.ru/maps/?text=${encodeURIComponent(place.name + ', ' + (address || 'Коломна'))}" target="_blank" rel="noopener">${icon('map-pin')} Яндекс Карты</a>
            ${visit ? `<a class="text-link" href="${esc(visit.url)}" target="_blank" rel="noopener">${esc(visit.link)} ${icon('arrow-up-right')}</a>` : ''}
        </div>
        ${visit ? `<p class="place-visit-date">Проверено <time datetime="${esc(visit.checkedOn)}">${visit.checkedOn.split('-').reverse().join('.')}</time></p>` : ''}
    </section>`;
}

function renderPlaceWalks(routes) {
    if (!routes?.length) return '';
    return `<details class="place-walks">
        <summary><span>В каких прогулках есть это место</span>${icon('nav-arrow-down')}</summary>
        <ul>${routes.map(route => `<li><a href="#route/${Number(route.id)}">${esc(route.name)}${icon('arrow-right')}</a></li>`).join('')}</ul>
    </details>`;
}

async function renderPlacePage(id, modelOnly = false) {
    app.innerHTML = detailSkeleton('place');
    const version = pageVersion;
    let place;
    try {
        place = await fetchPlaceDetails(id);
    } catch (error) {
        if (version === pageVersion) loadDetailError(app.firstElementChild, () => renderPlacePage(id, modelOnly), error);
        return;
    }
    if (version !== pageVersion || !document.body.matches('[data-page=place]') || window.location.hash.split('/')[1] !== String(id)) return;
    if (!place) {
        app.innerHTML = `<div class="wrap section"><h1>Место не найдено</h1><a class="text-button" href="#map">К карте</a></div>`;
        return;
    }

    const visit = placeVisitNotes.get(Number(place.id));
    const { lead, overview, history } = placeStory(place);
    const hasStory = Boolean(overview || history || place.image_2_url);
    const sections = [
        ['place-visit-title', 'Визит'],
        ...(place.model_3d ? [['place-model-title', '3D-модель']] : []),
        ...(overview || place.image_2_url ? [['place-story-title', 'О месте']] : []),
        ...(history ? [['place-history-title', 'История']] : [])
    ];
    const type = place.type_name || place.place_type;
    const photo = placeImage(place);

    app.innerHTML = `<div class="wrap place-detail">
        <div class="breadcrumb"><a href="#map">Карта</a><span>/</span><span>${esc(place.name)}</span></div>
        <header class="place-heading">
            <h1>${esc(place.name)}</h1>
            ${type ? `<p class="detail-type">${esc(type)}</p>` : ''}
            ${sections.length > 1 ? `<nav class="place-jumps" aria-label="Разделы страницы">
                ${sections.map(([id, label]) => `<button type="button" class="text-link" data-place-jump="${id}" aria-controls="${id}"${id === 'place-model-title' ? ' data-model-jump' : ''}>${label}</button>`).join('')}
            </nav>` : ''}
        </header>
        <div class="place-opening${photo ? '' : ' place-opening-text'}">
            ${photo ? `<figure class="place-cover">${media(place.name, 360, photo, photoSizes.hero, true)}</figure>` : ''}
            <div class="place-summary">
                ${lead ? `<div class="place-lead rich-text">${lead}</div>` : ''}
                ${renderPlaceVisit(place, visit)}
                ${renderPlaceWalks(place.routes)}
            </div>
        </div>
        ${hasStory || place.model_3d ? `<div class="place-reading">
            ${place.model_3d ? `<section id="place-model-section" aria-labelledby="place-model-title">
                <div class="inline-model-head"><div><h2 id="place-model-title" tabindex="-1">3D-модель</h2>
                    ${place.model_label && place.model_label !== place.name ? `<p>${esc(place.model_label)}</p>` : ''}</div>
                    <button class="icon-button model-enlarge" type="button" data-model-dialog-link title="На весь экран" aria-label="Открыть 3D на весь экран">${icon('expand')}</button></div>
                ${modelBlock(place, 290, true)}
            </section>` : ''}
            ${hasStory ? `<article class="place-article" aria-label="О достопримечательности">
                ${overview || place.image_2_url ? `<section class="place-chapter" aria-labelledby="place-story-title">
                    <h2 id="place-story-title" tabindex="-1">О месте</h2>
                    ${overview ? `<div class="rich-text">${overview}</div>` : ''}
                    ${place.image_2_url ? `<figure class="place-photo">${media(place.name + ' — другой ракурс', 340, place.image_2_url, photoSizes.story)}</figure>` : ''}
                </section>` : ''}
                ${history ? `<section class="place-chapter" aria-labelledby="place-history-title">
                    <h2 id="place-history-title" tabindex="-1">История</h2>
                    <div class="rich-text">${history}</div>
                </section>` : ''}
            </article>` : ''}
        </div>` : ''}
        <section class="place-end"><h2>Место на карте</h2>
            <a class="text-link" href="#map" onclick="pendingPlaceId=${Number(place.id)};selectMapTab('places')">${icon('map')} Показать место</a>
        </section>
    </div>`;
    app.querySelector('.place-jumps')?.addEventListener('click', event => {
        const button = event.target.closest('[data-place-jump]');
        if (!button) return;
        const heading = document.getElementById(button.dataset.placeJump);
        heading.focus({ preventScroll: true });
        heading.scrollIntoView({ block: 'start' });
    });

    if (!place.model_3d) return;
    const section = document.getElementById('place-model-section');
    const widget = section.querySelector('.model-widget');
    const expand = section.querySelector('[data-model-dialog-link]');
    expand.onclick = () => openPlaceModelDialog(place, expand, widget);
    if (modelOnly) openPlaceModelDialog(place, null, widget);
    else watchInlineModel(widget);
}

// ---------- ЛОГИКА ДАННЫХ ----------
async function loadHotelWelcome() {
    const slug = new URLSearchParams(location.search).get('hotel');
    if (!slug) return;
    const container = document.getElementById('hotel-welcome');
    try {
        const hotel = (await fetchPlaces()).find(place => place.hotel_slug === slug);
        if (!hotel || !container.isConnected) return;
        container.innerHTML = `<h2>${esc(hotel.name)}</h2><p>На карте можно построить путь от гостиницы до начала прогулки.</p><div><a class="button dark" href="#map" onclick="selectMapTab('routes')">Выбрать маршрут на карте</a><a class="text-link" href="hotel-qr/${encodeURIComponent(slug)}.svg" download>${icon('download')} Скачать QR-код</a></div>`;
        container.hidden = false;
    } catch (error) {
        if (!container.isConnected) return;
        container.hidden = false;
        loadError(container, loadHotelWelcome, error);
    }
}

const catalogDurationLimits = { hour: [0, 60], short: [0, 180], long: [180, Infinity] };

function matchesCatalogFilters(route) {
    const { total } = routeTimes(route);
    const range = catalogDurationLimits[catalogFilters.duration];
    return (!catalogFilters.category || route.category === catalogFilters.category)
        && (!catalogFilters.season || route.season === catalogFilters.season)
        && (!range || (total !== null && total >= range[0] && total < range[1]));
}

async function loadCatalogRoutes() {
    const container = document.getElementById('catalog-routes');
    const panel = document.getElementById('catalog-filters');
    const found = document.getElementById('catalog-found');
    document.getElementById('catalog-filter-toggle').onclick = event => {
        const open = panel.classList.toggle('open');
        event.currentTarget.setAttribute('aria-expanded', String(open));
    };
    container.innerHTML = catalogSkeleton();
    panel.innerHTML = catalogFilterSkeleton();
    found.textContent = '';
    let routes;
    try {
        routes = await fetchRoutes();
    } catch (error) {
        if (container.isConnected) {
            found.textContent = '';
            panel.replaceChildren();
            loadError(container, loadCatalogRoutes, error);
        }
        return;
    }
    if (!container.isConnected) return;

    const groups = [
        ['category', 'Категория', uniq(routes.map(r => r.category)).map(value => [value, value])],
        ['season', 'Сезон', uniq(routes.map(r => r.season)).map(value => [value, seasonLabels[value] || value])],
        ['duration', 'Время прогулки', [['hour', 'До 1 часа'], ['short', 'До 3 часов'], ['long', 'От 3 часов']]]
    ];
    panel.innerHTML = groups.map(([key, label, options]) => options.length
        ? `<div class="catalog-filter-group" role="group" aria-label="${label}"><span>${label}</span><div>${options.map(([value, name]) =>
            `<button type="button" class="chip" data-filter="${key}" data-value="${esc(value)}">${esc(name)}</button>`
        ).join('')}</div></div>` : '').join('') + '<button type="button" class="chip catalog-reset">Сбросить</button>';
    const draw = () => {
        const list = routes.filter(matchesCatalogFilters);
        found.textContent = `Маршруты · ${list.length}`;
        container.innerHTML = list.length ? list.map(routeCard).join('')
            : `<p class="empty">${routes.length ? 'С такими фильтрами маршрутов нет.' : 'Маршруты не найдены.'}</p>`;
        panel.querySelectorAll('[data-filter]').forEach(button => {
            const selected = catalogFilters[button.dataset.filter] === button.dataset.value;
            button.classList.toggle('active', selected);
            button.setAttribute('aria-pressed', String(selected));
        });
    };
    bindRouteSnow(container);
    panel.onclick = event => {
        const button = event.target.closest('button');
        if (!button) return;
        const { filter, value } = button.dataset;
        if (filter) catalogFilters[filter] = catalogFilters[filter] === value ? '' : value;
        else Object.keys(catalogFilters).forEach(key => { catalogFilters[key] = ''; });
        draw();
    };
    draw();
}

// ---------- ЛОГИКА КАРТЫ ----------
function selectMapTab(tab) {
    mapQueries[currentMapTab] = mapQuery;
    currentMapTab = tab;
    mapQuery = mapQueries[tab];
}

function mapSearchLabel(tab) {
    return tab === 'places' ? 'Поиск мест по названию, типу или улице' : 'Поиск маршрутов по названию';
}

function mapSearchPlaceholder(tab) {
    return tab === 'places' ? 'Название, тип или улица' : 'Название маршрута';
}

function focusMapPlaceSearch() {
    setMapView(narrowMap.matches ? 'list' : 'split');
    if (currentMapTab !== 'places' || activeRouteId) switchMapTab('places');
    document.getElementById('map-search').focus();
}

window.switchMapTab = function (tab) {
    selectMapTab(tab);
    const search = document.getElementById('map-search');
    search.value = mapQuery;
    search.placeholder = mapSearchPlaceholder(tab);
    document.getElementById('map-search-label').textContent = mapSearchLabel(tab);
    document.querySelectorAll('[data-map-tab]').forEach(btn => btn.setAttribute('aria-pressed', String(btn.dataset.mapTab === tab)));
    setMapFiltersOpen(Boolean(tab === 'places' ? mapPlaceType : mapRouteCategory));
    clearActiveRoute();
    if (tab === 'routes') drawAllPlacesOnMap(mapPlaces, false);
    loadMapSidebar();
};

function pinIcon(label, number) {
    return L.divIcon({
        className: 'custom-pin',
        html: `<div class="pin"><div class="pin-dot ${number ? 'num' : 'place-pin'}">${number || ''}</div>${label ? `<div class="pin-label">${esc(label)}</div>` : ''}</div>`,
        iconSize: [32, 32], iconAnchor: [16, 16]
    });
}

function hotelIcon(label) {
    return L.divIcon({
        className: 'custom-pin',
        html: `<div class="pin"><div class="pin-dot hotel-pin"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 18V7m18 11v-4a2 2 0 0 0-2-2H8v4m-5 0h18M5 10h2"/></svg></div><div class="pin-label">${esc(label)}</div></div>`,
        iconSize: [32, 32], iconAnchor: [16, 16]
    });
}

function popupHtml(place, number) {
    const address = placeAddress(place);
    const name = esc(place.name);
    const photo = placeImage(place);
    const type = place.type_name || place.place_type;
    return `<article class="map-place-popup">
        ${photo ? `<div class="popup-photo">${media('', 106, photo, photoSizes.mapPopup)}</div>` : ''}
        <div class="popup-copy">
            <div class="popup-heading">${number ? `<span class="stop-index" aria-label="Остановка ${number}">${number}</span>` : ''}
                <h2 class="popup-title">${name}</h2></div>
            ${type || address ? `<p class="popup-address">${[type, address].filter(Boolean).map(esc).join(' · ')}</p>` : ''}
        </div>
        <div class="popup-actions">
            <a class="button dark" href="#place/${place.id}" data-map-place-link>О месте</a>
            ${place.model_3d ? `<a class="text-link" href="#place/${place.id}/3d" data-map-model="${place.id}">${icon('cube')} Смотреть в 3D</a>` : ''}
        </div>
    </article>`;
}

function revealMap() {
    if (narrowMap.matches) setMapView('map');
}

function setRouteNote(text) {
    const note = document.getElementById('map-route-note');
    if (note) { note.textContent = text; note.hidden = !text; }
}

function clearActiveRoute({ keepLocation = false } = {}) {
    activeRouteId = null;
    activeRouteDetail = null;
    selectedMapStop = null;
    routeRequest++;
    setRouteNote('');
    if (routeLayer && mapInstance) { mapInstance.removeLayer(routeLayer); routeLayer = null; }
    hotelLayer = null;
    document.getElementById('map-stop-sheet').close();
    document.getElementById('map-stop-dock').hidden = true;
    document.getElementById('map-context').hidden = true;
    document.getElementById('map-browse').hidden = false;
    if (placesLayer && mapInstance && !mapInstance.hasLayer(placesLayer)) placesLayer.addTo(mapInstance);
    if (!keepLocation) saveMapLocation();
}

function mapTiles() {
    return L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>', maxZoom: 19 });
}

const mapAssets = new Map();

function loadMapAsset(path) {
    if (!mapAssets.has(path)) {
        const request = new Promise((resolve, reject) => {
            const stylesheet = path.endsWith('.css');
            const element = document.createElement(stylesheet ? 'link' : 'script');
            element.onload = resolve;
            element.onerror = () => {
                element.remove();
                reject(new Error('Не удалось загрузить карту'));
            };
            if (stylesheet) {
                element.rel = 'stylesheet';
                element.href = path;
                document.head.prepend(element);
            } else {
                element.src = path;
                document.head.append(element);
            }
        }).catch(error => {
            mapAssets.delete(path);
            throw error;
        });
        mapAssets.set(path, request);
    }
    return mapAssets.get(path);
}

function loadLeaflet() {
    return Promise.all([
        loadMapAsset('vendor/leaflet/leaflet.css'),
        loadMapAsset('vendor/leaflet/leaflet.js')
    ]);
}

async function startFullMap(workspace, selection, camera, returningFromPlace) {
    const notice = workspace.querySelector('#map-data-error');
    notice.hidden = true;
    try {
        await Promise.all([
            loadLeaflet().then(() => loadMapAsset('vendor/leaflet.markercluster/leaflet.markercluster.js')),
            loadMapAsset('vendor/leaflet.markercluster/MarkerCluster.css'),
            loadMapAsset('vendor/leaflet.markercluster/MarkerCluster.Default.css')
        ]);
    } catch (error) {
        if (!workspace.isConnected) return;
        workspace.querySelector('#map-sidebar-list').replaceChildren();
        notice.hidden = false;
        loadError(notice, () => startFullMap(workspace, selection, camera, returningFromPlace), error);
        return;
    }
    if (workspace.isConnected) initMap(selection, camera, returningFromPlace);
}

async function initMap(selection, camera, returningFromPlace) {
    // A delayed zoom update can move a marker back into a cluster while its popup opens.
    const map = L.map('map', { zoomControl: false, scrollWheelZoom: true, zoomAnimation: false }).setView([55.104, 38.765], 15);
    map.attributionControl.setPrefix('<a href="https://leafletjs.com/" title="A JavaScript library for interactive maps">Leaflet</a>');
    mapInstance = map;
    mapPlacesRequest = undefined;
    const initialRequest = routeRequest;
    map.on('moveend', () => { if (map === mapInstance && activeRouteId) saveMapLocation(); });
    const notice = document.getElementById('map-tile-error');
    let failedTiles = 0;
    mapTiles().on('loading', () => { failedTiles = 0; }).on('tileerror', () => {
        failedTiles++;
        notice.textContent = 'Не удалось загрузить подложку карты. Маркеры и маршруты доступны.';
        notice.hidden = false;
    }).on('load', () => { notice.hidden = failedTiles === 0; }).addTo(map);
    const zoom = L.control.zoom({ position: 'topright', zoomInTitle: 'Приблизить', zoomOutTitle: 'Отдалить' }).addTo(map);
    const tools = zoom.getContainer();
    tools.querySelector('.leaflet-control-zoom-in').innerHTML = icon('plus');
    tools.querySelector('.leaflet-control-zoom-out').innerHTML = icon('minus');
    const fit = L.DomUtil.create('button', 'map-fit', tools);
    fit.type = 'button';
    fit.title = 'Показать весь выбранный маршрут или все места';
    fit.setAttribute('aria-label', fit.title);
    fit.innerHTML = icon('position');
    L.DomEvent.on(fit, 'click', fitMapOverview);
    L.control.scale({ imperial: false, position: 'bottomleft', maxWidth: 105 }).addTo(map);
    mapResizeObserver = new ResizeObserver(() => { if (map === mapInstance) map.invalidateSize(); });
    mapResizeObserver.observe(document.querySelector('.map-canvas'));
    await loadMapPlaces(map);
    if (map !== mapInstance) return;
    await loadMapSidebar();
    if (map !== mapInstance) return;
    if (selection.routeId && initialRequest === routeRequest) {
        await showRouteOnMap(selection.routeId, { stopNumber: selection.stopNumber, camera, returningFromPlace });
    }
    if (map !== mapInstance) return;
    if (pendingPlaceId) {
        const id = pendingPlaceId; pendingPlaceId = null;
        const place = mapPlaces.find(item => Number(item.id) === id);
        if (place) locatePlace(place);
    }
}

function fetchMapPlaces() {
    if (!mapPlacesRequest) {
        const request = fetchPlaces().catch(error => {
            if (request === mapPlacesRequest) mapPlacesRequest = undefined;
            throw error;
        });
        mapPlacesRequest = request;
    }
    return mapPlacesRequest;
}

async function loadMapPlaces(map) {
    const notice = document.getElementById('map-data-error');
    notice.hidden = true;
    try {
        const places = await fetchMapPlaces();
        if (map !== mapInstance) return;
        mapPlaces = places;
        const slug = new URLSearchParams(location.search).get('hotel');
        hotelOrigin = places.find(p => p.hotel_slug && (!slug || p.hotel_slug === slug) && coordinates(p)) || null;
        drawAllPlacesOnMap(places, false);
    } catch (error) {
        if (map !== mapInstance) return;
        notice.hidden = false;
        loadError(notice, async () => {
            await loadMapPlaces(map);
            if (map === mapInstance) await loadMapSidebar();
        }, error);
    }
}

function placeMarker(place, pair, number) {
    const markerIcon = !number && (place.hotel_slug || /гостиница/i.test(place.name))
        ? hotelIcon(place.name) : pinIcon(place.name, number);
    const id = Number(place.id);
    const marker = L.marker(pair, { icon: markerIcon, title: place.name, alt: place.name, placeId: id, stopNumber: number });
    let content;
    return marker.bindPopup(() => {
        const size = mapInstance.getSize();
        const options = marker.getPopup().options;
        options.maxHeight = Math.max(110, Math.min(310, size.y - 74));
        options.autoPanPaddingBottomRight = [narrowMap.matches ? 22 : 70, 22];
        if (!content) {
            const template = document.createElement('template');
            template.innerHTML = popupHtml(place, number);
            content = template.content.firstElementChild;
        }
        return content;
    }, { className: 'map-popup', minWidth: 0, maxWidth: 290, autoPanPaddingTopLeft: [16, 20] })
        .on('popupopen', event => {
            mapPopupPlaceId = id;
            if (number) selectedMapStop = number;
            event.target.getElement()?.classList.add('is-focused');
            const close = event.popup.getElement().querySelector('.leaflet-popup-close-button');
            close.setAttribute('aria-label', 'Закрыть карточку места');
            close.innerHTML = icon('xmark');
            if (number) event.popup.getElement().querySelector('[data-map-place-link]').onclick = saveMapLocation;
            updateMapPlaceSelection();
            if (activeRouteId) saveMapLocation();
        }).on('popupclose', event => {
            mapPopupPlaceId = null;
            event.target.getElement()?.classList.remove('is-focused');
            updateMapPlaceSelection();
            if (activeRouteId) saveMapLocation();
        });
}

function updateMapPlaceSelection() {
    document.querySelectorAll('.side-card[data-place]').forEach(card => {
        card.classList.toggle('active', card.dataset.place === String(mapPopupPlaceId));
    });
    document.querySelectorAll('[data-map-stop]').forEach(button => {
        if (button.dataset.mapStop === String(selectedMapStop)) button.setAttribute('aria-current', 'location');
        else button.removeAttribute('aria-current');
    });
    updateMapStopDock();
}

function drawAllPlacesOnMap(visiblePlaces = mapPlaces, fit = true) {
    const map = mapInstance;
    if (!map) return;
    if (placesLayer) map.removeLayer(placesLayer);
    if (focusedPlace) { map.removeLayer(focusedPlace); focusedPlace = null; }
    placesLayer = L.markerClusterGroup({ disableClusteringAtZoom: 17, showCoverageOnHover: false, animate: false });
    const markers = [];
    for (const place of visiblePlaces) {
        const pair = coordinates(place);
        if (pair) markers.push(placeMarker(place, pair));
    }
    placesLayer.addLayers(markers);
    placesLayer.addTo(map);
    if (fit && markers.length > 1) map.fitBounds(placesLayer.getBounds(), { padding: [45, 45], maxZoom: 15, animate: false });
    else if (fit && markers.length === 1) map.setView(markers[0].getLatLng(), 16, { animate: false });
}

function locatePlace(place) {
    const pair = coordinates(place);
    if (!mapInstance || !pair) return;
    revealMap();
    mapInstance.invalidateSize();
    mapInstance.setView(pair, 17, { animate: false });
    let marker = placesLayer?.getLayers().find(marker => marker.options.placeId === Number(place.id));
    if (focusedPlace) { mapInstance.removeLayer(focusedPlace); focusedPlace = null; }
    if (!marker) {
        marker = placeMarker(place, pair).addTo(mapInstance);
        focusedPlace = marker;
    }
    openMapMarker(marker);
}

function openMapMarker(marker, { autoPan = true, focus = '.leaflet-popup-close-button' } = {}) {
    if (!marker) return;
    const popup = marker.getPopup();
    popup.options.autoPan = autoPan;
    marker.openPopup();
    popup.options.autoPan = true;
    const previousFocus = document.activeElement;
    if (focus) requestAnimationFrame(() => {
        if (popup.isOpen() && document.activeElement === previousFocus) {
            popup.getElement()?.querySelector(focus)?.focus({ preventScroll: true });
        }
    });
}

function showMapStop(number, options) {
    const marker = routeLayer?.getLayers().find(layer => layer.options.stopNumber === number);
    if (!marker) return;
    revealMap();
    openMapMarker(marker, options);
}

function mapStopList(points) {
    return `<ol class="map-stop-list">${points.map((point, index) => `<li>
        <button type="button" data-map-stop="${index + 1}"><span class="stop-index" aria-hidden="true">${index + 1}</span><span>${esc(point.name)}</span>${icon('map-pin')}</button></li>`).join('')}</ol>`;
}

function updateMapStopDock() {
    if (!activeRouteDetail) return;
    const points = activeRouteDetail.points;
    const dock = document.getElementById('map-stop-dock');
    const current = selectedMapStop ?? 0;
    const position = current ? `${current} из ${points.length} · ${points[current - 1].name}` : stopCount(points.length);
    const status = document.getElementById('map-stop-position');
    if (status.textContent !== position) status.textContent = position;
    const previous = dock.querySelector('.map-stop-prev');
    const next = dock.querySelector('.map-stop-next');
    const disablePrevious = current <= 1;
    const disableNext = current >= points.length;
    if ((disablePrevious && document.activeElement === previous) || (disableNext && document.activeElement === next)) {
        dock.querySelector('.map-stop-open').focus({ preventScroll: true });
    }
    previous.disabled = disablePrevious;
    next.disabled = disableNext;
}

function renderMapStopDock(detail) {
    const dock = document.getElementById('map-stop-dock');
    const sheet = document.getElementById('map-stop-sheet');
    const list = sheet.querySelector('.map-stop-sheet-list');
    sheet.querySelector('#map-stop-sheet-route').textContent = detail.name;
    list.innerHTML = mapStopList(detail.points);
    sheet.querySelector('.map-stop-close').onclick = () => sheet.close();
    sheet.onclick = event => {
        if (event.target !== sheet) return;
        const { left, right, top, bottom } = sheet.getBoundingClientRect();
        if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) sheet.close();
    };
    list.onclick = event => {
        const stop = event.target.closest('[data-map-stop]');
        if (!stop) return;
        sheet.close();
        showMapStop(Number(stop.dataset.mapStop));
    };
    dock.querySelector('.map-stop-open').onclick = () => {
        sheet.showModal();
        list.querySelector('[aria-current]')?.focus();
    };
    dock.querySelector('.map-stop-prev').onclick = () => showMapStop(selectedMapStop - 1, { focus: null });
    dock.querySelector('.map-stop-next').onclick = () => showMapStop((selectedMapStop ?? 0) + 1, { focus: null });
    dock.hidden = false;
    updateMapStopDock();
}

const walkCache = new Map();
let knownWalks;
function cachedWalks() {
    if (!knownWalks) {
        const snapshot = STATIC_PREVIEW ? fetchSiteSnapshot() : getJson('data/guide.json');
        knownWalks = Promise.all([snapshot, getJson('data/walks.json')]).then(([data, paths]) => new Map(data.routes.flatMap(route => {
            const points = route.points.map(coordinates);
            return paths[route.id]?.length && points.every(Boolean)
                ? [[points.map(pair => pair.join(',')).join(';'), paths[route.id]]] : [];
        }))).catch(() => new Map());
    }
    return knownWalks;
}

async function getWalkPath(latlngs) {
    if (latlngs.length < 2) return null;
    const key = latlngs.map(pair => pair.join(',')).join(';');
    if (walkCache.has(key)) return walkCache.get(key);
    const cached = (await cachedWalks()).get(key);
    if (cached) return cached;
    const coords = latlngs.map(p => `${p[1]},${p[0]}`).join(';');
    try {
        const res = await fetch(`https://routing.openstreetmap.de/routed-foot/route/v1/foot/${coords}?overview=full&geometries=geojson`, { signal: AbortSignal.timeout(8000) });
        if (!res.ok) return null;
        const data = await res.json();
        const geometry = data.routes && data.routes[0] && data.routes[0].geometry;
        if (!geometry) return null;
        const path = geometry.coordinates.map(c => [c[1], c[0]]);
        walkCache.set(key, path);
        return path;
    } catch (e) {
        return null;
    }
}

function mapRouteMeta(route) {
    return [route.length_km != null && fmtKm(route.length_km), route.points_count != null && stopCount(route.points_count),
        routeTimeSummary(route)].filter(Boolean).join(' · ');
}

function renderSelectedRoute(detail) {
    const list = document.getElementById('map-sidebar-list');
    const hadFocus = list.contains(document.activeElement);
    const meta = mapRouteMeta({ ...detail, points_count: detail.points.length });
    document.getElementById('map-browse').hidden = true;
    list.innerHTML = `<article class="map-route-index">
        <button class="text-link map-back" type="button" onclick="backToMapResults()">${icon('arrow-right')} Все маршруты</button>
        ${media('', 132, '', photoSizes.mapRoute, false, detail)}
        <h2>${esc(detail.name)}</h2>
        <p class="map-index-meta">${meta}</p>
        <div class="map-index-actions"><a class="text-link" href="#route/${detail.id}">О маршруте</a>
            ${hotelOrigin ? `<button type="button" class="text-link map-hotel-link">${icon('map-pin')} От гостиницы</button>` : ''}</div>
        <h3>Остановки</h3>
        ${mapStopList(detail.points)}
    </article>`;
    list.scrollTop = 0;
    list.querySelectorAll('[data-map-stop]').forEach(button => button.onclick = () => showMapStop(Number(button.dataset.mapStop)));
    renderMapStopDock(detail);
    if (hadFocus && !narrowMap.matches) list.querySelector('.map-back').focus({ preventScroll: true });
    const context = document.getElementById('map-context');
    context.hidden = false;
    document.getElementById('map-crumb').textContent = detail.name;
    document.getElementById('map-context-meta').textContent = meta;
    const button = document.getElementById('hotel-route-button');
    button.hidden = !hotelOrigin;
    button.onclick = () => showHotelRoute(detail.points[0]);
    const sidebarHotel = list.querySelector('.map-hotel-link');
    if (sidebarHotel) sidebarHotel.onclick = button.onclick;
}

async function showRouteOnMap(routeId, { stopNumber, camera, returningFromPlace } = {}) {
    const map = mapInstance;
    const request = ++routeRequest;
    let detail;
    try {
        detail = await fetchRouteDetails(routeId);
    } catch (error) {
        if (map && map === mapInstance && request === routeRequest) {
            const notice = document.getElementById('map-route-note');
            notice.hidden = false;
            loadError(notice, () => showRouteOnMap(routeId, { stopNumber, camera, returningFromPlace }), error);
        }
        return;
    }
    if (!map || map !== mapInstance || request !== routeRequest) return;
    if (!detail) {
        setRouteNote('Маршрут не найден. Выберите другой маршрут в списке.');
        return;
    }
    if (!detail.points?.length) {
        setRouteNote('В этом маршруте пока нет остановок.');
        return;
    }
    const latlngs = detail.points.map(coordinates);
    if (latlngs.some(pair => !pair)) {
        setRouteNote('В маршруте есть остановки с неверными координатами.');
        return;
    }
    revealMap();
    clearActiveRoute({ keepLocation: true });
    if (placesLayer) map.removeLayer(placesLayer);
    if (focusedPlace) { map.removeLayer(focusedPlace); focusedPlace = null; }
    const currentLayer = L.layerGroup().addTo(map);
    routeLayer = currentLayer;
    const stops = new Set(detail.points.map(p => Number(p.place_id)));
    for (const place of mapPlaces) {
        const pair = coordinates(place);
        if (pair && !stops.has(Number(place.id))) {
            L.circleMarker(pair, { radius: 4, stroke: false, fillColor: '#5f4b3c', fillOpacity: .32,
                interactive: false, className: 'muted-place' }).addTo(currentLayer);
        }
    }
    const line = L.polyline(latlngs, { color: '#772826', weight: 4, dashArray: '7, 8',
        opacity: .9, className: 'walking-route' }).addTo(currentLayer);
    const markers = detail.points.map((p, i) =>
        placeMarker({ ...p.place, id: p.place_id, name: p.name }, latlngs[i], i + 1).addTo(currentLayer));
    activeRouteId = routeId;
    activeRouteDetail = detail;
    renderSelectedRoute(detail);
    map.invalidateSize();
    if (camera) map.setView(camera.center, camera.zoom, { animate: false });
    else map.fitBounds(latlngs, { padding: [55, 55], maxZoom: 16, animate: false });
    const initialCenter = map.getCenter();
    const initialZoom = map.getZoom();
    const stop = stopNumber ? markers[stopNumber - 1] : null;
    if (stop) openMapMarker(stop, { autoPan: !camera, focus: returningFromPlace ? '[data-map-place-link]' : null });
    saveMapLocation();
    setRouteNote('Строим пешеходный путь…');
    const path = await getWalkPath(latlngs);
    if (routeLayer !== currentLayer || map !== mapInstance) return;
    if (path) {
        line.setLatLngs(path).setStyle({ dashArray: null });
        const stroke = line.getElement();
        if (stroke && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
            const length = stroke.getTotalLength();
            stroke.animate([{ strokeDasharray: length + 'px', strokeDashoffset: length + 'px' },
                { strokeDasharray: length + 'px', strokeDashoffset: '0px' }], { duration: 460, easing: 'ease-out' });
        }
        if (!camera && !hotelLayer && !mapPopupPlaceId && map.getZoom() === initialZoom && map.getCenter().equals(initialCenter)) {
            map.fitBounds(L.latLngBounds(path), { padding: [45, 45], maxZoom: 16, animate: false });
        }
    }
    if (!hotelLayer) setRouteNote([
        stopNumber && !stop ? 'Остановка не найдена в этом маршруте.' : '',
        path ? '' : 'Показана схема остановок. Пеший путь доступен в Яндекс Картах на странице маршрута.'
    ].filter(Boolean).join(' '));
}

async function showHotelRoute(firstStop) {
    const map = mapInstance;
    const route = routeLayer;
    if (!map || !route || !hotelOrigin) return;
    revealMap();
    map.closePopup();
    const start = coordinates(hotelOrigin), end = coordinates(firstStop);
    if (!start || !end) return;
    if (hotelLayer) route.removeLayer(hotelLayer);
    const pair = [start, end];
    const layer = L.layerGroup().addTo(route);
    hotelLayer = layer;
    const line = L.polyline(pair, { color: '#285567', weight: 5, dashArray: '4, 7',
        className: 'hotel-route-line' }).addTo(layer);
    placeMarker(hotelOrigin, start).addTo(layer);
    setRouteNote(`Уточняем путь от отеля до остановки «${firstStop.name}»…`);
    const routeLine = route.getLayers().find(item => item.options?.className === 'walking-route');
    map.fitBounds(line.getBounds().extend(routeLine.getBounds()), { padding: [45, 45], maxZoom: 16, animate: false });
    const path = await getWalkPath(pair);
    if (hotelLayer !== layer || mapInstance !== map || routeLayer !== route) return;
    if (path) {
        line.setLatLngs(path);
        map.fitBounds(line.getBounds().extend(routeLine.getBounds()), { padding: [45, 45], maxZoom: 16, animate: false });
    }
    setRouteNote(path ? `Путь от отеля до остановки «${firstStop.name}» показан синим.`
        : `Схема пути от отеля до остановки «${firstStop.name}». Пешеходный сервис недоступен.`);
}

function setMapFiltersOpen(open) {
    document.getElementById('map-filters').hidden = !open;
    document.getElementById('map-filter-toggle').setAttribute('aria-expanded', String(open));
}

function mapSearchWords(text) {
    const words = text.normalize('NFC').toLocaleLowerCase('ru').replace(/ё/g, 'е').match(/[\p{L}\p{N}]+/gu) || [];
    return words.map(word => word === 'ул' ? 'улица' : word);
}

async function loadMapSidebar() {
    const listContainer = document.getElementById('map-sidebar-list');
    if (!listContainer) return;
    const request = ++sidebarRequest;
    const filters = document.getElementById('map-filters');
    const toggle = document.getElementById('map-filter-toggle');
    const search = document.getElementById('map-search');
    const found = document.getElementById('map-found');
    const reset = document.getElementById('map-filter-reset');
    const isPlaces = currentMapTab === 'places';
    let selected = isPlaces ? mapPlaceType : mapRouteCategory;
    document.getElementById('map-browse').hidden = false;
    if (selected) setMapFiltersOpen(true);
    toggle.onclick = () => setMapFiltersOpen(filters.hidden);
    search.oninput = event => { mapQuery = event.target.value; };
    found.textContent = '';
    reset.hidden = true;
    filters.replaceChildren();
    filters.setAttribute('aria-label', isPlaces ? 'Типы мест' : 'Категории маршрутов');
    toggle.classList.toggle('has-filter', Boolean(selected));
    listContainer.innerHTML = mapListSkeleton(isPlaces);
    let items;
    try {
        items = isPlaces ? await fetchMapPlaces() : await fetchRoutes();
    } catch (error) {
        if (listContainer.isConnected && request === sidebarRequest) loadError(listContainer, loadMapSidebar, error);
        return;
    }
    if (!listContainer.isConnected || request !== sidebarRequest || activeRouteDetail) return;

    const keyOf = item => isPlaces ? (item.type_name || item.place_type) : (item.category || item.season);
    const searchable = items.map(item => ({
        item,
        text: mapSearchWords(isPlaces ? [item.name, keyOf(item), placeAddress(item)].join(' ') : item.name).join(' ')
    }));
    const options = uniq(items.map(keyOf));
    filters.innerHTML = [['', 'Все'], ...options.map(option => [option, option])]
        .map(([value, label]) => `<button type="button" class="chip" aria-pressed="${selected === value}" data-v="${esc(value)}">${esc(label)}</button>`).join('');

    const draw = () => {
        const words = mapSearchWords(mapQuery);
        const matches = searchable.filter(entry => words.every(word => entry.text.includes(word))).map(entry => entry.item);
        const list = selected ? matches.filter(item => keyOf(item) === selected) : matches;
        found.textContent = isPlaces ? `Мест: ${list.length}` : `Маршрутов: ${list.length}`;
        reset.hidden = !mapQuery.trim() && !selected;
        toggle.classList.toggle('has-filter', Boolean(selected));
        filters.querySelectorAll('.chip').forEach(button => button.setAttribute('aria-pressed', String(selected === button.dataset.v)));
        if (isPlaces) drawAllPlacesOnMap(list, false);
        listContainer.innerHTML = list.length ? list.map(item => {
            const id = Number(item.id);
            return `<article class="side-card" ${isPlaces ? 'data-place' : 'data-route'}="${id}">
                ${media('', 76, isPlaces ? placeImage(item) : '', photoSizes.mapList, false, isPlaces ? null : item)}
                <div><h3><a href="#${isPlaces ? 'place' : 'route'}/${id}">${esc(item.name)}</a></h3>
                    <p>${isPlaces ? [keyOf(item) || 'Место', placeAddress(item)].filter(Boolean).map(esc).join(' · ') : mapRouteMeta(item)}</p>
                    <div class="side-actions">
                        <button class="map-locate" type="button" data-locate="${id}" ${isPlaces && !coordinates(item) ? 'disabled' : ''}>${icon('map-pin')} На карте<span class="sr-only"> — ${esc(item.name)}</span></button>
                        ${isPlaces && item.model_3d ? `<a class="model-badge" href="#place/${id}/3d" data-map-model="${id}">${icon('cube')} 3D<span class="sr-only"> — ${esc(item.name)}</span></a>` : ''}
                    </div></div></article>`;
        }).join('') : `<div class="map-search-empty">
            <p class="empty">${selected && matches.length
                ? (isPlaces ? 'Совпадения есть среди мест другого типа.' : 'Совпадения есть в других категориях.')
                : words.length ? (isPlaces ? 'Ничего не найдено. Попробуйте другое название, тип или улицу.'
                    : 'Маршруты не найдены. Попробуйте другое название.')
                    : (isPlaces ? 'Места не найдены.' : 'Маршруты не найдены.')}</p>
            ${selected && matches.length ? `<button type="button" class="button" data-map-remove-filter>Снять фильтр «${esc(selected)}»</button>` : ''}
        </div>`;
        listContainer.scrollTop = 0;
        const removeFilter = listContainer.querySelector('[data-map-remove-filter]');
        if (removeFilter) removeFilter.onclick = () => {
            applyFilter('');
            listContainer.querySelector('.side-card h3 a')?.focus();
        };
        listContainer.querySelectorAll('[data-locate]').forEach(button => button.onclick = () => {
            const item = list.find(entry => String(entry.id) === button.dataset.locate);
            if (isPlaces) locatePlace(item); else showRouteOnMap(item.id);
        });
    };
    function applyFilter(value) {
        selected = value;
        if (isPlaces) mapPlaceType = selected; else mapRouteCategory = selected;
        draw();
    }

    filters.querySelectorAll('.chip').forEach(button => button.onclick = () => applyFilter(button.dataset.v));
    search.oninput = event => { mapQuery = event.target.value; draw(); };
    draw();
}

app.addEventListener('click', event => {
    const link = event.target.closest('a[data-map-model]');
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    const place = mapPlaces.find(item => Number(item.id) === Number(link.dataset.mapModel));
    if (!place?.model_3d) return;
    event.preventDefault();
    openPlaceModelDialog(place, link);
});

// ---------- РОУТИНГ ----------
function setActiveNav(name) {
    document.querySelectorAll('#site-nav a').forEach(a => {
        const active = a.dataset.nav === name;
        a.classList.toggle('active', active);
        if (active) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
}

function router() {
    const hash = window.location.hash || '#home';
    if (homeSession && ['#home', '#about', '#home/about', '#home/routes', '#home/map'].includes(hash)) {
        applyHomeHash(hash);
        return;
    }
    const mapLocation = readMapLocation(hash);
    const returningFromPlace = document.body.dataset.page === 'place';
    const camera = mapLocation?.routeId ? history.state?.mapCamera : null;
    pageVersion++;
    routeRequest++; sidebarRequest++;
    destroyHome();
    stopWatchingInlineModel();
    mapResizeObserver?.disconnect(); mapResizeObserver = null;
    if (mapInstance) {
        const previousMap = mapInstance;
        mapInstance = null;
        previousMap.remove();
        placesLayer = null; routeLayer = null; activeRouteId = null;
        activeRouteDetail = null; selectedMapStop = null; mapPopupPlaceId = null;
        focusedPlace = null; hotelOrigin = null; hotelLayer = null; mapPlaces = [];
    }
    renderedMapHash = mapLocation ? hash : null;
    const page = hash.startsWith('#place/') ? 'place' : hash.startsWith('#route/') ? 'route' : mapLocation ? 'map' : hash === '#catalog' ? 'catalog' : 'home';
    document.body.dataset.page = page;
    document.body.classList.toggle('is-map', page === 'map');

    if (hash.startsWith('#place/')) {
        setActiveNav('map');
        renderPlacePage(hash.split('/')[1], hash.split('/')[2] === '3d');
        window.scrollTo({ top: 0, behavior: 'instant' });
    } else if (hash.startsWith('#route/')) {
        setActiveNav('catalog');
        renderRoutePage(hash.split('/')[1]);
        window.scrollTo({ top: 0, behavior: 'instant' });
    } else if (mapLocation) {
        setActiveNav('map');
        if (mapLocation.routeId) selectMapTab('routes');
        app.innerHTML = renderMap(camera?.view);
        startFullMap(app.firstElementChild, mapLocation, camera, returningFromPlace);
        window.scrollTo({ top: 0, behavior: 'instant' });
    } else if (hash === '#catalog') {
        setActiveNav('catalog');
        app.innerHTML = renderCatalog();
        loadCatalogRoutes();
        window.scrollTo({ top: 0, behavior: 'instant' });
    } else {
        app.innerHTML = renderHome();
        mountHome();
        applyHomeHash(hash);
    }
}

function applyHomeHash(hash) {
    const target = { '#about': 'about', '#home/about': 'about', '#home/routes': 'home-walks', '#home/map': 'home-map' }[hash];
    setActiveNav(target === 'about' ? 'about' : '');
    if (target) document.getElementById(target)?.scrollIntoView();
    else window.scrollTo({ top: 0, behavior: 'instant' });
}

window.addEventListener('hashchange', router);
document.addEventListener('DOMContentLoaded', router);
