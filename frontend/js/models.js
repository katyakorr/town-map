let modelViewerLibrary = null;
let modelViewerAttempts = 0;
let activeModelWidget = null;
let inlineModelObserver = null;
let studioEnvironmentRequest = null;
const modelStates = new WeakMap();
const DEFAULT_MODEL_ORBIT = '30deg 65deg 105%';
const STUDIO_ENVIRONMENT = 'media/model-light/studio-v1.hdr';

const modelMaterialFinishes = {
    stone: ['#e1cba5', .85],
    sage: ['#a0a26e', .92],
    clay: ['#b65e44', .82],
    brick: ['#d58761', .81],
    wood: ['#86583d', .68],
    roof: ['#537285', .49, .08],
    glass: ['#2d4348', .28, .12],
    leaves: ['#62834e', .88],
    light_leaf: ['#8c9d5a', .86],
    '03 · warm limestone': ['#dec6a1', .85],
    '08 · sage ground': ['#a0a26e', .92],
    '01 · warm terracotta': ['#a94e37', .84],
    '05 · recessed openings': ['#303338', .94],
    '02 · terracotta highlights': ['#c77954', .82],
    '06 · soft timber': ['#86583d', .68],
    '04 · dusty blue roof': ['#4d6e82', .55, .05],
    '09 · soft green foliage': ['#62834e', .88],
    '10 · light foliage': ['#8c9d5a', .86],
    'Quiet limestone pavement': ['#bbae92', .89],
    'Warm retaining wall sandstone': ['#ab8b60', .87],
    'Hotel warm pale plaster': ['#ddd1b8', .83],
    'Warm pale estate plaster': ['#e3cfaa', .84],
    'Warm bistro plaster': ['#dcc5a5', .84],
    'Dusty blue painted timber': ['#6b8790', .63],
    'Soft antique gold': ['#cfa54d', .39, .55]
};

// Keep the shared material vocabulary while giving the more similar facades
// and roofs slightly different finishes.
const modelFinishAccents = {
    'kolomenskaya-pastila': { clay: ['#b9634b', .82] },
    'pastila-factory': { brick: ['#bd7350', .85] },
    'kalachnaya': { roof: ['#4c6c73', .52, .08] },
    'kuznechnaya-sloboda': { roof: ['#425b63', .57, .08], wood: ['#784f39', .70] },
    'dom-samovara': { roof: ['#4b6c66', .54, .08] },
    'artkommunalka': { brick: ['#c1805d', .83] },
    'kolomensky-patefon': { roof: ['#486376', .49, .08] },
    'toy-museum': { brick: ['#d58e63', .80] }
};

function finishModelMaterials(viewer) {
    const file = new URL(viewer.src, document.baseURI).pathname.split('/').pop();
    const accents = modelFinishAccents[file.slice(0, -4)];
    for (const material of viewer.model.materials) {
        if (!Object.hasOwn(modelMaterialFinishes, material.name)) continue;
        const finish = accents?.[material.name] ?? modelMaterialFinishes[material.name];
        const [color, roughness, metallic = 0] = finish;
        const surface = material.pbrMetallicRoughness;
        surface.setBaseColorFactor(color);
        surface.setRoughnessFactor(roughness);
        surface.setMetallicFactor(metallic);
    }
}

function loadStudioEnvironment() {
    if (!studioEnvironmentRequest) {
        studioEnvironmentRequest = fetch(STUDIO_ENVIRONMENT, { signal: AbortSignal.timeout(3500) })
            .then(response => {
                if (!response.ok) return null;
                return response.blob();
            })
            // model-viewer uses the URL suffix to select its Radiance loader.
            .then(blob => blob?.size ? URL.createObjectURL(blob) + '#.hdr' : null)
            .catch(() => null);
    }
    return studioEnvironmentRequest;
}

