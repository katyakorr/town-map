function skeleton(markup, message = '') {
    return `${message ? `<p class="sr-only" role="status">${message}</p>` : ''}<div class="skeleton" aria-hidden="true">${markup}</div>`;
}

function skeletonBar(width, modifier = '') {
    return `<span class="skeleton-bar ${modifier}" style="--bar-width:${width}"></span>`;
}

function catalogSkeleton() {
    return skeleton(['72%', '89%', '65%'].map(width => `
        <div class="route-card">
            <div class="media skeleton-tile"></div>
            <div class="skeleton-stack">${skeletonBar('25%', 'skeleton-small')}
                ${skeletonBar(width, 'skeleton-heading')}${skeletonBar('86%')}${skeletonBar('52%', 'skeleton-small')}</div>
        </div>`).join(''), 'Загружаем маршруты…');
}

function catalogFilterSkeleton() {
    return skeleton([['45%', '35%'], ['50%', '30%'], ['42%', '46%']].map(([first, second]) => `
        <div class="catalog-filter-group skeleton-stack">${skeletonBar('35%', 'skeleton-small')}
            <div>${skeletonBar(first, 'skeleton-control')}${skeletonBar(second, 'skeleton-control')}</div>
        </div>`).join(''));
}

function mapListSkeleton(isPlaces) {
    return skeleton(['72%', '88%', '63%', '81%'].map(width => `
        <div class="side-card">
            <div class="media skeleton-tile"></div>
            <div class="skeleton-stack">${skeletonBar(width, 'skeleton-subheading')}
                ${skeletonBar('64%', 'skeleton-small')}${skeletonBar('40%', 'skeleton-small')}</div>
        </div>`).join(''), isPlaces ? 'Загружаем места…' : 'Загружаем маршруты…');
}

function homeWalkListSkeleton() {
    return skeleton(['62%', '50%', '65%', '82%'].map(width => `
        <div class="skeleton-walk-choice skeleton-stack">${skeletonBar(width, 'skeleton-heading')}
            ${skeletonBar('66%', 'skeleton-small')}</div>`).join(''), 'Загружаем прогулки…');
}

function homeWalkPreviewSkeleton() {
    return skeleton(`<div class="home-walk-image skeleton-tile"></div>
        <div class="skeleton-walk-caption skeleton-stack">${skeletonBar('78%')}${skeletonBar('46%')}</div>`);
}

function homeMapStopsSkeleton() {
    return skeleton(['77%', '65%', '85%'].map(width => `
        <div class="skeleton-map-stop"><span class="skeleton-dot"></span>${skeletonBar(width, 'skeleton-small')}</div>`
    ).join(''), 'Загружаем остановки…');
}

function detailSkeleton(page) {
    const breadcrumb = `<div class="breadcrumb">${skeletonBar('min(220px, 70%)', 'skeleton-small')}</div>`;
    if (page === 'place') return `<div class="wrap place-detail">${skeleton(`
        ${breadcrumb}
        <div class="place-heading skeleton-stack">
            ${skeletonBar('min(650px, 90%)', 'skeleton-title')}
            ${skeletonBar('88px', 'skeleton-small')}
        </div>
        <div class="place-opening">
            <div class="place-cover"><div class="media skeleton-tile"></div></div>
            <div class="place-summary skeleton-stack">
                ${skeletonBar('90%')}${skeletonBar('72%')}${skeletonBar('35%', 'skeleton-subheading')}
                ${skeletonBar('69%')}${skeletonBar('54%')}
            </div>
        </div>`, 'Загружаем место…')}</div>`;
    const routeFacts = `<div class="facts">${Array.from({ length: 6 }, () => `
        <div class="skeleton-stack">${skeletonBar('56%', 'skeleton-subheading')}${skeletonBar('34%', 'skeleton-small')}</div>`).join('')}</div>`;

    return `<div class="wrap ${page}-detail">${skeleton(`
        ${breadcrumb}
        <section class="detail-hero">
            <div class="skeleton-detail-copy">
                ${skeletonBar('86%', 'skeleton-title')}
                ${skeletonBar('58%', 'skeleton-title skeleton-route-title-extra')}
                <div class="skeleton-stack skeleton-detail-lead">${skeletonBar('90%')}${skeletonBar('69%')}</div>
                ${routeFacts}
                <div class="skeleton-stack skeleton-time-note">${skeletonBar('77%', 'skeleton-small')}${skeletonBar('51%', 'skeleton-small')}</div>
                <div class="route-actions">${skeletonBar('145px', 'skeleton-control')}${skeletonBar('120px', 'skeleton-control')}</div>
            </div>
            <div class="media skeleton-tile"></div>
        </section>`, 'Загружаем маршрут…')}</div>`;
}

function loadDetailError(container, retry, error) {
    container.className = 'wrap section';
    loadError(container, retry, error);
}
