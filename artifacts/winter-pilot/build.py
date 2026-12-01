from collections import defaultdict
from pathlib import Path
import math
import struct
import json
import numpy as np
from geom import chunks, original_parts, connected_faces, pilot_slugs
from scenes import SCENES
from roof import roof_snow

TAU=math.tau
GROUND=.24
slugs=(*pilot_slugs, *SCENES)

class WinterMesh:
    def __init__(self):
        self.parts=defaultdict(list)
        self.trees=[]
        self.roof_covers=[]

    def mesh(self, finish, vertices, faces, smooth=True):
        if not len(faces): return
        vertices=np.asarray(vertices,dtype='<f4')
        faces=np.asarray(faces,dtype=np.int32)
        normals=np.cross(vertices[faces[:,1]]-vertices[faces[:,0]], vertices[faces[:,2]]-vertices[faces[:,0]])
        good=np.linalg.norm(normals,axis=1)>1e-8
        faces=faces[good]
        normals=normals[good]
        if smooth:
            combined=np.zeros_like(vertices)
            for column in faces.T: np.add.at(combined,column,normals)
        else:
            vertices=vertices[faces.flatten()]
            combined=np.repeat(normals,3,axis=0)
            faces=np.arange(len(vertices),dtype=np.int32).reshape(-1,3)
        lengths=np.linalg.norm(combined,axis=1)
        combined[lengths<1e-8]=(0,1,0)
        combined/=np.linalg.norm(combined,axis=1)[:,None]
        self.parts[finish].append((vertices,combined,faces))

    def ellipsoid(self, finish, center, size, phase=0, rings=6, sectors=14):
        vertices=[]; faces=[]
        for i in range(rings+1):
            t=math.pi*i/rings
            for j in range(sectors):
                phi=TAU*j/sectors
                drift=1+(.075*math.sin(3*phi+phase)+.045*math.cos(5*phi-phase))*math.sin(t)
                loc=(math.cos(phi)*math.sin(t)*drift,math.cos(t),math.sin(phi)*math.sin(t)*drift)
                vertices.append(tuple(c+d*s for c,d,s in zip(center,loc,size)))
        for i in range(rings):
            for j in range(sectors):
                a=i*sectors+j;b=i*sectors+(j+1)%sectors;c=a+sectors;d=b+sectors
                faces.extend(((a,b,c),(b,d,c)))
        self.mesh(finish,vertices,faces)

    def tube(self, finish, start, end, r1, r2=None, steps=7):
        a,b=np.array(start),np.array(end)
        axis=(b-a)/np.linalg.norm(b-a)
        cross=np.cross(axis,(0,1,0) if abs(axis[1])<.9 else (1,0,0))
        cross/=np.linalg.norm(cross)
        other=np.cross(axis,cross)
        verts=[p+r*(cross*math.cos(TAU*i/steps)+other*math.sin(TAU*i/steps))
               for p,r in ((a,r1),(b,r1 if r2 is None else r2)) for i in range(steps)]
        faces=[]
        for j in range(steps):
            i=(j+1)%steps
            faces.extend(((j,i,i+steps),(j,i+steps,j+steps)))
        faces.extend((0,i+1,i) for i in range(1,steps-1))
        faces.extend((steps,i+steps,i+steps+1) for i in range(1,steps-1))
        self.mesh(finish,verts,faces)

    def fir_snow(self, rings, sectors, phase):
        vertices = []
        for row in range(2, 5):
            for j in range(sectors):
                angle = TAU*j/sectors
                shell = rings[row*sectors+j]
                drop = (.26 + .20*math.sin(3*angle+phase) + .11*math.cos(5*angle-phase)) if row==2 else 0
                x,y,z = np.asarray(shell)*(1-drop) + np.asarray(rings[(row-1)*sectors+j])*drop
                lift = .026 + .014*math.cos(3*angle-phase) if row==2 else .036
                vertices.append((x,y+lift,z))
        faces = []
        for row in range(2):
            for j in range(sectors):
                a=row*sectors+j;b=row*sectors+(j+1)%sectors
                faces.extend(((a,a+sectors,b),(b,a+sectors,b+sectors)))
        for j in range(sectors):
            k=(j+1)%sectors
            x,y,z=vertices[j]
            vertices.append((x,y-.043,z))
            faces.extend(((j,k,j+sectors*3),(k,k+sectors*3,j+sectors*3)))
        self.mesh('branch-snow',vertices,faces)

