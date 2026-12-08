function postcardWalk(stops, path, selected) {
    const [lat, lng] = stops[0];
    const longitudeScale = Math.cos(lat * Math.PI / 180);
    const project = ([y, x]) => [(x - lng) * 111195 * longitudeScale, (lat - y) * 111195];
    const markers = stops.map(project);
    const full = path?.length > 1 ? path.map(project) : markers;
    const extent = postcardBounds([...full, ...markers]);
    const pins = selected.map(index => ({ index, position: markers[index] }));
    if (selected.length < 2) return { project, extent, pins, line: [], distance: null };

    let line;
    if (full === markers) {
        line = markers.slice(selected[0], selected.at(-1) + 1);
    } else {
        const positions = [0];
        // Find stops in walking order, including when a street is traversed twice.
        for (const point of markers.slice(1, -1)) {
            positions.push(nearestPostcardPosition(full, point, positions.at(-1)));
        }
        positions.push(full.length - 1);
        const first = positions[selected[0]], last = positions[selected.at(-1)];
        line = [pointOnPostcardLine(full, first), ...full.slice(Math.floor(first) + 1, Math.ceil(last)),
            pointOnPostcardLine(full, last)];
    }
    const distance = full === markers ? null : line.slice(1).reduce((sum, point, index) =>
        sum + Math.hypot(point[0] - line[index][0], point[1] - line[index][1]), 0);
    return { project, extent, pins, line, distance };
}

function nearestPostcardPosition(line, [x, y], min) {
    let best = min, bestDistance = Infinity;
    for (let i = Math.floor(min); i < line.length - 1; i++) {
        const [ax, ay] = line[i], [bx, by] = line[i + 1];
        const dx = bx - ax, dy = by - ay;
        const projection = ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1);
        const t = Math.max(min - i, 0, Math.min(1, projection));
        const distance = Math.hypot(x - ax - t * dx, y - ay - t * dy);
        if (distance < bestDistance - 1e-6) {
            best = i + t;
            bestDistance = distance;
        }
    }
    return best;
}

function pointOnPostcardLine(line, position) {
    const i = Math.floor(position), fraction = position - i;
    const start = line[i], end = line[i + 1] ?? start;
    return start.map((value, axis) => value + fraction * (end[axis] - value));
}

function postcardBounds(points) {
    const xs = points.map(([x]) => x), ys = points.map(([, y]) => y);
    const left = Math.min(...xs), right = Math.max(...xs), top = Math.min(...ys), bottom = Math.max(...ys);
    return { x: (left + right) / 2, y: (top + bottom) / 2, width: right - left, height: bottom - top };
}

