from pathlib import Path
import struct
import json
import numpy as np

source = Path(__file__).resolve().parents[1] / '3d'
pilot_slugs = ('marinkina-tower', 'organic-culture', 'staro-golutvin')

def chunks(slug):
    raw = next(source.glob(f'*/{slug}.glb')).read_bytes()
    size = struct.unpack_from('<I', raw, 12)[0]
    return json.loads(raw[20:20+size]), raw[28+size:]

def accessor(doc, buf, idx):
    item = doc['accessors'][idx]
    view = doc['bufferViews'][item['bufferView']]
    dtype = np.dtype({5126:'<f4',5123:'<u2',5125:'<u4'}[item['componentType']])
    count = {'SCALAR':1,'VEC3':3}[item['type']]
    start = view.get('byteOffset', 0) + item.get('byteOffset', 0)
    return np.ndarray((item['count'],count), dtype=dtype, buffer=buf, offset=start, strides=(view.get('byteStride',count*dtype.itemsize),dtype.itemsize))

def connected_faces(positions, faces):
    # glTF splits vertices along hard normals. Join only for finding parts.
    pts, ids = np.unique(positions.round(4),axis=0,return_inverse=True)
    links=[[] for _ in range(len(pts))]
    canonical=ids[faces]
    for i, face in enumerate(canonical):
        for v in face: links[v].append(i)
    visited=set()
    for i in range(len(faces)):
        if i in visited: continue
        todo=[i]; visited.add(i); group=[]
        while todo:
            current=todo.pop();group.append(current)
            for vertex in canonical[current]:
                for neighbor in links[vertex]:
                    if neighbor not in visited:
                        visited.add(neighbor); todo.append(neighbor)
        yield faces[group]

def original_parts(slug):
    doc, buf=chunks(slug)
    for part in doc['meshes'][0]['primitives']:
        p=accessor(doc,buf,part['attributes']['POSITION'])
        f=accessor(doc,buf,part['indices']).reshape(-1,3)
        yield doc['materials'][part['material']]['name'],p,f
