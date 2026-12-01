const places = {
    'marinkina-tower': {
        title: 'Маринкина башня',
        regular: '/media/models/marinkina-tower.glb?v=22bad2f188fa',
        note: 'Снег лежит на кровле стены, а у дорожки к башне горят два фонаря.'
    },
    'organic-culture': {
        title: 'Музей органической культуры',
        note: 'Над крыльцом голубого дома — еловая гирлянда. В нескольких окнах горит тёплый свет.'
    },
    'staro-golutvin': {
        title: 'Старо-Голутвин монастырь',
        regular: '/media/models/staro-golutvin.glb?v=88079c8a380a',
        note: 'Снег укрывает кровли и двор. У ворот стоят два маленьких фонаря, над белыми стенами видны золотые купола.'
    },
    'artkommunalka': {
        title: 'Музей-резиденция «Арткоммуналка»',
        pickerLabel: 'Арткоммуналка',
        note: 'Снег лежит на навесе и на ветвях дерева рядом с домом. За вывеской светятся окна.'
    },
    'rulki-vverh': {
        title: 'Бистро «Рульки вверх»',
        note: 'У входа стоит маленькая нарядная ёлка. За широкими окнами горит тёплый свет.'
    },
    'kolomna-hotel': {
        title: 'Гостиница «Коломна»',
        note: 'Снег лежит на террасах, а в высотной части светятся отдельные окна. У входа стоит ёлка с огоньками.'
    },
    'pastila-factory': {
        title: 'Музейная фабрика пастилы',
        note: 'Кровли по обе стороны от ворот занесло снегом. У калитки зимние деревца в кадках.'
    },
    'dom-samovara': {
        title: 'Музей «Дом самовара»',
        note: 'Снег укрывает крышу и козырёк, а возле фасада стоит ель в кадке.'
    },
    'dushistye-radosti': {
        title: 'Музей мыла «Душистыя радости»',
        pickerLabel: 'Душистыя радости',
        note: 'У освещённых витрин стоит деревянная тележка с мягким сугробом внутри.'
    },
    'kalachnaya': {
        title: 'Музей «Калачная»',
        note: 'У дверей светятся огоньки на маленькой ели, а в витринах горит тёплый свет.'
    },
    'kolomenskaya-pastila': {
        title: 'Музей «Коломенская пастила»',
        note: 'Над полосатым навесом лежит снег, а у забора стоит дерево с белыми ветвями.'
    },
    'kolomensky-patefon': {
        title: 'Музей «Коломенский патефон»',
        note: 'Козырёк над дверью припорошен. Рядом с уличными патефонами стоит ель в кадке.'
    },
    'kuznechnaya-sloboda': {
        title: 'Музей «Кузнечная слобода»',
        note: 'Рядом с зелёным фасадом выросла заснеженная ель. Снег лёг на кровли дома и пристройки.'
    },
    'toy-museum': {
        title: 'Музей любимой игрушки',
        note: 'Снег лёг на верхушки ворот. В арочных окнах горит свет, а за оградой стоит ель.'
    },
    'lazhechnikov-estate': {
        title: 'Усадьба купцов Лажечниковых',
        note: 'Возле усадебных ворот стоит дерево с белыми ветвями. В доме горит свет.'
    },
    'flood-scale': {
        title: 'Шкала уровней паводковых вод',
        pickerLabel: 'Шкала паводковых вод',
        note: 'Снег лёг на каменные уступы. Деления шкалы остаются видны.'
    }
};

const roles = new Map([
    ['03 · warm limestone', 'stone'], ['08 · sage ground', 'sage'],
    ['01 · warm terracotta', 'clay'], ['05 · recessed openings', 'recess'],
    ['02 · terracotta highlights', 'brick'], ['06 · soft timber', 'wood'],
    ['04 · dusty blue roof', 'roof'], ['09 · soft green foliage', 'leaves'],
    ['10 · light foliage', 'light_leaf'], ['Dusty blue painted timber', 'blue'],
    ['Soft antique gold', 'gold'], ['Quiet limestone pavement', 'pavement']
]);

