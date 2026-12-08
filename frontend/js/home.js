const homePhotos = 'media/photos/';
let homeSession = null;

function homeCoverPicture(season) {
    const winter = season === 'winter';
    const small = winter ? 'kremlin-winter-720.webp' : 'kremlin-900.webp';
    const large = winter ? 'kremlin-winter-1440.webp' : 'kremlin-1820.webp';
    return `<picture data-cover-season="${season}">
        <source type="image/avif" srcset="${coverSources[season]}" sizes="${coverSizes}">
        <source media="(max-width: 720px)" srcset="${homePhotos}${small}">
        <img width="1820" height="1365" src="${homePhotos}${large}" alt="Маринкина башня и кирпичная стена Коломенского кремля" fetchpriority="high"></picture>`;
}

function homeCoverCredit(season) {
    return season === 'winter'
        ? '<a class="winter-cover-credit" href="credits.html">Зимняя обработка снимка</a>'
        : '<a class="regular-cover-credit" href="https://commons.wikimedia.org/wiki/File:Коломна_2025,_Маринкина_башня.jpg">Vsatinet · CC0</a>';
}

function homeCoverPhoto() {
    const season = document.documentElement.dataset.season;
    return `<div class="home-cover-frame">${homeCoverPicture(season)}
        <button class="hero-snow-toggle" type="button" aria-label="Снегопад на обложке" aria-pressed="false" hidden>${icon('season-snow')}</button>
      </div>
      <figcaption class="wrap caption"><span>Маринкина башня, Коломенский кремль</span>
        <span class="home-cover-credits">${homeCoverCredit('regular')}${homeCoverCredit('winter')}</span></figcaption>`;
}

function renderHome() {
    return `
    <section class="home-cover" aria-labelledby="home-title">
      <div class="wrap home-cover-head">
        <h1 id="home-title">Коломна<span>.</span></h1>
        <div class="home-intro"><p>Пеший путеводитель по кремлю и старому Посаду.</p>
          <a class="sign-link" href="#home/routes">Выбрать прогулку ${icon('arrow-right')}</a>
        </div>
      </div>
      <figure class="home-cover-photo" data-cover-season="${document.documentElement.dataset.season}">${homeCoverPhoto()}</figure>
    </section>
    <div class="wrap"><section class="hotel-welcome" id="hotel-welcome" hidden></section></div>
    <section class="home-city wrap" id="about" aria-labelledby="city-title">
      <div class="home-section-head"><h2 id="city-title">Город в <em>деталях</em></h2>
        <p>За Пятницкими воротами начинается старый Посад. На Посадской улице стоят церковь Николы и купеческий дом с музеем пастилы.</p>
      </div>
      <div class="home-city-spread">
        <figure>${photoMarkup(homePhotos + 'posad.webp', 'Белокаменная церковь Николы на Посаде', '(max-width: 660px) 90vw, 50vw', 'width="1120" height="1120" loading="lazy" decoding="async"')}
          <figcaption class="caption"><span>Церковь Николы на Посаде</span><span><a href="https://commons.wikimedia.org/wiki/File:Kolomna_04-2014_img38_Posadskaya.jpg">А.Савин, Википедия</a> · <a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a></span></figcaption>
        </figure>
        <article class="home-place"><p class="home-address">Посадская улица, 13А</p><h3>Музей «Коломенская пастила»</h3>
          <p>В купеческой гостиной подают пастилу к чаю и рассказывают о посадских садах.</p>
          ${photoMarkup(homePhotos + 'pastila-room.webp', 'Чай и угощение в гостиной музея коломенской пастилы', '(max-width: 660px) 90vw, 35vw', 'width="768" height="768" loading="lazy" decoding="async"')}
          <div class="actions" id="home-place-links"><a class="text-link" href="#map" onclick="selectMapTab('places')">Места на карте</a></div>
        </article>
      </div>
    </section>
    <section class="home-walks" id="home-walks" aria-labelledby="walks-title">
      <div class="wrap">
        <div class="home-section-head"><h2 id="walks-title">Готовые прогулки</h2><a class="text-link" href="#catalog">Все маршруты</a></div>
        <div class="home-walk-spread">
          <div class="home-walk-picker"><div class="home-indicator" aria-hidden="true" hidden></div><div id="home-routes"></div></div>
          <div class="home-walk-preview" id="home-walk-preview"></div>
        </div>
      </div>
    </section>
    <section class="home-map wrap" id="home-map" aria-labelledby="home-map-title">
      <div class="home-section-head"><h2 id="home-map-title">Карта Коломны</h2><a class="text-link" href="#map" onclick="selectMapTab('places')">Все места на карте</a></div>
      <div class="home-map-spread">
        <div class="home-map-picker" id="home-map-picker"></div>
        <div class="home-map-frame"><div id="home-map-preview" aria-label="Маршруты по центру Коломны"></div>
          <div id="home-map-tools" class="map-buttons" aria-label="Управление картой" hidden>
            <button type="button" class="icon-button" data-zoom="in" aria-label="Приблизить">${icon('plus')}</button>
            <button type="button" class="icon-button" data-zoom="out" aria-label="Отдалить">${icon('minus')}</button>
            <button type="button" class="icon-button" data-zoom="fit" aria-label="Показать весь маршрут">${icon('position')}</button>
          </div>
        </div>
        <aside class="home-map-panel" aria-label="Остановки на карте">
          <h3>Остановки</h3>
          <div id="home-map-stops" aria-live="polite"></div>
          <p id="home-map-note" class="home-map-note" role="status"></p>
          <a href="#map" id="home-full-map" class="text-link">Маршрут на полной карте</a>
        </aside>
      </div>
    </section>`;
}

