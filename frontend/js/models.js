let modelViewerLibrary = null;
let modelViewerAttempts = 0;
let activeModelWidget = null;
let inlineModelObserver = null;
const modelStates = new WeakMap();
const MODEL_SETTINGS = {
    regular: { distance: 105, maxDistance: 250, exposure: .98 },
    winter: { distance: 99, maxDistance: 240, exposure: .91 }
};
const DEFAULT_MODEL_FOV = 30;
const GALLERY_ENVIRONMENT = 'media/model-light/gallery.hdr';

function defaultModelOrbit(settings) {
    return `30deg 65deg ${settings.distance}%`;
}

function winterModelsEnabled() {
    return document.documentElement.dataset.season === 'winter';
}

function modelSource(widget) {
    const winter = winterModelsEnabled() && Boolean(widget.dataset.modelWinterSrc);
    return {
        winter,
        src: winter ? widget.dataset.modelWinterSrc : widget.dataset.modelSrc,
        poster: winter ? widget.dataset.modelWinterPoster : widget.dataset.modelPoster
    };
}

function updateModelPoster(widget) {
    const image = widget.querySelector('.model-poster');
    const { poster } = modelSource(widget);
    const samePoster = image.getAttribute('src') === poster;
    if (!poster) image.removeAttribute('src');
    else if (!samePoster) image.setAttribute('src', poster);
    image.hidden = !poster || (samePoster && image.complete && !image.naturalWidth);
    image.setAttribute('aria-hidden', String(widget.classList.contains('is-ready')));
}

function modelBlock(place, height, inline = false) {
    if (!place?.model_3d) return '';
    const label = place.model_label || place.name;
    const winter = place.model_winter;
    const poster = winterModelsEnabled() && winter?.src ? winter.poster : place.model_poster;
    return `<div class="model-widget ${inline ? 'model-widget-inline' : ''}"
        data-model-src="${esc(place.model_3d)}" data-model-label="${esc(label)}"
        data-model-poster="${esc(place.model_poster || '')}" data-model-winter-src="${esc(winter?.src || '')}"
        data-model-winter-poster="${esc(winter?.poster || '')}"
        style="--model-height:${height}px">
        <div class="model-stage">
            <span class="model-placeholder" aria-hidden="true">3D</span>
            <img class="model-poster" ${poster ? `src="${esc(poster)}"` : 'hidden'} alt="${esc(label)} — превью модели" width="720" height="534" loading="lazy">
            <p class="model-status" role="status" aria-live="polite" hidden></p>
        </div>
        <div class="model-footer">
            <button class="model-launch" type="button" data-model-action="load">${icon('cube')} Открыть 3D</button>
            <div class="model-toolbar" hidden>
                <div class="model-camera-controls" role="group" aria-label="Управление камерой">
                    <button type="button" data-model-action="rotate" aria-pressed="false">Автовращение</button>
                    <button type="button" data-model-action="reset" aria-label="Сбросить вид">${icon('refresh')} ${inline ? 'Сбросить' : 'Сбросить вид'}</button>
                </div>
                <button class="model-shake" type="button" data-model-action="shake" hidden>${icon('season-snow')} Встряхнуть шар</button>
            </div>
        </div>
        <p class="model-note">${inline ? 'Перетащите модель, чтобы повернуть.' : 'Перетащите модель, чтобы повернуть. Колесо мыши или жест двумя пальцами меняют масштаб.'}</p>
    </div>`;
}

function stopWatchingInlineModel() {
    inlineModelObserver?.disconnect();
    inlineModelObserver = null;
}

function watchInlineModel(widget) {
    stopWatchingInlineModel();
    inlineModelObserver = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        stopWatchingInlineModel();
        if (widget.isConnected && !modelStates.has(widget)) openModel(widget);
    }, { rootMargin: '100px 0px' });
    inlineModelObserver.observe(widget);
}

