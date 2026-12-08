function icon(name, className = '') {
    return `<svg class="icon ${className}" aria-hidden="true" focusable="false"><use href="media/icons/site.svg#${name}"></use></svg>`;
}

const placeIntroductions = new Map([
    ['Музей «Коломенская пастила»', 'В купеческой гостиной подают несколько сортов пастилы к чаю. За самоваром рассказывают о садах Посада, прежних хозяевах дома и их соседях.'],
    ['Музейная фабрика «Коломенская пастила»', 'На фабрике купцов Чуприковых пастилу делают каждый день. На экскурсии показывают мастерские, подвалы с яблоками и весь путь от пюре до готовой пастилы. В конце подают чай в Малиновой гостиной.'],
    ['Коломенский кремль', 'От крепости сохранились башни и участки стен. Внутри — Соборная площадь, храмы и музеи. Со смотровой площадки «Блюдечко» видно слияние рек.'],
    ['Музей «Калачная»', 'На экскурсии показывают, как пекли калачи в XIV веке, и объясняют выражения «дойти до ручки» и «калачом не заманишь». В конце подают чай с горячей выпечкой.'],
    ['Музей «Кузнечная слобода»', 'В частной коллекции около семи тысяч предметов, в том числе кованая утварь, украшения, оружие и доспехи. Можно осмотреть рабочее место кузнеца и записаться на мастер-класс по ковке подковы.'],
    ['Старо-Голутвин монастырь', 'Мужской монастырь XIV века находится примерно в шести километрах от Старого города. По преданию, его основал Сергий Радонежский по велению Дмитрия Донского. С территории видно слияние Москвы-реки и Оки.'],
    ['Музей любимой игрушки', 'В нескольких залах собраны игрушки разных эпох: куклы и солдатики XVIII–XIX веков, железные дороги, машинки и мягкие игрушки.'],
    ['Шкала уровней паводковых вод', 'На берегу Москвы-реки отмечены уровни половодья 1970, 1994, 2010 и 2018 годов. Рядом стоит скульптура водовоза. До появления водопровода в начале XX века воду развозили в бочках.'],
    ['Музей «Дом самовара»', 'В частном музее показывают самовары разных эпох и рассказывают о купеческом чаепитии. После экскурсии можно выпить чаю.'],
    ['Музей-резиденция «Арткоммуналка»', 'В экспозиции воссоздана советская коммунальная квартира. Экскурсия проходит по комнатам и общей кухне, где рассказывают о быте жильцов.'],
    ['Музей органической культуры', 'Музей в усадьбе Львова показывает искусство, связанное с природой и повседневной жизнью.'],
    ['Музей «Коломенский патефон»', 'В коллекции есть механические музыкальные инструменты, патефоны и пластинки. Экспозиция рассказывает о коломенском заводе и его работниках.'],
    ['Усадьба купцов Лажечниковых', 'Экспозиция посвящена купеческому быту и писателю Ивану Лажечникову, который родился в Коломне.'],
    ['Музей мыла «Душистыя радости»', 'Театрализованная экскурсия о мыловарении и парфюмерии. В музее можно купить мыло ручной работы.'],
    ['Бистро «Рульки вверх»', 'Бистро в историческом центре. В меню пельмени и блюда для быстрого обеда.'],
    ['Кофейня при музее «Калачная»', 'Кофейня рядом с музеем. В соседней лавке продают калачи с начинками, кулебяку и другую выпечку.'],
    ['Кофейня в Посаде', 'Небольшая кофейня в историческом центре, где можно сделать паузу между музеями.'],
    ['Гостиница «Коломна»', 'В путеводителе можно построить пеший путь от гостиницы до первой остановки выбранного маршрута.']
]);

const routeIntroductions = new Map([
    ['Кремль и Посад', 'От кремля через Калачную к музею пастилы.'],
    ['Музейный день', 'Музей и фабрика пастилы, Дом самовара и Калачная.'],
    ['Вкус Коломны', 'Калачная, кофейня при музее и бистро на Красногвардейской улице.'],
    ['Литературная Коломна', 'Усадьба Лажечниковых, Арткоммуналка и музей патефона.'],
    ['Тайны и ремёсла', 'Кузнечное дело, мыловарение и коллекция самоваров.']
]);

function placeDescription(place) {
    return placeIntroductions.has(place?.name) ? esc(placeIntroductions.get(place.name)) : (place?.description || '');
}

function routeDescription(route) {
    return routeIntroductions.has(route?.name)
        ? esc(routeIntroductions.get(route.name))
        : editorialFragment(route?.description).innerHTML;
}