function destroyHome() {
    if (!homeSession) return;
    homeSession.coverEvents.abort();
    homeSession.stopSnow?.();
    homeSession.observer?.disconnect();
    homeSession.walkPhotoObserver?.disconnect();
    homeSession.pickerEvents?.abort();
    homeSession.resize?.disconnect();
    homeSession.map?.remove();
    homeSession = null;
}

function mountHomeCover(state) {
    const figure = document.querySelector('.home-cover-photo');
    const frame = figure.querySelector('.home-cover-frame');
    const snowButton = frame.querySelector('.hero-snow-toggle');
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let current = frame.querySelector('picture');
    let pending = null;
    let finishReveal = null;

    const showingWinter = () => current.dataset.coverSeason === 'winter' &&
        document.documentElement.dataset.season === 'winter';
    const syncSnow = () => {
        if (!showingWinter()) {
            state.stopSnow?.();
            state.stopSnow = null;
            snowButton.hidden = true;
            return;
        }
        if (state.stopSnow) return;
        import('./hero-snow.js').then(({ mountHeroSnow }) => {
            if (state === homeSession && frame.isConnected && showingWinter() && !state.stopSnow) {
                state.stopSnow = mountHeroSnow(frame);
            }
        }).catch(console.error);
    };

    document.addEventListener('seasonchange', async ({ detail: { season } }) => {
        pending?.remove();
        pending = null;
        if (current.dataset.coverSeason === season) {
            if (!finishReveal) syncSnow();
            return;
        }

        const template = document.createElement('template');
        template.innerHTML = homeCoverPicture(season);
        const incoming = template.content.firstElementChild;
        incoming.className = 'home-cover-pending';
        incoming.setAttribute('aria-hidden', 'true');
        current.after(incoming);
        pending = incoming;
        const image = incoming.querySelector('img');
        try {
            await image.decode();
        } catch {
            // A responsive source may change while decoding. Keep the current
            // picture if the new source did not finish loading.
            if (pending === incoming && !image.complete) await image.decode().catch(() => {});
        }
        if (pending !== incoming || !frame.isConnected) return;
        pending = null;
        if (!image.naturalWidth) {
            incoming.remove();
            syncSnow();
            return;
        }

        finishReveal?.();
        const outgoing = current;
        outgoing.className = 'home-cover-outgoing';
        outgoing.setAttribute('aria-hidden', 'true');
        current = incoming;
        incoming.className = '';
        incoming.removeAttribute('aria-hidden');
        figure.dataset.coverSeason = season;
        const bounds = frame.getBoundingClientRect();
        if (motion.matches || bounds.bottom <= 0 || bounds.top >= innerHeight) {
            outgoing.remove();
            syncSnow();
            return;
        }

        incoming.classList.add('home-cover-reveal');
        const enteringWinter = season === 'winter';
        const animation = incoming.animate([
            { maskPosition: enteringWinter ? '0% 50%' : '100% 50%', opacity: .46 },
            { maskPosition: enteringWinter ? '100% 50%' : '0% 50%', opacity: 1 }
        ], { duration: 920, easing: 'cubic-bezier(.27, .12, .38, 1)', fill: 'both' });
        const finish = () => {
            animation.cancel();
            incoming.classList.remove('home-cover-reveal');
            outgoing.remove();
            finishReveal = null;
        };
        finishReveal = finish;
        animation.onfinish = () => {
            if (finishReveal !== finish) return;
            finish();
            syncSnow();
        };
    }, { signal: state.coverEvents.signal });
    state.coverEvents.signal.addEventListener('abort', () => {
        pending?.remove();
        pending = null;
        finishReveal?.();
    }, { once: true });
    motion.addEventListener('change', () => {
        if (motion.matches && finishReveal) {
            finishReveal();
            syncSnow();
        }
    }, { signal: state.coverEvents.signal });
    syncSnow();
}