function openPlaceModelDialog(place, trigger, inlineWidget) {
    if (document.querySelector('.model-dialog[open]')) return;
    stopWatchingInlineModel();
    const dialog = document.createElement('dialog');
    dialog.className = 'model-dialog';
    dialog.setAttribute('aria-labelledby', 'model-dialog-title');
    dialog.innerHTML = `<div class="model-dialog-inner">
        <header><h2 id="model-dialog-title">${esc(place.model_label || place.name)}</h2>
            <season-switch></season-switch>
            <button type="button" class="icon-button dialog-close" autofocus aria-label="Закрыть 3D-просмотр">${icon('xmark')}</button></header>
        ${modelBlock(place, 520)}
    </div>`;
    document.getElementById('app').append(dialog);
    const widget = dialog.querySelector('.model-widget');
    dialog.querySelector('.dialog-close').onclick = () => dialog.close();
    dialog.addEventListener('click', event => {
        if (event.target !== dialog) return;
        const bounds = dialog.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
    });
    dialog.addEventListener('close', () => {
        releaseModel(widget);
        dialog.remove();
        if (location.hash === '#place/' + place.id + '/3d') history.replaceState(null, '', '#place/' + place.id);
        if (inlineWidget?.isConnected) watchInlineModel(inlineWidget);
        (trigger || document.querySelector('[data-model-jump]'))?.focus({ preventScroll: true });
    }, { once: true });
    dialog.showModal();
    openModel(widget);
}

function importModelViewer(file, attempt) {
    const url = new URL('vendor/' + file, document.baseURI);
    url.searchParams.set('v', '3.5.0');
    url.searchParams.set('attempt', String(attempt));
    return import(url.href);
}

async function initializeModelViewer() {
    const attempt = modelViewerAttempts++;
    let sharedRenderer = false;
    if (!customElements.get('model-viewer') && HTMLScriptElement.supports?.('importmap')) {
        try {
            await importModelViewer('model-viewer-module.min.js', attempt);
            sharedRenderer = Boolean(customElements.get('model-viewer'));
        } catch (error) {
            console.warn('Не загрузились модули для снежного шара. Подключаем базовый 3D-просмотр.', error);
        }
    }
    if (!customElements.get('model-viewer')) await importModelViewer('model-viewer.min.js', attempt);
    const viewerClass = customElements.get('model-viewer');
    if (!viewerClass) throw new Error('model-viewer did not register');
    viewerClass.modelCacheSize = 0;
    return sharedRenderer;
}

function loadModelViewer() {
    modelViewerLibrary ??= initializeModelViewer()
        .catch(error => { modelViewerLibrary = null; throw error; });
    return modelViewerLibrary;
}

function disposeModel(state) {
    clearTimeout(state.timer);
    state.controller.abort();
    state.snow?.stop();
    state.viewer?.remove();
    if (state.objectUrl) URL.revokeObjectURL(state.objectUrl);
}

function releaseModel(widget) {
    const state = modelStates.get(widget);
    if (state) {
        modelStates.delete(widget);
        disposeModel(state);
    }
    widget.classList.remove('is-loading', 'is-ready', 'is-error', 'is-season-change');
    widget.removeAttribute('aria-busy');
    if (widget.isConnected) updateModelPoster(widget);
    widget.querySelector('.model-toolbar').hidden = true;
    widget.querySelector('.model-status').hidden = true;
    const launch = widget.querySelector('.model-launch');
    launch.hidden = false; launch.disabled = false; launch.innerHTML = icon('cube') + ' Открыть 3D';
    if (activeModelWidget === widget) activeModelWidget = null;
}

function showModelError(widget, state, message, retry = true) {
    if (modelStates.get(widget) !== state || state.failed) return;
    state.failed = true;
    disposeModel(state);
    state.viewer = null;
    widget.classList.remove('is-loading', 'is-ready'); widget.classList.add('is-error');
    widget.removeAttribute('aria-busy');
    const status = widget.querySelector('.model-status');
    status.textContent = message; status.hidden = false;
    const launch = widget.querySelector('.model-launch');
    launch.disabled = !retry; launch.hidden = false;
    launch.textContent = retry ? 'Повторить загрузку' : '3D недоступно';
    widget.querySelector('.model-toolbar').hidden = true;
    updateModelPoster(widget);
}

function webGLAvailable() {
    try {
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('webgl2') || canvas.getContext('webgl');
        if (!context) return false;
        context.getExtension('WEBGL_lose_context')?.loseContext();
        return true;
    } catch { return false; }
}

