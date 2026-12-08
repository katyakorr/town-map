const coverSizes = '100vw';
const coverSources = Object.fromEntries([
    ['regular', 'kremlin-1820', [480, 800, 960, 1440, 1820]],
    ['winter', 'kremlin-winter-1440', [480, 800, 960, 1440]]
].map(([season, image, widths]) => [
    season, widths.map(width => `media/photos/variants/${image}-${width}.avif ${width}w`).join(', ')
]));

(() => {
    const storageKey = 'kolomna.season';
    const root = document.documentElement;
    const seasonOrDefault = value => value === 'regular' ? 'regular' : 'winter';

    function readSeason() {
        try { return seasonOrDefault(localStorage.getItem(storageKey)); }
        catch { return 'winter'; }
    }

    function applySeason(season) {
        if (root.dataset.season === season) return;
        root.dataset.season = season;
        document.dispatchEvent(new CustomEvent('seasonchange', { detail: { season } }));
    }

    root.dataset.season = readSeason();
    const hash = location.hash;
    if (!hash || hash === '#home') {
        const cover = document.createElement('link');
        cover.rel = 'preload';
        cover.as = 'image';
        cover.type = 'image/avif';
        cover.imageSrcset = coverSources[root.dataset.season];
        cover.imageSizes = coverSizes;
        cover.fetchPriority = 'high';
        document.head.append(cover);
    } else if (window.SITE_CONFIG?.dataMode === 'static' && /^#(?:catalog$|map(?:\?|$)|(?:route|place)\/)/.test(hash)) {
        const data = document.createElement('link');
        data.rel = 'preload';
        data.as = 'fetch';
        data.crossOrigin = 'anonymous';
        data.href = 'data/site.json';
        document.head.append(data);
    }
    window.addEventListener('storage', event => {
        if (event.storageArea === localStorage && (event.key === storageKey || event.key === null)) {
            applySeason(readSeason());
        }
    });
    window.addEventListener('pageshow', event => {
        if (event.persisted) applySeason(readSeason());
    });

    class SeasonSwitch extends HTMLElement {
        connectedCallback() {
            if (!this.firstElementChild) {
                this.innerHTML = `<button class="season-button" type="button" role="switch" aria-label="Зимнее оформление">
                    <span class="season-track" aria-hidden="true">
                        <span class="season-thumb">
                            <svg class="season-sun"><use href="media/icons/site.svg#season-sun"></use></svg>
                            <svg class="season-snow"><use href="media/icons/site.svg#season-snow"></use></svg>
                        </span>
                    </span>
                    <span class="season-label" aria-hidden="true">
                        <span class="season-enable">Включить зиму</span>
                        <span class="season-disable">Выключить зиму</span>
                    </span>
                </button>`;
                this.firstElementChild.addEventListener('click', () => {
                    const season = root.dataset.season === 'winter' ? 'regular' : 'winter';
                    try { localStorage.setItem(storageKey, season); } catch {}
                    applySeason(season);
                });
            }
            this.syncSeason();
            document.addEventListener('seasonchange', this.syncSeason);
        }

        disconnectedCallback() {
            document.removeEventListener('seasonchange', this.syncSeason);
        }

        syncSeason = () => {
            const button = this.firstElementChild;
            const winter = root.dataset.season === 'winter';
            const previous = button.getAttribute('aria-checked');
            button.setAttribute('aria-checked', String(winter));
            if (previous === null || previous === String(winter) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

            const symbol = button.querySelector(winter ? '.season-snow' : '.season-sun');
            symbol.getAnimations().find(animation => animation.id === 'season-symbol')?.cancel();
            symbol.animate([
                { rotate: winter ? '-40deg' : '40deg', scale: .8 },
                { rotate: winter ? '8deg' : '-8deg', scale: 1.08, offset: .7 },
                { rotate: '0deg', scale: 1 }
            ], { id: 'season-symbol', duration: 360, easing: 'cubic-bezier(.2, .65, .35, 1)' });
        };
    }

    customElements.define('season-switch', SeasonSwitch);
})();