function mountHome() {
    const state = { map: null, route: null, request: 0, markers: [], stop: 0, coverEvents: new AbortController() };
    homeSession = state;
    mountHomeCover(state);
    const target = document.getElementById('home-map-preview');
    state.observer = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        state.observer.disconnect();
        initHomeMap(state, target);
    }, { rootMargin: '220px' });
    state.observer.observe(target);
    loadHomeRoutes(state);
    loadHotelWelcome();
    fetchPlaces().then(places => {
        const museum = places.find(place => place.name === 'Музей «Коломенская пастила»');
        if (state !== homeSession || !museum) return;
        document.getElementById('home-place-links').innerHTML = `
          <a class="text-link" href="#place/${museum.id}">О музее</a>
          ${museum.model_3d ? `<a class="button" href="#place/${museum.id}/3d">${icon('cube')} Смотреть в 3D</a>` : ''}`;
    }).catch(() => {});
}

async function loadHomeRoutes(state) {
    const container = document.getElementById('home-routes');
    const preview = document.getElementById('home-walk-preview');
    container.innerHTML = homeWalkListSkeleton();
    preview.innerHTML = homeWalkPreviewSkeleton();
    try {
        const routes = await fetchRoutes();
        if (state !== homeSession) return;
        if (!routes.length) {
            container.innerHTML = '<p class="empty">Маршрутов пока нет.</p>';
            preview.replaceChildren();
            return;
        }
        const preferred = (document.documentElement.dataset.season === 'winter' && routes.find(route => Number(route.id) === winterShortWalkId))
            || routes.find(route => route.name === 'Кремль и Посад');
        routes.sort((a, b) => Number(b === preferred) - Number(a === preferred));
        container.innerHTML = `<ul class="home-walk-list" aria-label="Прогулки">${routes.map(route => `
          <li><button type="button" aria-pressed="false" aria-controls="home-walk-preview home-walk-actions home-map-stops" data-route="${route.id}">
            <span class="home-walk-title">${esc(route.name)}</span><span class="home-walk-meta">${[
              route.length_km != null && fmtKm(route.length_km), route.points_count != null && stopCount(route.points_count),
              routeTimeSummary(route)].filter(Boolean).join(' · ')}</span>
          </button></li>`).join('')}</ul>`;
        container.onclick = event => {
            const button = event.target.closest('[data-route]');
            if (button) selectHomeRoute(state, routes.find(route => String(route.id) === button.dataset.route), true);
        };
        mountHomeRoutePicker(state, routes);
        preview.innerHTML = `<figure class="home-walk-scene">
            <div class="home-walk-image">
                <div class="skeleton skeleton-tile home-walk-photo-pending" aria-hidden="true" hidden></div>
                <p class="home-walk-photo-error" role="status" hidden>Фото прогулки не загрузилось.</p>
            </div>
            <figcaption aria-live="polite"></figcaption>
          </figure>
          <div class="actions home-walk-actions" id="home-walk-actions">
            <a class="text-link" href="#catalog">О маршруте</a>
            <a class="button" href="#home/map">${icon('map')} На карте</a>
          </div>`;
        state.walkPreview = preview;
        state.walkActions = preview.querySelector('#home-walk-actions');
        state.walkPhotoObserver = new IntersectionObserver(([entry]) => {
            if (!entry.isIntersecting) return;
            state.walkPhotoObserver.disconnect();
            state.walkPhotoObserver = null;
            loadHomeWalkPhoto(state, state.route, false);
        }, { rootMargin: '220px' });
        state.walkPhotoObserver.observe(preview.querySelector('.home-walk-image'));
        narrowMap.addEventListener('change', () => positionHomeWalkActions(state), { signal: state.pickerEvents.signal });
        document.addEventListener('seasonchange', () => {
            if (state.route && !preview.querySelector('.home-walk-image img')) loadHomeWalkPhoto(state, state.route);
        }, { signal: state.pickerEvents.signal });
        state.resize = new ResizeObserver(() => positionHomeIndicator(container));
        state.resize.observe(container);
        selectHomeRoute(state, routes[0]);
    } catch (error) {
        if (state === homeSession) {
            preview.replaceChildren();
            loadError(container, () => loadHomeRoutes(state), error);
        }
    }
}