const winterShortWalkId = 6;
const posadRiverWalkId = 7;
const winterVisitNotes = new Map([
    [4, 'Рассмотрите вывеску Калачной и Пятницкие ворота с улицы. На экскурсию понадобится отдельное время.'],
    [16, 'Согрейтесь в кофейне. Вход слева от музея, через Музей-Навигатор. Перед прогулкой проверьте часы работы.'],
    [15, 'Завершите прогулку на Красногвардейской улице. Если захотите пообедать в бистро, заложите дополнительное время.']
]);

const posadRiverVisitNotes = new Map([
    [9, 'Начните у Дома самовара на Посадской улице. Отсюда до усадьбы Сурановых всего несколько шагов.'],
    [1, 'Остановитесь у усадьбы Сурановых, где находится музей пастилы. Дальше идите по Арбатской улице к Москворецкой.'],
    [7, 'Музей находится на углу Арбатской и Москворецкой улиц. Отсюда продолжайте прогулку к реке.'],
    [8, 'На лестнице у Водовозного переулка сравните отметки паводков разных лет. Рядом стоит памятник водовозу.']
]);

function routeVisitNote(route, point) {
    const id = Number(route.id);
    const notes = id === winterShortWalkId ? winterVisitNotes : id === posadRiverWalkId ? posadRiverVisitNotes : null;
    return notes?.get(Number(point.place_id)) ?? '';
}

const placeVisitNotes = new Map([
    [1, { details: [['Запись', 'На экскурсию нужно записаться заранее. Выберите программу и сеанс на сайте музея.']],
        link: 'Программы и билеты', url: 'https://kolomnapastila.ru/', checkedOn: '2026-12-06' }],
    [2, { details: [['Билеты', 'Продаются онлайн и в кассе.'], ['Доступность', 'Для индивидуальной программы «Коломенское чаепитие» свяжитесь с фабрикой заранее.']],
        link: 'Билеты и условия посещения', url: 'https://musey.kolomna-pastila.com/', checkedOn: '2026-12-06' }],
    [3, { details: [['Экскурсия', 'На экскурсию по территории кремля можно записаться в туристско-информационном центре Коломны.']],
        link: 'Контакты туристического центра', url: 'https://kolomnavisit.ru/ru/about/tic/', checkedOn: '2026-12-06' }],
    [4, { details: [['Билеты', 'На экскурсию или мастер-класс выберите сеанс и оформите билет заранее.']],
        link: 'Программы и билеты', url: 'https://kolomnakalach.ru/museum/', checkedOn: '2026-12-06' }],
    [5, { details: [['Посещение', 'Уточните время посещения по телефону музея перед поездкой.']],
        link: 'Контакты музея', url: 'https://kolomnavisit.ru/ru/guide-block/museums_objects_displays/kuznechnaya-sloboda/', checkedOn: '2026-12-06' }],
    [6, { details: [['Посещение', 'Это действующий монастырь. Время посещения можно уточнить по контактам на сайте монастыря.']],
        link: 'Контакты монастыря', url: 'https://mepar.cerkov.ru/monastyri/', checkedOn: '2026-12-06' }],
    [7, { details: [['Контакты', 'Уточните часы работы и возможность экскурсии по телефону музея. Контакт указан на туристическом портале Коломны.']],
        link: 'Контакты музея', url: 'https://www.kolomnavisit.ru/ru/guide-block/museums_objects_displays/museum-favorite-toys/', checkedOn: '2026-12-06' }],
    [8, { details: [['Ориентир', 'Ищите шкалу на лестнице у гостиницы «40-й Меридиан Арбат», в конце Водовозного переулка.']],
        link: 'Как найти шкалу', url: 'https://kolomnagrad.ru/presscentr/news/38356-mnogochislennye-turisty-edut-v-kolomnu-chtoby-uvidet-vesennij-razliv.html', checkedOn: '2026-12-06' }],
    [9, { details: [['Запись', 'Экскурсию можно забронировать на сайте музея. Там же указаны часы работы.']],
        link: 'Часы работы и запись', url: 'https://www.domsamovara.com/', checkedOn: '2026-12-06' }],
    [10, { details: [['Посещение', 'В музей можно прийти на самостоятельный осмотр или с экскурсоводом. На оба формата нужна предварительная запись.']],
        link: 'Варианты посещения и билеты', url: 'https://artkommunalka.com/excursions/', checkedOn: '2026-12-06' }],
    [11, { details: [['График', 'В музее есть дневной перерыв. На сайте можно сверить часы работы, выбрать выставку и купить билет онлайн.']],
        link: 'Часы работы и билеты', url: 'https://museumart.ru/', checkedOn: '2026-12-06' }],
    [12, { details: [['Посещение', 'Музей можно осмотреть самостоятельно или с экскурсоводом. Время экскурсии уточните по телефону музея.']],
        link: 'Контакты музея', url: 'https://kolomnapatefon.ru/', checkedOn: '2026-12-06' }],
    [13, { details: [['Зимний график', 'В зимнем режиме усадьба открыта со среды по воскресенье, касса закрывается в 16:30. В последнюю пятницу месяца — санитарный день.']],
        link: 'Зимний график музея', url: 'https://www.kolomnamuzej.ru/index.php/posetitelyam/novosti/izmenenie-grafika-raboty-muzeya-zapovednika-kolomenskij-kreml', checkedOn: '2026-12-06' }],
    [14, { details: [['Билеты', 'Для посещения можно выбрать тематическую или театрализованную экскурсию. Билеты доступны на сайте музея.']],
        address: 'ул. Зайцева, 18, Коломна', link: 'Экскурсии и билеты', url: 'https://d-radosti.ru/', checkedOn: '2026-12-06' }],
    [15, { details: [['График', 'Часы работы различаются по дням недели. График, меню и телефон указаны на сайте бистро.']],
        link: 'Часы работы и меню', url: 'https://gorodskayapivovarnya.ru/', checkedOn: '2026-12-06' }],
    [16, { details: [['Вход', 'Вход в кофейню слева от музея «Калачная», через Музей-Навигатор.']],
        link: 'Кофейня на портале Коломны', url: 'https://www.kolomnavisit.ru/ru/wheretoeat/cofffffi/', checkedOn: '2026-12-06' }],
    [18, { details: [['Бронирование', 'Подобрать номер и забронировать проживание можно на сайте гостиницы.']],
        link: 'Бронирование номеров', url: 'https://kolomna-hotel.ru/', checkedOn: '2026-12-06' }]
]);