def bank(mesh,x,z,rx,rz,h,seed):
    mesh.ellipsoid('ground-snow',(x,GROUND-.003,z),(rx,h,rz),seed,5,12)

def fir(mesh,x,z,height,radius,phase,decorated=False,base=GROUND):
    mesh.tube('bark',(x,base,z),(x,base+height*.56,z),radius*.16,radius*.09)
    sectors=16
    for level in range(3):
        lower=base+height*(.13+.205*level)
        top=base+height*(.59+.205*level)
        scale=radius*(1-.225*level)
        rings=[(0,.82),(.10,1),(.41,.70),(.75,.33),(1,.015)]
        verts=[]
        for fraction,r in rings:
            for j in range(sectors):
                angle=TAU*j/sectors+phase+.32*level
                wave=1+(.12*math.cos(3*angle+phase)+.11*math.sin(5*angle-phase))*(1-fraction)
                y=lower+(top-lower)*fraction+(1-fraction)*.067*math.sin(angle*5+phase)
                verts.append((x+math.cos(angle)*r*scale*wave,y,z+math.sin(angle)*r*scale*wave))
        faces=[]
        for row in range(len(rings)-1):
            for j in range(sectors):
                a=row*sectors+j;b=row*sectors+(j+1)%sectors
                faces.extend(((a,a+sectors,b),(b,a+sectors,b+sectors)))
        mesh.mesh('evergreen',verts,faces)
        # Exposed lower skirts leave dark stripes between snow-covered boughs.
        mesh.fir_snow(verts,sectors,phase+level)
        if decorated:
            # Small ornaments hug the outer branches of this one tree.
            for j in (2,5,8,12) if level==0 else (3,7,13) if level==1 else (6,):
                sx,sy,sz=verts[sectors+j]
                size=.029 if level==0 else .023
                mesh.ellipsoid('amber',(sx,sy-.009,sz),(size,size,size),j,4,8)

def plant(mesh, label, builder, *args, **kwargs):
    before={finish:len(parts) for finish,parts in mesh.parts.items()}
    builder(mesh,*args,**kwargs)
    mesh.trees.append((label,{finish:parts[before.get(finish,0):] for finish,parts in mesh.parts.items()
                              if len(parts)>before.get(finish,0)}))

def branch_snow(mesh, start, end, radii, depth, span, phase):
    """Sweep a shallow snowbank along the upward side of a branch."""
    direction = end - start
    axis = direction / np.linalg.norm(direction)
    side = np.cross(axis, (0, 1, 0))
    side /= np.linalg.norm(side)
    up = np.cross(side, axis)
    points, faces = [], []
    sections = 7
    samples = np.linspace(0, math.pi, 7)
    ring_size = len(samples) + 1

    for j in range(sections):
        t = j / (sections - 1)
        progress = span[0] + (span[1] - span[0]) * t
        center = start + direction * progress
        radius = radii[0] + (radii[1] - radii[0]) * progress
        taper = math.sin(math.pi * t) ** .68
        variation = 1 + .14 * math.sin(7 * t + phase) + .09 * math.cos(11 * t - phase)
        width = radius * (.15 + 1.12 * taper * variation)
        height = (radius * .55 + depth * variation) * taper
        for angle in samples:
            points.append(center + side * (width * math.cos(angle))
                          + up * (radius * .49 + height * math.sin(angle)))
        points.append(center + up * (radius * .30))

    for j in range(sections - 1):
        for k in range(ring_size):
            a = j * ring_size + k
            b = j * ring_size + (k + 1) % ring_size
            c, d = a + ring_size, b + ring_size
            faces.extend(((a, c, b), (b, c, d)))
    mesh.mesh('branch-snow', points, faces)