function mountHomeRoutePicker(state, routes) {
    const picker = document.getElementById('home-map-picker');
    picker.innerHTML = `<span class="home-map-picker-label" id="home-route-label">Маршрут</span>
      <div class="home-route-select">
        <button type="button" class="home-route-trigger" id="home-route-picker" role="combobox"
          aria-labelledby="home-route-label home-route-value" aria-expanded="false" aria-controls="home-route-options">
          <span id="home-route-value">${esc(routes[0].name)}</span>${icon('nav-arrow-down')}
        </button>
        <ul class="home-route-options" id="home-route-options" role="listbox" aria-labelledby="home-route-label" hidden>
          ${routes.map((route, index) => `<li id="home-route-option-${index}" role="option" aria-selected="${index === 0}">${esc(route.name)}</li>`).join('')}
        </ul>
      </div>`;
    const trigger = picker.querySelector('button');
    const list = picker.querySelector('ul');
    const options = [...list.children];
    let selected = 0, active = 0;
    state.syncRoutePicker = route => {
        selected = routes.indexOf(route);
        trigger.querySelector('span').textContent = route.name;
        options.forEach((option, index) => option.setAttribute('aria-selected', String(index === selected)));
    };
    function highlight(index) {
        active = (index + options.length) % options.length;
        options.forEach((option, position) => option.classList.toggle('is-active', position === active));
        trigger.setAttribute('aria-activedescendant', options[active].id);
        const option = options[active];
        if (option.offsetTop < list.scrollTop) list.scrollTop = option.offsetTop;
        const bottom = option.offsetTop + option.offsetHeight;
        if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight;
    }
    function setOpen(open) {
        list.hidden = !open;
        trigger.setAttribute('aria-expanded', String(open));
        if (!open) {
            trigger.removeAttribute('aria-activedescendant');
            return;
        }
        const rect = trigger.getBoundingClientRect();
        const above = rect.top - document.querySelector('.site-header').getBoundingClientRect().bottom - 8;
        const below = window.innerHeight - rect.bottom - 8;
        const opensUp = below < Math.min(250, list.scrollHeight) && above > below;
        list.classList.toggle('opens-up', opensUp);
        list.style.setProperty('--picker-space', `${Math.max(120, opensUp ? above : below)}px`);
        highlight(selected);
    }
    function choose(index) {
        setOpen(false);
        trigger.focus({ preventScroll: true });
        selectHomeRoute(state, routes[index], true);
    }
    trigger.onclick = () => setOpen(list.hidden);
    trigger.onkeydown = event => {
        switch (event.key) {
            case 'ArrowDown':
            case 'ArrowUp':
                if (list.hidden) setOpen(true);
                else highlight(active + (event.key === 'ArrowDown' ? 1 : -1));
                break;
            case 'Home':
            case 'End':
                if (list.hidden) setOpen(true);
                highlight(event.key === 'Home' ? 0 : options.length - 1);
                break;
            case 'Enter':
            case ' ':
                if (list.hidden) setOpen(true); else choose(active);
                break;
            case 'Escape':
                if (list.hidden) return;
                setOpen(false);
                break;
            case 'Tab':
                setOpen(false);
                return;
            default:
                return;
        }
        event.preventDefault();
    };
    list.onclick = event => {
        const index = options.indexOf(event.target.closest('[role=option]'));
        if (index >= 0) choose(index);
    };
    state.pickerEvents?.abort();
    state.pickerEvents = new AbortController();
    document.addEventListener('pointerdown', event => {
        if (!picker.contains(event.target) && !list.hidden) setOpen(false);
    }, { signal: state.pickerEvents.signal });
}

