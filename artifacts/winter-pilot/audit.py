"""Audit roof coverage and the physical placement of vegetation."""
from itertools import combinations
from pathlib import Path
import runpy
import sys
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent))
build=runpy.run_path(str(Path(__file__).with_name('build.py')))
slugs=build['slugs']
parts=build['original_parts']
build_scene=build['build_scene']
winter_part=build['winter_original_part']
scenes=build['SCENES']

def tree(parts):
    positions,triangles=[],[]
    for pts,faces in parts:
        indices=faces+len(positions)
        triangles.extend(indices.tolist())
        positions.extend(pts.tolist())
    return BVHTree.FromPolygons(positions,triangles,all_triangles=True,epsilon=0)

failed=[]
for slug in slugs:
    scene=build_scene(slug)
    architecture=[]
    surfaces=[]
    for name,p,f in parts(slug):
        eligible=winter_part(slug,name,p,f)
        if len(eligible):
            surfaces.append((p,eligible))
            blockers=eligible[p[eligible][:,:,1].max(axis=1)>.272]
            if len(blockers):
                architecture.append((p,blockers))
    model=tree(surfaces)
    blockers=tree(architecture)
    vegetation=[]
    misses=[]
    intersections=[]
    for label,finishes in scene.trees:
        bark=finishes['bark']
        root=bark[0][0]
        x,_,z=(root.min(axis=0)+root.max(axis=0))/2
        y=root[:,1].min()
        foot,*_=model.ray_cast(Vector((x,y+.068,z)),Vector((0,-1,0)),.19)
        assert foot is not None and -.009<=foot.y-y<=.068,(slug,label,'unsupported root',float(y),foot)
        if 'fir' not in label:
            pieces=[tree([(p,f)]) for p,_,f in bark]
            seen={0}
            while True:
                attached={i for i,branch in enumerate(pieces) if i not in seen and any(
                    branch.overlap(pieces[parent]) for parent in seen)}
                if not attached: break
                seen.update(attached)
            assert len(seen)==len(pieces),(slug,label,'disconnected branch',sorted(set(range(len(pieces)))-seen))
        support=tree([(p,f) for p,_,f in finishes.get('evergreen',bark)])
        for finish in ('branch-snow','amber'):
            for index,(p,_,f) in enumerate(finishes.get(finish,[])):
                if not support.overlap(tree([(p,f)])):
                    raise AssertionError((slug,label,'unsupported detail',finish,index))
        plant=tree([(p,f) for items in finishes.values() for p,_,f in items])
        collision=blockers
        if y>.28:
            # A planted trunk starts inside soil or the raised surface.
            collision=tree([(p,f[p[f][:,:,1].max(axis=1)>foot.y+.006])
                            for p,f in architecture])
        overlapping=plant.overlap(collision)
        if overlapping: intersections.append((label,'architecture',len(overlapping)))
        vegetation.append((label,plant))
    for (a,tree_a),(b,tree_b) in combinations(vegetation,2):
        crossed=tree_a.overlap(tree_b)
        if crossed: intersections.append((a,b,len(crossed)))
    existing_roofs=tree(scene.roof_covers)
    snow=tree([(p,f) for p,_,f in scene.parts['roof-snow']])
    down=Vector((0,-1,0))
    count=0
    for i,(p,f) in enumerate(scene.roof_covers):
        part=tree([(p,f)])
        low,high=p[f].reshape(-1,3).min(axis=0),p[f].reshape(-1,3).max(axis=0)
        xs=np.linspace(low[0]+.015,high[0]-.015,41)
        zs=np.linspace(low[2]+.015,high[2]-.015,29)
        for x in xs:
            for z in zs:
                origin=Vector((x,9,z))
                target,*_=part.ray_cast(origin,down,9)
                visible,*_=existing_roofs.ray_cast(origin,down,9)
                if target is None or visible is None or visible.y-target.y>.004: continue
                actual,*_=snow.ray_cast(origin,down,9)
                covered=actual is not None and actual.y>visible.y+.008
                count+=1
                if not covered:
                    misses.append((i,round(float(x),3),round(float(z),3)))
    if slug in build['STOCK_WALKWAYS']:
        steps = scene.parts['path-stone']
        first, last = steps[0][0], steps[-1][0]
        if slug=='staro-golutvin':
            assert len(steps)==7
            assert abs(float((first[:,0].max()+first[:,0].min())/2))<.01 and 2.84<first[:,2].max()<2.88
            assert abs(float((last[:,0].max()+last[:,0].min())/2)-.30)<.01 and .60<last[:,2].min()<.623
        else:
            assert len(steps)==3
            assert abs(float((first[:,0].max()+first[:,0].min())/2)+1.13)<.01
            assert 1.77<first[:,2].max()<1.79 and .945<last[:,2].min()<.96
        slabs = [tree([(p,f)]) for p,_,f in steps]
        assert not any(a.overlap(b) for a,b in combinations(slabs,2)),(slug,'overlapping paving')
        walkway = tree([(p,f) for p,_,f in steps])
        clearance = walkway.overlap(blockers)
        assert not clearance,(slug,'path intersects building',len(clearance))
        for kind in ('ground-snow','iron'):
            clearance = walkway.overlap(tree([(p,f) for p,_,f in scene.parts[kind]]))
            assert not clearance,(slug,'path intersects',kind,len(clearance))
        regular = build['WinterMesh']()
        build['add_walkway'](regular, slug)
        for winter_slab,regular_slab in zip(steps,regular.parts['path-stone'],strict=True):
            assert all(np.array_equal(a,b) for a,b in zip(winter_slab,regular_slab,strict=True))
    if slug in scenes:
        for i,(p,_,f) in enumerate(scene.parts['ground-snow'][:len(scenes[slug].banks)]):
            overlaps=tree([(p,f)]).overlap(blockers)
            if overlaps:
                intersections.append(('bank',i,len(overlaps)))
    print(slug,'roof samples',count,'snow failures',len(misses),
          misses[:10],'intersections',intersections,flush=True)
    if misses or intersections or not count:
        failed.append(slug)

if failed:
    raise AssertionError(failed)