function modelBlock(place, height, inline = false) {
    if (!place?.model_3d) return '';
    const label = place.model_label || place.name;
    return `<div class="model-widget ${inline ? 'model-widget-inline' : ''}"
        data-model-src="${esc(place.model_3d)}" data-model-label="${esc(label)}"
        style="--model-height:${height}px">
        <div class="model-stage">
            <span class="model-placeholder" aria-hidden="true">3D</span>
            ${place.model_poster ? `<img class="model-poster" src="${esc(place.model_poster)}" alt="${esc(label)} — превью модели" width="640" height="640" loading="lazy">` : ''}
            <p class="model-status" role="status" aria-live="polite" hidden></p>
        </div>
        <div class="model-footer">
            <button class="model-launch" type="button" data-model-action="load">${icon('cube')} Открыть 3D</button>
            <div class="model-toolbar" hidden>
                <button type="button" data-model-action="rotate" aria-pressed="false">Автовращение</button>
                <button type="button" data-model-action="reset" aria-label="Сбросить вид">${icon('refresh')} ${inline ? 'Сбросить' : 'Сбросить вид'}</button>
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

async function loadModelViewer() {
    if (customElements.get('model-viewer')) return;
    if (!modelViewerLibrary) {
        const libraryUrl = new URL('vendor/model-viewer.min.js', document.baseURI);
        libraryUrl.searchParams.set('v', '3.5.0');
        libraryUrl.searchParams.set('attempt', String(modelViewerAttempts++));
        modelViewerLibrary = import(libraryUrl.href)
            .then(() => customElements.whenDefined('model-viewer'))
            .then(() => { customElements.get('model-viewer').modelCacheSize = 1; })
            .catch(error => { modelViewerLibrary = null; throw error; });
    }
    return modelViewerLibrary;
}

function releaseModel(widget) {
    const state = modelStates.get(widget);
    if (state) { clearTimeout(state.timer); state.viewer?.remove(); modelStates.delete(widget); }
    widget.classList.remove('is-loading', 'is-ready', 'is-error');
    widget.removeAttribute('aria-busy');
    const poster = widget.querySelector('.model-poster');
    if (poster) poster.hidden = false;
    widget.querySelector('.model-toolbar').hidden = true;
    widget.querySelector('.model-status').hidden = true;
    const launch = widget.querySelector('.model-launch');
    launch.hidden = false; launch.disabled = false; launch.innerHTML = icon('cube') + ' Открыть 3D';
    if (activeModelWidget === widget) activeModelWidget = null;
}

function showModelError(widget, state, message, retry = true) {
    if (modelStates.get(widget) !== state) return;
    clearTimeout(state.timer); state.failed = true; state.viewer?.remove(); state.viewer = null;
    widget.classList.remove('is-loading', 'is-ready'); widget.classList.add('is-error');
    widget.removeAttribute('aria-busy');
    const status = widget.querySelector('.model-status');
    status.textContent = message; status.hidden = false;
    const launch = widget.querySelector('.model-launch');
    launch.disabled = !retry; launch.hidden = false;
    launch.textContent = retry ? 'Повторить загрузку' : '3D недоступно';
    widget.querySelector('.model-toolbar').hidden = true;
    const poster = widget.querySelector('.model-poster');
    if (poster) poster.hidden = false;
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

async function openModel(widget) {
    if (widget.classList.contains('is-loading')) return;
    if (activeModelWidget && activeModelWidget !== widget) releaseModel(activeModelWidget);
    releaseModel(widget);
    activeModelWidget = widget;
    const state = { viewer: null, timer: null, failed: false };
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
        const [, studio] = await Promise.all([loadModelViewer(), loadStudioEnvironment()]);
        if (!widget.isConnected || modelStates.get(widget) !== state || state.failed) return;
        const viewer = document.createElement('model-viewer');
        state.viewer = viewer;
        viewer.innerHTML = '<span slot="progress-bar"></span>';
        viewer.setAttribute('alt', `3D-модель: ${widget.dataset.modelLabel}`);
        viewer.setAttribute('camera-controls', '');
        viewer.setAttribute('disable-pan', '');
        if (widget.classList.contains('model-widget-inline')) viewer.setAttribute('disable-zoom', '');
        viewer.setAttribute('camera-orbit', DEFAULT_MODEL_ORBIT);
        viewer.setAttribute('min-camera-orbit', 'auto 10deg 30%');
        viewer.setAttribute('max-camera-orbit', 'auto 85deg 250%');
        viewer.setAttribute('field-of-view', '30deg');
        viewer.setAttribute('environment-image', studio || 'neutral');
        viewer.setAttribute('tone-mapping', 'neutral');
        viewer.setAttribute('exposure', studio ? '1.04' : '.92');
        viewer.setAttribute('shadow-intensity', '1.1');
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
            finishModelMaterials(viewer);
            widget.classList.remove('is-loading'); widget.classList.add('is-ready');
            widget.removeAttribute('aria-busy');
            status.textContent = 'Модель загружена. Можно вращать и приближать.'; status.hidden = true;
            launch.hidden = true;
            const poster = widget.querySelector('.model-poster');
            if (poster) poster.hidden = true;
            widget.querySelector('.model-toolbar').hidden = false;
            const rotate = widget.querySelector('[data-model-action="rotate"]');
            rotate.setAttribute('aria-pressed', 'false');
        }, { once: true });
        viewer.addEventListener('error', () => showModelError(widget, state, 'Не удалось открыть 3D-модель. Попробуйте ещё раз.'));
        viewer.src = widget.dataset.modelSrc;
        widget.querySelector('.model-stage').append(viewer);
    } catch {
        showModelError(widget, state, 'Не удалось загрузить 3D-просмотр. Попробуйте ещё раз.');
    }
}

document.addEventListener('click', event => {
    const button = event.target.closest('[data-model-action]');
    if (!button) return;
    const widget = button.closest('.model-widget');
    if (!widget) return;
    if (button.dataset.modelAction === 'load') { openModel(widget); return; }
    const viewer = modelStates.get(widget)?.viewer;
    if (!viewer || !widget.classList.contains('is-ready')) return;
    if (button.dataset.modelAction === 'rotate') {
        viewer.autoRotate = !viewer.autoRotate;
        button.setAttribute('aria-pressed', String(viewer.autoRotate));
    } else if (button.dataset.modelAction === 'reset') {
        viewer.autoRotate = false;
        viewer.cameraOrbit = DEFAULT_MODEL_ORBIT;
        viewer.cameraTarget = 'auto auto auto';
        viewer.fieldOfView = '30deg';
        viewer.resetTurntableRotation(0);
        viewer.jumpCameraToGoal();
        const rotate = widget.querySelector('[data-model-action="rotate"]');
        rotate.setAttribute('aria-pressed', 'false');
    }
});

document.addEventListener('error', event => {
    if (event.target.matches?.('.model-poster')) event.target.hidden = true;
}, true);

// Release the viewer when navigation removes its section.
new MutationObserver(() => {
    if (activeModelWidget && !activeModelWidget.isConnected) releaseModel(activeModelWidget);
}).observe(document.getElementById('app'), { childList: true, subtree: true });