function currentModelView(state) {
    const { viewer, frame } = state;
    if (!viewer || !frame?.radius || !frame.halfFovTangent) return state.view;
    const { theta, phi, radius } = viewer.getCameraOrbit();
    return {
        theta, phi,
        distanceRatio: radius / frame.radius,
        fovRatio: halfFovTangent(viewer.getFieldOfView()) / frame.halfFovTangent,
        yaw: viewer.turntableRotation,
        autoRotate: viewer.autoRotate
    };
}

function halfFovTangent(fovDegrees) {
    return Math.tan(fovDegrees * Math.PI / 360);
}

async function openModel(widget, seasonChange = false) {
    const source = modelSource(widget);
    const settings = source.winter ? MODEL_SETTINGS.winter : MODEL_SETTINGS.regular;
    const previous = modelStates.get(widget);
    if (previous?.src === source.src && widget.classList.contains('is-loading')) return;
    const view = previous && currentModelView(previous);
    if (activeModelWidget && activeModelWidget !== widget) releaseModel(activeModelWidget);
    releaseModel(widget);
    widget.classList.toggle('is-season-change', seasonChange);
    activeModelWidget = widget;
    const state = { src: source.src, settings, view, controller: new AbortController() };
    modelStates.set(widget, state);
    const launch = widget.querySelector('.model-launch');
    const status = widget.querySelector('.model-status');
    launch.disabled = true; launch.hidden = true;
    status.textContent = 'Загрузка модели…'; status.hidden = false;
    widget.classList.add('is-loading'); widget.setAttribute('aria-busy', 'true');
    state.timer = setTimeout(() => showModelError(widget, state, 'Загрузка занимает слишком много времени. Попробуйте ещё раз.'), 25000);

    if (!webGLAvailable()) {
        showModelError(widget, state, '3D-просмотр недоступен в этом браузере.', false);
        return;
    }
    try {
        // The GLBs are self-contained. Fetch them separately so leaving a view or
        // changing season cancels the download while retaining the HTTP cache.
        const download = fetch(state.src, { signal: state.controller.signal }).then(response => {
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            return response.blob();
        });
        const [sharedRenderer, model] = await Promise.all([loadModelViewer(), download]);
        if (!widget.isConnected || modelStates.get(widget) !== state || state.failed) return;
        const viewer = document.createElement('model-viewer');
        state.viewer = viewer;
        viewer.innerHTML = '<span slot="progress-bar"></span>';
        viewer.setAttribute('alt', `3D-модель: ${widget.dataset.modelLabel}${source.winter ? ' зимой' : ''}`);
        viewer.setAttribute('camera-controls', '');
        viewer.setAttribute('disable-pan', '');
        if (widget.classList.contains('model-widget-inline')) viewer.setAttribute('disable-zoom', '');
        viewer.setAttribute('camera-orbit', defaultModelOrbit(settings));
        viewer.setAttribute('min-camera-orbit', 'auto 10deg 30%');
        viewer.setAttribute('max-camera-orbit', `auto 85deg ${settings.maxDistance}%`);
        viewer.setAttribute('field-of-view', `${DEFAULT_MODEL_FOV}deg`);
        viewer.setAttribute('environment-image', new URL(GALLERY_ENVIRONMENT, document.baseURI).href);
        viewer.setAttribute('tone-mapping', 'neutral');
        viewer.setAttribute('exposure', String(settings.exposure));
        viewer.setAttribute('shadow-intensity', '1.07');
        viewer.setAttribute('shadow-softness', '.68');
        viewer.setAttribute('touch-action', 'pan-y');
        viewer.setAttribute('interaction-prompt', 'none');
        viewer.setAttribute('loading', 'eager');
        viewer.addEventListener('progress', event => {
            if (modelStates.get(widget) !== state || !widget.classList.contains('is-loading')) return;
            status.textContent = `Загрузка модели… ${Math.round((event.detail.totalProgress || 0) * 100)}%`;
        });
        viewer.addEventListener('load', () => {
            if (modelStates.get(widget) !== state || state.viewer !== viewer || state.failed) return;
            clearTimeout(state.timer);
            state.frame = {
                radius: viewer.getCameraOrbit().radius,
                halfFovTangent: halfFovTangent(viewer.getFieldOfView())
            };
            if (view) {
                const fov = Math.atan(halfFovTangent(DEFAULT_MODEL_FOV) * view.fovRatio) * 360 / Math.PI;
                viewer.cameraOrbit = `${view.theta}rad ${view.phi}rad ${settings.distance * view.distanceRatio}%`;
                viewer.fieldOfView = `${fov}deg`;
                viewer.resetTurntableRotation(view.yaw);
                viewer.autoRotate = view.autoRotate;
                viewer.jumpCameraToGoal();
            }
            widget.classList.remove('is-loading'); widget.classList.add('is-ready');
            widget.removeAttribute('aria-busy');
            status.textContent = 'Модель загружена. Можно вращать и приближать.'; status.hidden = true;
            launch.hidden = true;
            updateModelPoster(widget);
            widget.querySelector('.model-toolbar').hidden = false;
            widget.querySelector('[data-model-action="shake"]').hidden = !source.winter || !sharedRenderer;
            const rotate = widget.querySelector('[data-model-action="rotate"]');
            rotate.setAttribute('aria-pressed', String(viewer.autoRotate));
        }, { once: true });
        viewer.addEventListener('error', () => showModelError(widget, state, 'Не удалось открыть 3D-модель. Попробуйте ещё раз.'));
        state.objectUrl = URL.createObjectURL(model);
        viewer.src = state.objectUrl;
        widget.querySelector('.model-stage').append(viewer);
    } catch {
        showModelError(widget, state, 'Не удалось загрузить 3D-просмотр. Попробуйте ещё раз.');
    }
}

