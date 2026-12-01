"""Sculpt snow on the original roof surfaces, in shared plan coordinates."""
from collections import Counter
import math
import numpy as np


def subdivide(points, faces, spacing):
    """Split shared edges together so the snow surface stays watertight."""
    points = list(points)
    scale = 1 / spacing
    for _ in range(7):
        midpoints = {}
        refined = []
        for face in faces:
            mids = []
            for a, b in zip(face, (*face[1:], face[0])):
                key = tuple(sorted((a, b)))
                if key not in midpoints:
                    start, end = points[a], points[b]
                    middle = None
                    distance = np.sum(((start[[0, 2]] - end[[0, 2]]) * scale) ** 2)
                    if distance > 1:
                        middle = len(points)
                        points.append((start + end) / 2)
                    midpoints[key] = middle
                mids.append(midpoints[key])
            marks = sum(m is not None for m in mids)
            if marks == 0:
                refined.append(face)
            elif marks == 3:
                a, b, c = face
                ab, bc, ca = mids
                refined.extend(((a, ab, ca), (ab, b, bc), (ca, bc, c), (ab, bc, ca)))
            elif marks == 1:
                i = next(i for i, m in enumerate(mids) if m is not None)
                a, b, c = (*face[i:], *face[:i])
                ab = mids[i]
                refined.extend(((a, ab, c), (ab, b, c)))
            else:
                i = (mids.index(None) + 1) % 3
                a, b, c = (*face[i:], *face[:i])
                ab, bc = mids[i], mids[(i + 1) % 3]
                refined.extend(((a, ab, c), (ab, bc, c), (ab, b, bc)))
        if not any(m is not None for m in midpoints.values()):
            break
        faces = refined
    return np.asarray(points), faces


def roof_snow(mesh, triangles, depth, phase):
    points, lookup = np.unique(triangles.reshape(-1, 3).round(5), axis=0, return_inverse=True)
    faces = lookup.reshape(-1, 3)
    vectors = np.cross(points[faces[:, 1]] - points[faces[:, 0]], points[faces[:, 2]] - points[faces[:, 0]])
    up = faces[vectors[:, 1] > .16 * np.maximum(np.linalg.norm(vectors, axis=1), 1e-8)]
    if not len(up):
        return
    mesh.roof_covers.append((points, up))
    footprint = points[up.flatten()][:, [0, 2]]
    low, high = footprint.min(axis=0), footprint.max(axis=0)
    width, length = high - low
    spacing = np.maximum((.32, .25), (width * .072, length * .086))
    points, faces = subdivide(points, [tuple(face) for face in up], spacing)

    # The snow follows the entire roof, with gradual changes in height.
    vertices = points.copy()
    u, v = ((points[:, [0, 2]] - low) / (high - low)).T
    lift = .014 + depth * (.75 + .23 * np.sin(9 * u + 4 * v + phase)
                               + .21 * np.cos(8 * v - 4.7 * u - phase)
                               + .16 * np.sin(15 * u - 11 * v + phase))
    vertices[:, 1] += lift

    # A shallow rounded lip sits over the fascia. Keep the top surface's
    # footprint intact so it stays continuous over hips and ridges.
    edges = Counter((b, a) for face in faces for a, b in zip(face, (*face[1:], face[0])))
    outline = [edge for edge, count in edges.items() if count > edges[edge[::-1]]]
    outward = {}
    for b, a in outline:
        dx, _, dz = points[b] - points[a]
        edge_length = math.hypot(dx, dz)
        if edge_length > 1e-7:
            normal = np.array((-dz, 0, dx)) / edge_length
            for i in (a, b):
                outward[i] = outward.get(i, np.zeros(3)) + normal

    rounded = []
    strips = {}

    def add_rim(i):
        if i not in strips:
            x, _, z = points[i]
            offset = outward.get(i, np.zeros(3))
            offset = offset / max(np.linalg.norm(offset), 1e-7)
            wave = .025 + .012 * math.sin(4.5 * x + 5.1 * z + phase)
            middle = points[i] + offset * wave
            middle[1] += lift[i] * .53
            bottom = points[i] + offset * (wave * .40)
            bottom[1] -= .008
            strips[i] = (len(vertices) + len(rounded), len(vertices) + len(rounded) + 1)
            rounded.extend((middle, bottom))
        return strips[i]

    sides = []
    for b, a in outline:
        am, ab = add_rim(a)
        bm, bb = add_rim(b)
        sides.extend(((b, a, am), (b, am, bm), (bm, am, ab), (bm, ab, bb)))
    mesh.mesh('roof-snow', np.concatenate((vertices, rounded)), faces + sides)