def bare_tree(mesh,x,z,h,base=GROUND,rotate=0,compact=1,snow=.047,full=False):
    y=base
    stem=np.array([(x,y-.025,z),(x+.035*h,y+.43*h,z-.026*h),
                   (x-.035*h,y+.73*h,z+.03*h),(x+.02*h,y+h,z+.005*h)])
    radii=np.array([.041,.033,.021,.004])*h
    for i in range(3):
        start,end=stem[i:i+2]
        mesh.tube('bark',start,end,radii[i],radii[i+1])
        if i:
            radius=radii[i]*.95
            mesh.ellipsoid('bark',start,(radius,radius,radius),i,4,8)
    pattern=[(.37,.40,.22,.11),(.48,-.35,.20,.14),(.61,.26,.23,-.24),
             (.72,-.25,.25,-.13),(.81,.17,.13,.09)]
    for i,(f,dx,dy,dz) in enumerate(pattern):
        height=y+f*h
        column=min(np.searchsorted(stem[:,1],height)-1,2)
        center=stem[column]+(stem[column+1]-stem[column])*((height-stem[column,1])/(stem[column+1,1]-stem[column,1]))
        direction=np.array([(math.cos(rotate)*dx-math.sin(rotate)*dz)*compact,
                            dy,(math.sin(rotate)*dx+math.cos(rotate)*dz)*compact])
        # Every branch begins at the centreline of a stem segment.
        joint=center+direction*h*.60
        tip=center+direction*h
        mesh.tube('bark',center,joint,h*.017,h*.012,6)
        mesh.tube('bark',joint+(center-joint)*.10,tip,h*.012,h*.0028,6)
        fork=joint+(center-joint)*.10
        twig=fork+np.array((direction[0]*h*.35,h*.12,-direction[2]*h*.35))
        mesh.tube('bark',fork,twig,h*.01,h*.002,6)
        if i in (0,2,3) or (full and i==1):
            branch_snow(mesh,center,joint,(h*.017,h*.012),h*snow*.42,
                        (.18 if i%2 else .27,.96),i+rotate)
        if full and i in (0,3,4):
            branch_snow(mesh,fork,twig,(h*.010,h*.002),h*snow*.25,(.13,.77),i+3)
        if i in (0,2):
            branch_snow(mesh,fork,tip,(h*.012,h*.0028),h*snow*.29,(.11,.79),i+rotate)
        if i in (1,3,4):
            start=joint+(tip-joint)*.31
            sprig=start+np.array((direction[0]*h*.14,h*.083,-direction[2]*h*.34))
            mesh.tube('bark',start,sprig,h*.007,h*.0016,6)

def lantern(mesh,x,z,scale=1):
    y=GROUND
    mesh.tube('iron',(x,y,z),(x,y+.57*scale,z),.034*scale,.022*scale,8)
    mesh.tube('iron',(x,y+.49*scale,z),(x,y+.58*scale,z),.085*scale,.075*scale,4)
    mesh.tube('amber',(x,y+.565*scale,z),(x,y+.705*scale,z),.063*scale,.080*scale,4)
    mesh.tube('iron',(x,y+.70*scale,z),(x,y+.79*scale,z),.10*scale,.023*scale,4)
    mesh.ellipsoid('roof-snow',(x,y+.763*scale,z),(.078*scale,.031*scale,.078*scale),.4,4,8)

def entrance_lights(mesh):
    # A shallow swag fits the museum's existing small entrance canopy.
    a,b=-3.44,-2.46
    verts=[]
    for i in range(15):
        t=i/14
        curve=math.sin(math.pi*t)
        verts.append((a+(b-a)*t,1.94-.115*curve,1.714+.076*curve))
    for i,(start,end) in enumerate(zip(verts,verts[1:])):
        mesh.tube('evergreen',start,end,.034,.031,6)
        if i%2==0:
            x,y,z=start
            mesh.ellipsoid('evergreen',(x,y-.005,z),(.072,.048,.042),i,4,8)
            mesh.ellipsoid('amber',(x,y-.045,z+.033),(.029,.031,.024),i,4,8)
    for x in (a,b):
        mesh.ellipsoid('roof-snow',(x,1.958,1.73),(.059,.021,.043),x,4,8)

