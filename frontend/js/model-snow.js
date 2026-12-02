import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Points, ShaderMaterial, Vector4 } from 'three';

const duration = 7.2;
const stillDuration = 1.65;

const vertexShader = `
    attribute float flakeSize;
    attribute float flakeOpacity;
    uniform float pixelScale;
    uniform float cameraDistance;
    varying float opacity;
    void main() {
        vec4 point = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * point;
        gl_PointSize = flakeSize * pixelScale * clamp(cameraDistance / -point.z, 0.6, 1.7);
        opacity = flakeOpacity;
    }
`;

const fragmentShader = `
    varying float opacity;
    void main() {
        float radius = length(gl_PointCoord - 0.5);
        float edge = 1.0 - smoothstep(0.11, 0.5, radius);
        vec3 color = mix(vec3(0.59, 0.70, 0.76), vec3(1.0, 0.99, 0.96), smoothstep(0.42, 0.89, opacity));
        gl_FragColor = vec4(color, edge * opacity);
    }
`;

export function createModelSnow(viewer, widget) {
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const compact = matchMedia('(pointer: coarse)').matches || navigator.hardwareConcurrency <= 4;
    const bounds = viewer.getDimensions();
    const center = viewer.getBoundingBoxCenter();
    const span = Math.max(bounds.x, bounds.z);
    const height = Math.max(bounds.y, span * .32);
    const floor = center.y - bounds.y * .5;
    let active = null;

    function stop() {
        if (!active) return;
        const { points, scene, events } = active;
        active = null;
        events.abort();
        viewer.unregisterEffectComposer();
        points.removeFromParent();
        points.geometry.dispose();
        points.material.dispose();
        scene.queueRender();
        widget.classList.remove('is-snowing');
    }

    function shake() {
        if (!viewer.modelIsVisible || document.hidden) return;
        if (active) {
            active.started = performance.now();
            return;
        }

        const still = reducedMotion.matches;
        const count = still ? 36 : compact ? 96 : 158;
        const geometry = new BufferGeometry();
        const coords = new Float32Array(count * 3);
        const sizes = new Float32Array(count);
        const opacities = new Float32Array(count);
        geometry.setAttribute('position', new BufferAttribute(coords, 3).setUsage(DynamicDrawUsage));
        geometry.setAttribute('flakeSize', new BufferAttribute(sizes, 1));
        geometry.setAttribute('flakeOpacity', new BufferAttribute(opacities, 1).setUsage(DynamicDrawUsage));
        const flakes = Array.from({ length: count }, (_, index) => {
            sizes[index] = (compact ? 2.4 : 2.65) + Math.random() ** 2 * 4.7;
            return {
                angle: Math.random() * Math.PI * 2,
                radius: .26 + Math.sqrt(Math.random()) * .75,
                level: .025 + Math.random() ** 1.35 * .66,
                lift: .19 + Math.random() * .79,
                fall: .033 + Math.random() * .085,
                spin: 1.5 + Math.random() * 2.4,
                phase: Math.random() * Math.PI * 2,
                alpha: .58 + Math.random() * .38
            };
        });
        const material = new ShaderMaterial({
            vertexShader,
            fragmentShader,
            uniforms: { pixelScale: { value: 1 }, cameraDistance: { value: 1 } },
            transparent: true,
            depthWrite: false,
            toneMapped: false
        });
        const points = new Points(geometry, material);
        points.frustumCulled = false;
        points.raycast = () => {};
        const viewport = new Vector4();
        const events = new AbortController();
        const effect = { points, events, started: performance.now(), painted: -Infinity };
        let renderer, camera;

        function positionFlakes(time) {
            const swirl = 1 - Math.exp(-time * .76);
            const rise = 1 - Math.exp(-time * 2.2);
            const descent = Math.max(0, time - .45) ** 1.56;
            const fade = still ? 1 : Math.min(1, time * 5, (duration - time) / 1.65);
            flakes.forEach((flake, index) => {
                const y = flake.level + rise * flake.lift - descent * flake.fall;
                const angle = flake.angle + swirl * flake.spin + Math.sin(time * 1.35 + flake.phase) * .17;
                const radius = flake.radius * (.72 + rise * .28);
                const offset = index * 3;
                coords[offset] = center.x + Math.cos(angle) * radius * (bounds.x * .58 + span * .16);
                coords[offset + 1] = floor + Math.max(.02, y) * height;
                coords[offset + 2] = center.z + Math.sin(angle) * radius * (bounds.z * .58 + span * .16);
                opacities[index] = flake.alpha * fade * Math.max(0, Math.min(1, y * 7));
            });
            geometry.attributes.position.needsUpdate = true;
            geometry.attributes.flakeOpacity.needsUpdate = true;
        }

        // Use the viewer's render pass and depth buffer so the model can occlude flakes.
        viewer.registerEffectComposer({
            setRenderer(value) { renderer = value; },
            setMainCamera(value) { camera = value; },
            setMainScene(scene) {
                effect.scene = scene;
                scene.target.add(points);
            },
            setSize() {},
            beforeRender(now) {
                const time = Math.max(0, (now - effect.started) / 1000);
                if (time >= (still ? stillDuration : duration)) {
                    stop();
                    return;
                }
                if (still || (compact && now - effect.painted < 30)) return;
                effect.painted = now;
                positionFlakes(time);
                effect.scene.queueRender();
            },
            render() {
                renderer.autoClear = true;
                renderer.toneMapping = effect.scene.toneMapping;
                material.uniforms.pixelScale.value = renderer.getCurrentViewport(viewport).w / Math.max(1, viewer.clientHeight);
                material.uniforms.cameraDistance.value = camera.position.length();
                renderer.render(effect.scene, camera);
            }
        });
        active = effect;
        positionFlakes(still ? 1.12 : 0);
        effect.scene.queueRender();
        widget.classList.add('is-snowing');
        const options = { signal: events.signal };
        viewer.addEventListener('model-visibility', event => { if (!event.detail.visible) stop(); }, options);
        document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); }, options);
        reducedMotion.addEventListener('change', stop, options);
    }

    return { shake, stop };
}