function positionHomeIndicator(container) {
    const selected = container.querySelector('[aria-pressed=true]');
    if (!selected) return;
    const marker = container.parentElement.querySelector('.home-indicator');
    const y = selected.getBoundingClientRect().top - container.getBoundingClientRect().top + 23;
    marker.style.transform = `translateY(${y}px)`;
    marker.hidden = false;
}

function positionHomeWalkActions(state) {
    const actions = state.walkActions;
    const parent = narrowMap.matches
        ? document.querySelector('#home-routes [aria-pressed="true"]')?.parentElement
        : state.walkPreview;
    if (!parent || actions.parentElement === parent) return;
    const focused = actions.contains(document.activeElement) ? document.activeElement : null;
    parent.append(actions);
    focused?.focus({ preventScroll: true });
}

function selectHomeRoute(state, route, animate = false) {
    if (!route || route === state.route) return;
    state.route = route;
    const list = document.getElementById('home-routes');
    list.querySelectorAll('[data-route]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.route === String(route.id))));
    state.walkPreview.querySelector('figcaption').innerHTML = routeDescription(route);
    state.walkActions.querySelector('.text-link').href = `#route/${route.id}`;
    positionHomeWalkActions(state);
    positionHomeIndicator(list);
    state.syncRoutePicker(route);
    document.getElementById('home-full-map').href = routeMapHash(route.id);
    if (state.map) drawHomeRoute(state);
    loadHomeWalkPhoto(state, route, animate);
}

async function loadHomeWalkPhoto(state, route, animate = true) {
    if (state.walkPhotoObserver) return;
    const request = {};
    state.walkPhotoRequest = request;
    const isCurrent = () => state === homeSession && request === state.walkPhotoRequest;
    const frame = state.walkPreview.querySelector('.home-walk-image');
    const pending = frame.querySelector('.home-walk-photo-pending');
    const error = frame.querySelector('.home-walk-photo-error');
    const gate = route.name === 'Кремль и Посад';
    const regular = gate ? homePhotos + 'pyatnitskie-gates.webp' : routeImage(route);
    frame.classList.toggle('gate-photo', gate);
    frame.querySelectorAll('img').forEach(image => image.remove());
    pending.hidden = false;
    error.hidden = true;

    const buffer = document.createElement('div');
    buffer.innerHTML = routePhotoMarkup(route, '', '(max-width: 760px) 90vw, 46vw', 'decoding="async"', regular);
    const image = buffer.querySelector('img');
    const onerror = image?.getAttribute('onerror');
    image?.removeAttribute('onerror');
    let decoded = image && await decodeRoutePhoto(image, isCurrent);
    if (!isCurrent()) return;
    if (!decoded && image?.dataset.routePhotoSeason === 'winter' && regular) {
        setRoutePhoto(image, regular);
        decoded = await decodeRoutePhoto(image, isCurrent);
        if (!isCurrent()) return;
    }

    state.walkPhotoRequest = null;
    pending.hidden = true;
    if (!decoded) {
        error.hidden = false;
        return;
    }
    image.setAttribute('onerror', onerror);
    frame.append(image);
    if (animate && isPreviewOnscreen(frame) && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        image.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.22, 1, .36, 1)' });
    }
}