def lit_windows(mesh,slug):
    if slug=='marinkina-tower': return
    specs=({'organic-culture':(.91,(-1.10,1.44),(.85,1.50)),
            'staro-golutvin':(1.97,(-1.45,-.58,.65,1.67),(.52,.96))})
    boundary,targets,height=specs[slug]
    for name,p,f in original_parts(slug):
        if name!='glass': continue
        verts, visible, matches=[],[],set()
        for group in connected_faces(p,f):
            q=p[group].reshape(-1,3)
            center=(q.max(axis=0)+q.min(axis=0))/2
            x,y,z=center
            target=min(targets,key=lambda val:abs(x-val))
            if z<boundary or z>boundary+.7 or not height[0]<y<height[1] or abs(target-x)>.19 or target in matches: continue
            fpts=p[group]
            norm=np.cross(fpts[:,1]-fpts[:,0],fpts[:,2]-fpts[:,0])
            qual=fpts[norm[:,2]>.5*np.linalg.norm(norm,axis=1)]
            if not len(qual): continue
            matches.add(target)
            for tri in qual:
                start=len(verts)
                verts.extend(tri+np.array((0,0,.006)))
                visible.append([start,start+1,start+2])
        mesh.mesh('window-light',verts,visible)

def add_winter_details(mesh, slug, details):
    for material, positions, faces in original_parts(slug):
        caps = details.caps.get(material, {})
        panes = dict(details.lit_panes) if material == 'glass' else {}
        if not (caps or panes):
            continue
        glass_vertices = []
        for index, group in enumerate(connected_faces(positions, faces)):
            if index in caps:
                roof_snow(mesh, positions[group], caps[index], index*1.62)
            if index not in panes:
                continue
            axis = panes[index]
            patch = positions[group]
            normals = np.cross(patch[:,1]-patch[:,0], patch[:,2]-patch[:,0])
            facing = normals[:,axis] > .7*np.linalg.norm(normals, axis=1)
            offset = np.eye(3)[axis] * .006
            glass_vertices.extend((patch[facing] + offset).reshape(-1,3))
        if glass_vertices:
            mesh.mesh('window-light', glass_vertices, np.arange(len(glass_vertices)).reshape(-1,3))
    for label, x, z, height, shape in details.trees:
        plant(mesh, label, bare_tree, x, z, height, **shape)
    for label, x, z, height, radius, phase, shape in details.firs:
        plant(mesh, label, fir, x, z, height, radius, phase, **shape)
    for i, args in enumerate(details.banks):
        bank(mesh, *args, i*1.14)
    for i, (center, size) in enumerate(details.settled_snow):
        mesh.ellipsoid('ground-snow', center, size, i, 6, 16)


STOCK_WALKWAYS = {
    'marinkina-tower': ('03 · warm limestone', range(26, 30)),
    'staro-golutvin': ('stone', range(189, 196)),
}