function placeAddress(place) {
    return placeVisitNotes.get(Number(place?.id))?.address ?? place?.address;
}

const placeStoryHeadings = new Map([
    [1, [['Экспозиция и интерьеры', 'Интерьеры по Лажечникову'], ['Что заметить по пути:', 'Во дворе усадьбы']]],
    [2, [['Главными в этом деле', 'Фабрика Чуприковых'], ['Пётр Карпович не пережил', 'Судьба фабрики']]],
    [3, [['С Маринкиной связана', 'Легенда о Марине Мнишек'], ['Внутри кремля стоит', 'Соборная площадь']]],
    [4, [['Технология тоже непростая', 'Как готовят тесто']]],
    [6, [['От того первого храма', 'Что сохранилось']]],
    [10, [['С этим домом связана', 'Венедикт Ерофеев в Коломне'], ['Внутри воссоздана', 'Квартира 1960-х']]],
    [12, [['Музей открылся', 'Как появилась коллекция'], ['Главное отличие', 'Как звучат экспонаты']]],
    [13, [['Самый известный эпизод', 'Лажечников и 1812 год'], ['Музей в усадьбе', 'Как открыли музей']]]
]);

const editorialTags = new Set([
    'a', 'b', 'blockquote', 'br', 'div', 'em', 'h2', 'h3', 'h4', 'i',
    'li', 'ol', 'p', 'section', 'span', 'strong', 'ul'
]);
const editorialLinkProtocols = new Set(['http:', 'https:', 'mailto:', 'tel:']);

function editorialLink(href) {
    if (!href?.trim()) return null;
    try {
        const url = new URL(href, document.baseURI);
        if (editorialLinkProtocols.has(url.protocol) && !url.username && !url.password) return url.href;
    } catch { /* Некорректная ссылка остаётся текстом. */ }
    return null;
}

function copyEditorialNodes(source, target) {
    for (const node of source.childNodes) {
        if (node.nodeType === Node.TEXT_NODE) {
            target.append(document.createTextNode(node.textContent));
            continue;
        }
        if (node.namespaceURI !== 'http://www.w3.org/1999/xhtml' || !editorialTags.has(node.localName)) continue;
        const href = node.localName === 'a' ? editorialLink(node.getAttribute('href')) : null;
        if (node.localName === 'a' && !href) {
            copyEditorialNodes(node, target);
            continue;
        }
        const element = document.createElement(node.localName);
        if (href) element.setAttribute('href', href);
        copyEditorialNodes(node, element);
        target.append(element);
    }
}