let guideBasemapRequest;

function loadGuideBasemap() {
    guideBasemapRequest ??= fetch('data/base-map.json').then(response => {
        if (!response.ok) throw Error('Карта недоступна');
        return response.json();
    }).catch(error => {
        guideBasemapRequest = undefined;
        throw error;
    });
    return guideBasemapRequest;
}

async function initHomeMap(state, element) {
    if (state !== homeSession) return;
    const basemap = loadGuideBasemap().catch(() => null);
    try {
        await loadLeaflet();
    } catch (error) {
        if (state === homeSession) loadError(element, () => initHomeMap(state, element), error);
        return;
    }
    if (state !== homeSession) return;
    element.replaceChildren();
    const map = L.map(element, { zoomControl: false, scrollWheelZoom: false, preferCanvas: true,
        minZoom: 14, maxZoom: 17, zoomSnap: .5, zoomDelta: .5 }).setView([55.104, 38.764], 15);
    state.map = map;
    map.attributionControl.setPrefix(false);
    L.control.scale({ imperial: false, position: 'bottomright', maxWidth: 105 }).addTo(map);
    state.layer = L.layerGroup().addTo(map);
    const tools = document.getElementById('home-map-tools');
    tools.hidden = false;
    tools.onclick = event => {
        const action = event.target.closest('[data-zoom]')?.dataset.zoom;
        if (action === 'in') map.zoomIn();
        else if (action === 'out') map.zoomOut();
        else if (action === 'fit') fitHomeRoute(state);
    };
    const syncZoom = () => {
        tools.querySelector('[data-zoom=in]').disabled = map.getZoom() >= map.getMaxZoom();
        tools.querySelector('[data-zoom=out]').disabled = map.getZoom() <= map.getMinZoom();
    };
    map.on('zoomend', syncZoom);
    syncZoom();
    document.getElementById('home-map-stops').onclick = event => {
        const button = event.target.closest('[data-stop]');
        if (!button) return;
        const index = Number(button.dataset.stop);
        selectHomeStop(state, index);
        state.markers[index]?.openPopup();
    };
    drawHomeRoute(state);
    const base = await basemap;
    if (state !== homeSession) return;
    if (base) drawHomeGeography(map, base);
    else mapTiles().addTo(map);
}

function drawHomeGeography(map, base) {
    const fill = { green: '#e1e6d4', water: '#bad4d8', buildings: '#ded3c4' };
    const roads = { path: ['#faf7f0', 1.1], road: ['#fffdf8', 3.1], main: ['#fffdf8', 4.7], wall: ['#b28e78', 1.7] };
    map.createPane('preview-geography').style.zIndex = '350';
    const renderer = L.canvas({ pane: 'preview-geography' });
    for (const [kind, geometries] of Object.entries(base.groups)) {
        const [color, weight] = roads[kind] || [];
        const style = fill[kind] ? { stroke: false, fill: true, fillOpacity: 1, fillColor: fill[kind] } : { color, weight };
        if (kind === 'road' || kind === 'main') L.geoJSON(geometries, { style: { color: '#d8cdbd', weight: weight + 1.8, opacity: .48 }, renderer, interactive: false }).addTo(map);
        L.geoJSON(geometries, { style, renderer, interactive: false }).addTo(map);
    }
    map.createPane('preview-labels').style.zIndex = '401';
    for (const [name, lat, lng, type] of base.labels) {
        if (type !== 'river' && !name.includes('улица')) continue;
        L.marker([lat, lng], { pane: 'preview-labels', interactive: false, keyboard: false,
            icon: L.divIcon({ className: 'home-map-label ' + type, html: `<span>${esc(name)}</span>`, iconSize: [0, 0] }) }).addTo(map);
    }
    map.attributionControl.addAttribution('© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>');
}