def add_walkway(mesh, slug):
    # Both paths use the same beveled stone profile.
    finish, replaced = STOCK_WALKWAYS['staro-golutvin']
    for name, positions, faces in original_parts('staro-golutvin'):
        if name == finish:
            slab = positions[list(connected_faces(positions, faces))[replaced.start]]
            break
    points, indices = np.unique(slab.reshape(-1, 3).round(5), axis=0, return_inverse=True)
    mid = (points.min(axis=0) + points.max(axis=0)) / 2
    points[:, [0, 2]] -= mid[[0, 2]]
    faces = indices.reshape(-1, 3)
    if slug == 'marinkina-tower':
        points[:, 0] *= 1.52
        for z in (1.655, 1.365, 1.074):
            mesh.mesh('path-stone', points + (-1.13, 0, z), faces)
        return

    # The arch is centered at x=0 and the church threshold at x=.30.
    points[:, 0] *= 1.07
    points[:, 2] *= 1.19
    for tile_center in np.linspace(3.025, .756, 8)[1:]:
        # Bend the slab along the same centerline across its full length.
        # Adjacent edges follow parallel cross sections through the curve.
        z = tile_center + points[:, 2]
        t = np.clip((2.12 - z) / 1.39, 0, 1)
        x = .30 * t * t * (3 - 2 * t)
        slope = -.30 * 6 * t * (1 - t) / 1.39
        diagonal = np.arctan(slope)
        placed = points.copy()
        placed[:, 0] = x + points[:, 0] * np.cos(diagonal)
        placed[:, 2] = z - points[:, 0] * np.sin(diagonal)
        mesh.mesh('path-stone', placed, faces)


def regular_original_part(slug, name, positions, faces):
    if slug in STOCK_WALKWAYS:
        finish, replaced = STOCK_WALKWAYS[slug]
        if name == finish:
            return np.concatenate([group for i, group in enumerate(connected_faces(positions, faces))
                                   if i not in replaced])
    return faces


def build_scene(slug):
    mesh=WinterMesh()
    if slug in SCENES:
        add_winter_details(mesh, slug, SCENES[slug])
        return mesh
    for name,p,f in original_parts(slug):
        if 'roof' in name:
            for i,group in enumerate(connected_faces(p,f)):
                q=p[group].reshape(-1,3)
                spire=slug=='marinkina-tower' and q[:,1].min()>6
                collar=slug=='staro-golutvin' and q[:,1].min()>3.5
                depth=.116 if spire else .067 if collar else .103
                roof_snow(mesh,p[group],depth,i*1.62)
    if slug=='marinkina-tower':
        plant(mesh,'front fir',fir,-2.61,1.62,1.36,.32,.56,decorated=True)
        plant(mesh,'west fir',fir,-2.94,.76,.76,.16,1.48)
        plant(mesh,'front tree',bare_tree,2.44,1.27,1.28,rotate=.28,compact=.90,snow=.071,full=True)
        plant(mesh,'front shrub',bare_tree,1.46,1.40,.56,rotate=1.3,compact=1.04,snow=.080,full=True)
        plant(mesh,'back shrub',bare_tree,-2.92,-1.06,.62,rotate=-1.05,compact=.65,snow=.062,full=True)
        lantern(mesh,-1.91,1.83,.89)
        lantern(mesh,-.57,1.83,.89)
        banks=[(-2.39,1.47,.62,.40,.16),(-2.9,-1.74,.23,.33,.15),
               (.15,.45,.62,.25,.13),(2.66,-1.70,.47,.29,.12),
               (2.42,1.77,.57,.30,.15),(1.27,1.42,.37,.31,.11),
               (-.29,1.93,.36,.19,.078)]
    elif slug=='organic-culture':
        plant(mesh,'side tree',bare_tree,3.44,.45,1.57,rotate=-.15,compact=.90,snow=.062,full=True)
        # The stock planter is kept. Its new stems start inside the soil.
        plant(mesh,'planter shrub',bare_tree,3.22,1.33,.45,base=.514,rotate=1.1,compact=.79,snow=.085,full=True)
        entrance_lights(mesh)
        banks=[(-3.39,1.98,.44,.28,.12),(-2.41,1.92,.40,.28,.086),
               (-1.18,1.23,.57,.20,.09),(.38,1.27,.68,.21,.115),
               (1.72,1.36,.44,.24,.14),(3.43,.93,.44,.39,.166),
               (3.31,1.69,.55,.44,.17),(3.48,-1.48,.46,.31,.115),(-3.23,-1.89,.59,.22,.115)]
    else:
        plant(mesh,'courtyard fir',fir,2.65,.74,1.23,.28,.79)
        plant(mesh,'outside west fir',fir,-3.84,-.45,1.02,.18,1.70)
        plant(mesh,'front fir',fir,-2.84,2.98,.86,.19,2.8)
        plant(mesh,'courtyard birch',bare_tree,2.73,1.36,.99,rotate=.42,compact=.70,snow=.052)
        plant(mesh,'rear tree',bare_tree,-2.88,-1.17,1.12,rotate=-.56,compact=.73,snow=.069,full=True)
        lantern(mesh,-.44,2.95,.53)
        lantern(mesh,.44,2.95,.53)
        banks=[(-3.31,2.93,.64,.20,.125),(-1.74,2.95,.52,.21,.106),(.91,2.96,.29,.18,.085),
               (2.13,2.98,.68,.20,.15),(3.63,2.03,.31,.44,.128),
               (2.97,.91,.48,.28,.105),(-1.27,-1.40,.53,.27,.11),
               (-2.96,-.40,.61,.41,.13),(3.54,-2.48,.37,.42,.13),(.98,.90,.36,.18,.084)]
    for i,args in enumerate(banks): bank(mesh,*args,i*1.14)
    if slug in STOCK_WALKWAYS:
        add_walkway(mesh, slug)
    lit_windows(mesh,slug)
    return mesh