const gallery = {
    stone: ['#e5e3df', .76], sage: ['#c5cbc9', .83], clay: ['#ac8180', .76],
    brick: ['#c3988d', .78], roof: ['#899db5', .39, .12], blue: ['#9bb2c8', .66],
    wood: ['#977a6e', .70], glass: ['#5f7587', .26, .08], recess: ['#5b5f70', .91],
    leaves: ['#92a888', .81], light_leaf: ['#a9bb9e', .83], gold: ['#d3b98a', .39, .42]
};
const winter = {
    ...gallery,
    sage: ['#dce7eb', .92], pavement: ['#e1e4e6', .90],
    leaves: ['#788b83', .88], light_leaf: ['#91a39a', .86]
};
const orbit = '30deg 65deg 99%';
const stage = document.getElementById('winter-stage');
const status = document.getElementById('winter-status');
const selectors = document.getElementById('winter-models');
const seasons = document.querySelector('.winter-seasons');
const controls = stage.querySelector('.winter-controls');
let place = 'marinkina-tower';
let snow = true;
let viewer;

function mark(group, value) {
    for (const button of group.querySelectorAll('button')) {
        button.setAttribute('aria-pressed', String(button.value === value));
    }
}

function render() {
    const location = places[place];
    document.getElementById('winter-title').textContent = location.title;
    document.getElementById('winter-note').textContent = snow ? location.note : 'Цвета и материалы «Музейной витрины».';
    selectors.value = place;
    mark(seasons, snow ? 'winter' : 'gallery');
    stage.setAttribute('aria-busy','true');
    status.hidden = false;
    status.textContent = 'Загружаем миниатюру…';
    viewer?.remove();

    const model = document.createElement('model-viewer');
    viewer = model;
    model.alt = location.title + (snow ? ' зимой' : '');
    model.cameraControls = true;
    model.disablePan = true;
    model.cameraOrbit = orbit;
    model.minCameraOrbit = 'auto 10deg 30%';
    model.maxCameraOrbit = 'auto 85deg 240%';
    model.fieldOfView = '30deg';
    model.interactionPrompt = 'none';
    model.touchAction = 'pan-y';
    model.toneMapping = 'neutral';
    model.environmentImage = '/media/model-light/gallery.hdr';
    model.exposure = snow ? .91 : .98;
    model.shadowIntensity = 1.07;
    model.shadowSoftness = .68;
    model.innerHTML = '<span slot="progress-bar"></span>';
    model.addEventListener('load', () => {
        if (viewer !== model) return;
        const finishes = snow ? winter : gallery;
        for (const material of model.model.materials) {
            const key = roles.get(material.name) || material.name;
            if (!Object.hasOwn(finishes, key)) continue;
            const [color, roughness, metallic = 0] = finishes[key];
            const surface = material.pbrMetallicRoughness;
            surface.setBaseColorFactor(color);
            surface.setRoughnessFactor(roughness);
            surface.setMetallicFactor(metallic);
        }
        stage.setAttribute('aria-busy','false');
        status.hidden = true;
    }, { once: true });
    model.addEventListener('error', () => {
        if (viewer === model) status.textContent = 'Миниатюра не загрузилась. Выберите её ещё раз.';
    });
    model.src = snow ? `./assets/${place}-winter.glb` : (location.regular ?? `/media/models/${place}.glb`);
    stage.append(model);
}

try {
    await import('/vendor/model-viewer.min.js');
    customElements.get('model-viewer').modelCacheSize = 2;
    selectors.replaceChildren(...Object.entries(places).map(([value, location]) => {
        const option = new Option(location.title, value);
        option.label = location.pickerLabel ?? location.title;
        return option;
    }));
    selectors.disabled = false;
    selectors.onchange = () => {
        place = selectors.value;
        render();
    };
    seasons.onclick = event => {
        const button = event.target.closest('button');
        if (!button || ((button.value === 'winter') === snow && viewer?.loaded)) return;
        snow = button.value === 'winter';
        render();
    };
    controls.onclick = event => {
        const action = event.target.closest('button')?.dataset.view;
        if (!viewer?.loaded || !action) return;
        if (action === 'reset') {
            viewer.cameraOrbit = orbit;
            viewer.fieldOfView = '30deg';
            viewer.jumpCameraToGoal();
        } else {
            viewer.zoom(action === 'in' ? 1 : -1);
        }
    };
    render();
} catch {
    status.textContent = 'Не удалось запустить 3D-просмотр. Обновите страницу.';
}