function editorialFragment(html) {
    // Разбираем исходник вне страницы, затем заново создаём только разрешённую разметку.
    const result = document.createElement('template');
    if (typeof html !== 'string' || !html) return result;
    const source = document.createElement('template');
    source.innerHTML = html;
    copyEditorialNodes(source.content, result.content);
    return result;
}

function placeStory(place) {
    const intro = editorialFragment(placeDescription(place));
    const first = [...intro.content.childNodes].find(node => node.textContent.trim());
    const lead = document.createElement('template');
    if (first?.nodeName === 'P') lead.content.append(first);
    else if (first?.nodeType === Node.TEXT_NODE) {
        const paragraph = document.createElement('p');
        const firstBlock = [...intro.content.children].find(node => node.matches('p, div, section, h2, h3, ul, ol, blockquote, figure'));
        while (intro.content.firstChild && intro.content.firstChild !== firstBlock) paragraph.append(intro.content.firstChild);
        lead.content.append(paragraph);
    }

    const overview = intro;
    const history = document.createElement('template');
    const food = /^(бистро|кофейня)$/i.test(place.type_name || place.place_type || '');
    const headings = placeStoryHeadings.get(Number(place.id)) ?? [];
    let section = overview;
    for (const node of [...editorialFragment(place.facts).content.childNodes]) {
        if (node.nodeName === 'H3') {
            const heading = node.textContent.trim();
            if (heading === 'Как и когда лучше приезжать' || heading === 'Посещение') {
                section = null;
                continue;
            }
            if (heading === 'Знакомство с местом' || heading === 'История и особенности' || heading === 'История') {
                section = heading === 'Знакомство с местом' || food ? overview : history;
                continue;
            }
            section ??= overview;
        }
        if (!section) continue;

        if (node.nodeName === 'P') {
            const text = node.textContent.trim();
            const subheading = section === history ? headings.find(([start]) => text.startsWith(start))?.[1] : '';
            if (subheading) {
                const title = document.createElement('h3');
                title.textContent = subheading;
                section.content.append(title);
            }
            if (node.children.length === 0 && text.startsWith('Что заказать:')) {
                const title = document.createElement('h3');
                title.textContent = 'Что заказать';
                section.content.append(title);
                node.textContent = text.slice('Что заказать:'.length).trim().replace(/ *\(от 550 ₽\)/, '');
                node.textContent = node.textContent.charAt(0).toLocaleUpperCase('ru') + node.textContent.slice(1);
            }
            if (Number(place.id) === 15 && node.children.length === 0) {
                if (text.startsWith('Бистро без претензий:')) {
                    node.textContent = 'Бистро подходит для короткой остановки на обед во время прогулки.';
                } else if (text.startsWith('«Рульки вверх» — сеть')) {
                    node.textContent = 'Коломенское заведение входит в сеть «Рульки вверх».';
                }
            }
        }
        section.content.append(node);
    }

    const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('ru', { granularity: 'sentence' }) : null;
    if (segmenter) for (const part of [overview, history]) {
        for (const paragraph of part.content.querySelectorAll('p')) {
            if (paragraph.children.length || paragraph.textContent.trim().length < 340) continue;
            const sentences = Array.from(segmenter.segment(paragraph.textContent));
            const middle = paragraph.textContent.length / 2;
            const boundary = sentences.slice(1).map(item => item.index)
                .filter(index => index >= 120 && paragraph.textContent.length - index >= 100)
                .sort((a, b) => Math.abs(a - middle) - Math.abs(b - middle))[0];
            if (!boundary) continue;
            const continuation = document.createElement('p');
            continuation.textContent = paragraph.textContent.slice(boundary).trim();
            paragraph.textContent = paragraph.textContent.slice(0, boundary).trim();
            paragraph.after(continuation);
        }
    }

    if (!place.image_2_url && !history.content.textContent.trim() && overview.content.textContent.trim().length < 140) {
        lead.content.append(overview.content);
    }
    const html = part => part.content.textContent.trim() || part.content.children.length ? part.innerHTML.trim() : '';
    return { lead: html(lead), overview: html(overview), history: html(history) };
}

function stopCount(value) {
    const n = Number(value);
    const ending = n % 100 >= 11 && n % 100 <= 14 ? 'остановок' :
        n % 10 === 1 ? 'остановка' : n % 10 >= 2 && n % 10 <= 4 ? 'остановки' : 'остановок';
    return `${n} ${ending}`;
}