def pbr(name,hex_color,roughness,metallic=0,emission=None):
    rgb=[int(hex_color[i:i+2],16)/255 for i in (0,2,4)]
    linear=[v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in rgb]
    material={'name':name,'pbrMetallicRoughness':{'baseColorFactor':linear+[1],'roughnessFactor':roughness,'metallicFactor':metallic}}
    if emission: material['emissiveFactor']=emission
    if name in ('roof-snow','branch-snow'): material['doubleSided']=True
    return material

materials={
 'roof-snow':pbr('roof-snow','f0f3f5',.86),
 'branch-snow':pbr('branch-snow','eef3f6',.91),
 'ground-snow':pbr('ground-snow','eaf1f5',.93),
 'evergreen':pbr('evergreen','507770',.83),
 'bark':pbr('bark','77605b',.92),
 'iron':pbr('iron','4a535b',.57,.14),
 'amber':pbr('amber','f6b765',.53,emission=[.92,.31,.065]),
 'window-light':pbr('window-light','e1ad76',.63,emission=[.43,.18,.054]),
 'path-stone':pbr('path-stone','aeb2b0',.90),
}

# Only these disconnected summer trunks are replaced. Keep the museum planter.
SUMMER_TRUNKS={
    'marinkina-tower': [(2.52,1.18)],
    'organic-culture': [],
    'staro-golutvin': [(2.78,1.50),(-2.92,-1.35)],
}

def winter_original_part(slug,name,positions,faces):
    if slug in SCENES:
        vegetation = name in ('leaves', 'light_leaf')
        removed = SCENES[slug].summer_parts.get(name)
        if not (vegetation or removed):
            return faces
        if removed is None:
            return faces[:0]
        if not removed:
            return faces
        kept = [group for index, group in enumerate(connected_faces(positions, faces)) if index not in removed]
        return np.concatenate(kept) if kept else faces[:0]
    faces=regular_original_part(slug,name,positions,faces)
    if any(word in name for word in ('foliage','leaves')):
        return np.empty((0,3),dtype=faces.dtype)
    if name not in ('wood','06 · soft timber') or not SUMMER_TRUNKS[slug]:
        return faces
    kept=[]
    removed=[]
    for group in connected_faces(positions,faces):
        q=positions[group].reshape(-1,3)
        low,high=q.min(axis=0),q.max(axis=0)
        x,_,z=(low+high)/2
        if low[1]<.24 and .60<high[1]<.9 and (high-low)[[0,2]].max()<.18 and any(
                abs(x-a)<.02 and abs(z-b)<.02 for a,b in SUMMER_TRUNKS[slug]):
            removed.append(group)
        else:
            kept.append(group)
    assert len(removed)==len(SUMMER_TRUNKS[slug]),(slug,'seasonal trunk count')
    return np.concatenate(kept)

