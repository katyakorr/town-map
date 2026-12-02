let snowEnabled = null;

export function mountHeroSnow(frame) {
    const button = frame.querySelector('.hero-snow-toggle');
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const compact = matchMedia('(pointer: coarse)').matches || navigator.hardwareConcurrency <= 4;
    const particles = Array.from({ length: compact ? 38 : 68 }, () => {
        const depth = Math.random() ** 2;
        return {
            x: Math.random(), y: Math.random(), phase: Math.random() * Math.PI * 2,
            radius: .55 + depth * 1.65, velocity: 15 + depth * 37, opacity: .31 + depth * .49
        };
    });
    const events = new AbortController();
    const options = { signal: events.signal };
    let active = false;
    let intersecting = false;
    let width, height, request = 0, last = 0, elapsed = 0;
    const wrap = (value, limit) => ((value % limit) + limit) % limit;
    canvas.className = 'hero-snow';
    canvas.setAttribute('aria-hidden', 'true');
    frame.insertBefore(canvas, button);

    function resize() {
        const ratio = Math.min(devicePixelRatio || 1, compact ? 1 : 1.5);
        width = frame.clientWidth;
        height = frame.clientHeight;
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    }

    function paint(now) {
        request = requestAnimationFrame(paint);
        if (last && now - last < 28) return;
        elapsed += last ? Math.min((now - last) / 1000, .08) : .016;
        last = now;
        const fade = Math.min(1, elapsed / .95);
        ctx.clearRect(0, 0, width, height);
        ctx.fillStyle = '#fffdf8';
        for (const flake of particles) {
            const sway = Math.sin(elapsed * .82 + flake.phase) * (8 + flake.radius * 5);
            const x = wrap(flake.x * width + elapsed * flake.velocity * .29 + sway, width + 10) - 5;
            const y = wrap(flake.y * height + elapsed * flake.velocity, height + 10) - 5;
            ctx.globalAlpha = flake.opacity * fade;
            ctx.beginPath();
            ctx.ellipse(x, y, flake.radius * .79, flake.radius, -.23, 0, 2 * Math.PI);
            ctx.fill();
        }
    }

    function sync() {
        const enabled = snowEnabled ?? !motion.matches;
        button.hidden = false;
        button.setAttribute('aria-pressed', String(enabled));
        const next = intersecting && !document.hidden && enabled;
        if (next === active) return;
        active = next;
        canvas.hidden = !active;
        if (active) {
            resize();
            request = requestAnimationFrame(paint);
        } else {
            cancelAnimationFrame(request);
            last = 0;
        }
    }

    const visibility = new IntersectionObserver(([entry]) => {
        intersecting = entry.isIntersecting;
        sync();
    }, { rootMargin: '-82px 0px 0px' });
    const size = new ResizeObserver(() => { if (active) resize(); });
    canvas.hidden = true;
    visibility.observe(frame);
    size.observe(frame);
    document.addEventListener('visibilitychange', sync, options);
    motion.addEventListener('change', sync, options);
    button.addEventListener('click', () => {
        snowEnabled = !(snowEnabled ?? !motion.matches);
        sync();
    }, options);
    sync();

    return () => {
        events.abort();
        visibility.disconnect();
        size.disconnect();
        cancelAnimationFrame(request);
        canvas.remove();
    };
}