document.addEventListener('seasonchange', () => {
    for (const widget of document.querySelectorAll('.model-widget')) {
        if (widget === activeModelWidget && modelStates.get(widget)?.src !== modelSource(widget).src) {
            openModel(widget, true);
        } else {
            updateModelPoster(widget);
        }
    }
});

document.addEventListener('click', event => {
    const button = event.target.closest('[data-model-action]');
    if (!button) return;
    const widget = button.closest('.model-widget');
    if (!widget) return;
    if (button.dataset.modelAction === 'load') { openModel(widget); return; }
    const state = modelStates.get(widget);
    const viewer = state?.viewer;
    if (!viewer || !widget.classList.contains('is-ready')) return;
    if (button.dataset.modelAction === 'rotate') {
        viewer.autoRotate = !viewer.autoRotate;
        button.setAttribute('aria-pressed', String(viewer.autoRotate));
    } else if (button.dataset.modelAction === 'reset') {
        state.snow?.stop();
        viewer.autoRotate = false;
        viewer.cameraOrbit = defaultModelOrbit(state.settings);
        viewer.cameraTarget = 'auto auto auto';
        viewer.fieldOfView = `${DEFAULT_MODEL_FOV}deg`;
        viewer.resetTurntableRotation(0);
        viewer.jumpCameraToGoal();
        const rotate = widget.querySelector('[data-model-action="rotate"]');
        rotate.setAttribute('aria-pressed', 'false');
    } else if (button.dataset.modelAction === 'shake' && !button.hidden && modelSource(widget).winter) {
        const glyph = button.querySelector('.icon');
        glyph.getAnimations().find(animation => animation.id === 'shake-feedback')?.cancel();
        if (matchMedia('(prefers-reduced-motion: no-preference)').matches) {
            glyph.animate([
                { transform: 'none' },
                { transform: 'translateX(-1px) rotate(-35deg) scale(1.13)', offset: .19 },
                { transform: 'translateX(1px) rotate(23deg)', offset: .44 },
                { transform: 'rotate(-11deg)', offset: .7 },
                { transform: 'none' }
            ], { id: 'shake-feedback', duration: 410, easing: 'ease-out' });
        }
        import('./model-snow.js').then(({ createModelSnow }) => {
            if (state.controller.signal.aborted || !widget.isConnected || modelStates.get(widget) !== state) return;
            state.snow ??= createModelSnow(viewer, widget);
            state.snow.shake();
        }).catch(console.error);
    }
});

document.addEventListener('error', event => {
    if (event.target.matches?.('.model-poster')) event.target.hidden = true;
}, true);

// Release the viewer when navigation removes its section.
new MutationObserver(() => {
    if (activeModelWidget && !activeModelWidget.isConnected) releaseModel(activeModelWidget);
}).observe(document.getElementById('app'), { childList: true, subtree: true });