def export(slug,scene,target,winter=True):
    doc,original=chunks(slug)
    binary=bytearray(original)
    def write(array,component,kind,target,with_bounds=False):
        binary.extend(b'\0'*(-len(binary)%4))
        start=len(binary)
        data=array.tobytes()
        binary.extend(data)
        view=len(doc['bufferViews'])
        doc['bufferViews'].append({'buffer':0,'byteOffset':start,'byteLength':len(data),'target':target})
        ref={'bufferView':view,'componentType':component,'count':len(array),'type':kind}
        if with_bounds:
            ref['min']=array.min(axis=0).tolist()
            ref['max']=array.max(axis=0).tolist()
        doc['accessors'].append(ref)
        return len(doc['accessors'])-1
    existing=[]
    refs=doc['meshes'][0]['primitives']
    filter_parts = winter_original_part if winter else regular_original_part
    for original_part,(name,positions,faces) in zip(refs,original_parts(slug)):
        kept=filter_parts(slug,name,positions,faces)
        if not len(kept): continue
        if len(kept)!=len(faces):
            original_part['indices']=write(kept.reshape(-1).astype('<u2'),5123,'SCALAR',34963)
        existing.append(original_part)
    doc['meshes'][0]['primitives']=existing
    total=0
    for kind,parts in scene.parts.items():
        vert=[];nor=[];indices=[];offset=0
        for p,n,f in parts:
            vert.append(p);nor.append(n);indices.append(f+offset);offset+=len(p)
        positions=np.concatenate(vert).astype('<f4')
        normals=np.concatenate(nor).astype('<f4')
        ix=np.concatenate(indices).reshape(-1)
        kind_id=len(doc['materials'])
        doc['materials'].append(materials[kind])
        shape={'attributes':{'POSITION':write(positions,5126,'VEC3',34962,True),
                             'NORMAL':write(normals,5126,'VEC3',34962)},
               'indices':write(ix.astype('<u2' if offset<=65535 else '<u4'),5123 if offset<=65535 else 5125,'SCALAR',34963),
               'material':kind_id}
        doc['meshes'][0]['primitives'].append(shape)
        total+=len(ix)//3
    # Exclude unused summer materials so the viewer only sees active finishes.
    primitives=doc['meshes'][0]['primitives']
    used=sorted({part['material'] for part in primitives})
    remap={old:new for new,old in enumerate(used)}
    doc['materials']=[doc['materials'][i] for i in used]
    for part in primitives:
        part['material']=remap[part['material']]
    assert binary[:len(original)]==original
    binary.extend(b'\0'*(-len(binary)%4))
    doc['buffers'][0]['byteLength']=len(binary)
    header=json.dumps(doc,separators=(',',':'),ensure_ascii=False).encode()
    header+=b' '*(-len(header)%4)
    contents=struct.pack('<4sIIII',b'glTF',2,28+len(header)+len(binary),len(header),0x4e4f534a)+header+struct.pack('<II',len(binary),0x004e4942)+binary
    target.write_bytes(contents)
    print(target.name,len(contents),'bytes; added',total,'triangles')

if __name__ == '__main__':
    import argparse
    parser = argparse.ArgumentParser(description='Build seasonal GLBs from preserved originals.')
    root = Path(__file__).resolve().parents[2]
    parser.add_argument('--output', type=Path, default=root / 'frontend' / 'winter-collection' / 'assets')
    parser.add_argument('--regular-output', type=Path,
                        default=root / 'artifacts' / '3d' / 'staro-golutvin' / 'staro-golutvin-regular.glb')
    parser.add_argument('--tower-output', type=Path,
                        default=root / 'artifacts' / '3d' / 'marinkina-tower-v2' / 'marinkina-tower-regular.glb')
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    for name in slugs:
        export(name, build_scene(name), args.output / f'{name}-winter.glb')
    for slug, target in (('staro-golutvin', args.regular_output), ('marinkina-tower', args.tower_output)):
        target.parent.mkdir(parents=True, exist_ok=True)
        regular = WinterMesh()
        add_walkway(regular, slug)
        export(slug, regular, target, winter=False)