function drawPostcardMap(context, box, walk, base, winter) {
    const { extent, pins, line, project } = walk;
    const visible = pins.length ? postcardBounds([...line, ...pins.map(pin => pin.position)]) : extent;
    const scale = Math.min((box.width - 106) / extent.width, (box.height - 98) / extent.height, 1.15);
    const fit = ([x, y]) => [box.x + box.width / 2 + (x - visible.x) * scale,
        box.y + box.height / 2 + (y - visible.y) * scale];
    const inside = (x, y, padding = 0) => x > box.x + padding && x < box.x + box.width - padding
        && y > box.y + padding && y < box.y + box.height - padding;
    const trace = (points, transform = fit) => {
        for (const [i, point] of points.entries()) {
            const [x, y] = transform(point);
            if (i) context.lineTo(x, y);
            else context.moveTo(x, y);
        }
    };

    context.save();
    context.beginPath();
    context.rect(box.x, box.y, box.width, box.height);
    context.clip();
    context.fillStyle = winter ? '#e9eeeb' : '#f0ebdf';
    context.fillRect(box.x, box.y, box.width, box.height);
    if (base) {
        const mapPoint = ([lng, lat]) => fit(project([lat, lng]));
        const land = winter ? { green: '#dce6db', water: '#b8d3dd', buildings: '#d7d9d4' }
            : { green: '#dce5ca', water: '#b8d5db', buildings: '#ded3c4' };
        for (const [kind, color] of Object.entries(land)) {
            context.fillStyle = color;
            for (const polygon of base.groups[kind]) {
                context.beginPath();
                for (const ring of polygon.coordinates) {
                    trace(ring, mapPoint);
                    context.closePath();
                }
                context.fill('evenodd');
            }
        }

        context.lineJoin = 'round';
        for (const [kind, width] of Object.entries({ path: 1.5, road: 3.2, main: 5.2, wall: 2.2 })) {
            context.beginPath();
            for (const road of base.groups[kind]) trace(road.coordinates, mapPoint);
            if (kind === 'road' || kind === 'main') {
                context.strokeStyle = winter ? '#d0d5cf' : '#d9cebf';
                context.lineWidth = width + 1.5;
                context.stroke();
            }
            context.strokeStyle = kind === 'wall' ? '#b4957f' : '#fffdf8';
            context.lineWidth = width;
            context.stroke();
        }
    }

    const linePixels = line.map(fit);
    if (linePixels.length) {
        context.lineJoin = 'round';
        context.lineCap = 'round';
        context.beginPath();
        trace(linePixels, point => point);
        context.strokeStyle = '#fffcf6';
        context.lineWidth = 9;
        context.stroke();
        context.strokeStyle = '#772826';
        context.lineWidth = 5.5;
        context.setLineDash(walk.distance === null ? [8, 6] : []);
        context.stroke();
        context.setLineDash([]);
    }

    const markers = [];
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.font = '650 16px Golos, sans-serif';
    for (const { index, position } of pins) {
        const [x, y] = fit(position);
        const offsets = [[0, 0], [0, -32], [0, 32], [-32, 0], [32, 0],
            [-28, -28], [28, -28], [-28, 28], [28, 28]];
        const [lx, ly] = offsets.map(([dx, dy]) => [x + dx, y + dy]).find(([px, py]) =>
            inside(px, py, 16) && markers.every(([mx, my]) => Math.hypot(px - mx, py - my) >= 29)) || [x, y];
        markers.push([lx, ly]);
        context.strokeStyle = '#772826';
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(lx, ly);
        context.stroke();
        context.beginPath();
        context.arc(lx, ly, 13, 0, Math.PI * 2);
        context.fillStyle = '#772826';
        context.fill();
        context.strokeStyle = '#fffdf6';
        context.stroke();
        context.fillStyle = '#fffdf6';
        context.fillText(String(index + 1), lx, ly);
    }

    if (base) {
        context.font = '500 15px Golos, sans-serif';
        const segments = linePixels.slice(1).map((end, i) => postcardBounds([linePixels[i], end]));
        const labels = [];
        for (const [name, lat, lng, type] of base.labels) {
            const [x, y] = fit(project([lat, lng]));
            if (!inside(x, y)) continue;
            const label = name.startsWith('улица ') ? 'ул. ' + name.slice(6) : name.replace(/ улица$/, ' ул.');
            const halfWidth = context.measureText(label).width / 2 + 5;
            const labelY = [y, y - 22, y + 22].find(candidate => inside(x - halfWidth, candidate, 9)
                && inside(x + halfWidth, candidate, 9)
                && !labels.some(([lx, ly, width]) => Math.abs(lx - x) < halfWidth + width && Math.abs(ly - candidate) < 18)
                && !markers.some(([mx, my]) => Math.abs(mx - x) < halfWidth + 14 && Math.abs(my - candidate) < 23)
                && !segments.some(segment => Math.abs(segment.x - x) < halfWidth + segment.width / 2
                    && Math.abs(segment.y - candidate) < 11 + segment.height / 2));
            if (labelY === undefined) continue;
            labels.push([x, labelY, halfWidth]);
            context.lineWidth = 3;
            context.strokeStyle = '#fffdf3';
            context.strokeText(label, x, labelY);
            context.fillStyle = type === 'river' ? '#3d6572' : '#675a4f';
            context.fillText(label, x, labelY);
        }
    }
    context.restore();
}
