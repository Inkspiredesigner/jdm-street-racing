# prepara o modelo de Lexyc16 (CC BY 4.0): blender -b -P tools/r34.py
import bpy,bmesh,math
from mathutils import Vector,Matrix
exec(open('tools/cars.py').read().split('def car(')[0])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath='tools/source/nissan_skyline_r34_gt-r.glb')
meshes=[o for o in bpy.data.objects if o.type=='MESH']
for o in meshes:
    mw=o.matrix_world.copy();o.parent=None;o.data.transform(mw);o.matrix_world=Matrix()
for o in [o for o in bpy.data.objects if o.type!='MESH']:bpy.data.objects.remove(o)
S=2.66/1.93; CX=1.766; YM=-0.785; Z0=0.265
def conv(v):return Vector(((v.x-CX)*S,(v.y-YM)*S+0.13,(v.z-Z0)*S))
W={'wheel_fl':(1,-1.75),'wheel_fr':(-1,-1.75),'wheel_rl':(1,0.18),'wheel_rr':(-1,0.18)}
parts={k:[] for k in W}
def keep(o,faces):
    b=bmesh.new();b.from_mesh(o.data);b.faces.ensure_lookup_table()
    bmesh.ops.delete(b,geom=[f for f in b.faces if f.index not in faces],context='FACES');b.to_mesh(o.data);b.free()
for o in meshes:
    me=o.data;par={}
    def find(a):
        while par.setdefault(a,a)!=a:par[a]=par[par[a]];a=par[a]
        return a
    key=[tuple(round(c,4) for c in v.co) for v in me.vertices]
    for p in me.polygons:
        for i in p.vertices:par[find(key[i])]=find(key[p.vertices[0]])
    comps={}
    for p in me.polygons:comps.setdefault(find(key[p.vertices[0]]),[]).append(p.index)
    groups={}
    for faces in comps.values():
        vs=[me.vertices[i].co for f in faces for i in me.polygons[f].vertices]
        lo=Vector([min(v[i] for v in vs) for i in range(3)]);hi=Vector([max(v[i] for v in vs) for i in range(3)]);c=(lo+hi)/2;d=hi-lo
        label='body'
        for k,(sx,wy) in W.items():
            if (c.x-CX)*sx>.35 and abs(c.y-wy)<.12 and abs(c.z-.5)<.12 and d.y<=.5 and d.z<=.5:label=k
        mat_=me.materials[0].name
        if label=='body' and mat_=='Material.011' and c.y>.8 and .6<c.z<.7 and abs(abs(c.x-CX)-.17)<.04:label='reverse'
        groups.setdefault(label,set()).update(faces)
    for label,faces in groups.items():
        n=o.copy();n.data=o.data.copy();bpy.context.collection.objects.link(n);keep(n,faces)
        for v in n.data.vertices:v.co=conv(v.co)
        if label in W:parts[label].append(n)
        elif label=='reverse':
            m=n.data.materials[0].copy();m.name='reverselight';n.data.materials[0]=m;n.name='reverse_lamp'
    bpy.data.objects.remove(o)
for m in bpy.data.materials:
    if m.name=='Material.009':m.name='brakelight'
    if m.name in('Material','Material.006'):
        m.name='glass_'+m.name
        m.node_tree.nodes['Principled BSDF'].inputs['Transmission Weight'].default_value=0
for name,(sx,wy) in W.items():
    assert parts[name],name
    bpy.ops.object.select_all(action='DESELECT')
    for p in parts[name]:p.select_set(True)
    bpy.context.view_layer.objects.active=parts[name][0];bpy.ops.object.join()
    o=bpy.context.object;o.name=name
    c=Vector((sum((v.co.x for v in o.data.vertices))/len(o.data.vertices),0,0))
    c=Vector(((min(v.co.x for v in o.data.vertices)+max(v.co.x for v in o.data.vertices))/2,(wy-YM)*S+.13,(.5-Z0)*S))
    o.data.transform(Matrix.Translation(-c));o.location=c
    print(name,'tris',sum(len(p.vertices)-2 for p in o.data.polygons),[round(x,3) for x in c])
# interior (o modelo original não tem): visível só na câmera do cockpit
before=set(bpy.data.objects)
dark=mat('trim',(.012,.012,.014),0,.55);leather=mat('leather',(.035,.03,.032),0,.75);chrome=mat('chrome',(.7,.72,.75),1,.3)
src=open('tools/cars.py').read();src=src[src.index('    # interior'):src.index('    # roda')]
exec('\n'.join(l[4:] for l in src.split('\n')))
root=bpy.data.objects.new('interior',None);bpy.context.collection.objects.link(root)
for o in set(bpy.data.objects)-before-{root}:
    if o.parent is None:o.parent=root
bpy.ops.export_scene.gltf(filepath='public/models/r34.glb',export_apply=True,export_extras=True)