function fitHomeRoute(state) {
    if (!state.bounds?.isValid()) return;
    const bounds = L.latLngBounds(state.bounds.getSouthWest(), state.bounds.getNorthEast());
    if (state.route.name === 'Кремль и Посад') bounds.extend([[55.1022, 38.7515], [55.1101, 38.7702]]);
    state.map.invalidateSize();
    state.map.fitBounds(bounds, { padding: [32, 38], maxZoom: 16, animate: false });
}

function selectHomeStop(state, index) {
    state.stop = index;
    document.querySelectorAll('[data-stop]').forEach(button => button.setAttribute('aria-pressed', String(Number(button.dataset.stop) === index)));
    for (const marker of new Set(state.markers)) marker.getElement()?.classList.toggle('is-selected', marker === state.markers[index]);
}

async function drawHomeRoute(state) {
    if (!state.route || !state.layer) return;
    const request = ++state.request;
    const active = () => state === homeSession && request === state.request;
    const list = document.getElementById('home-map-stops');
    const note = document.getElementById('home-map-note');
    state.layer.clearLayers();
    state.bounds = null;
    state.markers = [];
    list.innerHTML = homeMapStopsSkeleton();
    note.textContent = '';
    try {
        const detail = await fetchRouteDetails(state.route.id);
        if (!active()) return;
        const points = detail?.points || [];
        const coords = points.map(coordinates);
        if (!points.length || coords.some(pair => !pair)) {
            list.innerHTML = '<p class="empty">Остановки этого маршрута недоступны на карте.</p>';
            return;
        }
        list.innerHTML = `<ol>${points.map((point, index) => `<li><button type="button" data-stop="${index}" aria-pressed="false"><span>${index + 1}</span>${esc(point.name)}</button></li>`).join('')}</ol>`;
        const groups = new Map();
        points.forEach((point, index) => {
            const key = coords[index].join(',');
            const group = groups.get(key) || [];
            group.push({ point, index });
            groups.set(key, group);
        });
        const halo = L.polyline(coords, { color: '#fffcf6', weight: 7, interactive: false }).addTo(state.layer);
        const line = L.polyline(coords, { color: '#772826', weight: 3.5, dashArray: '5 6', interactive: false }).addTo(state.layer);
        for (const group of groups.values()) {
            const ids = group.map(({ index }) => index);
            const label = ids.map(index => index + 1).join('/');
            const name = group.map(({ point }) => point.name).join(' / ');
            const width = ids.length > 1 ? Math.max(34, label.length * 7 + 10) : 32;
            const height = width;
            const marker = L.marker(coords[ids[0]], { title: name, alt: name,
                icon: L.divIcon({ className: 'home-map-marker', html: label, iconSize: [width, height], iconAnchor: [width / 2, height / 2] }) })
                .bindPopup(group.map(({ point }) => `<p><a href="#place/${point.place_id}">${esc(point.name)}</a></p>`).join(''), { offset: [0, -13] })
                .addTo(state.layer);
            ids.forEach(index => { state.markers[index] = marker; });
            marker.on('popupopen', () => { if (!ids.includes(state.stop)) selectHomeStop(state, ids[0]); });
        }
        state.bounds = line.getBounds();
        fitHomeRoute(state);
        selectHomeStop(state, 0);
        const path = await getWalkPath(coords);
        if (!active()) return;
        if (path) {
            halo.setLatLngs(path);
            line.setLatLngs(path).setStyle({ dashArray: null });
            state.bounds = line.getBounds();
        } else {
            note.textContent = 'Пунктир показывает остановки без пешеходных переходов.';
        }
    } catch (error) {
        if (active()) loadError(list, () => drawHomeRoute(state), error);
    }
}
