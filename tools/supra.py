# Supra de DRIVER-FIRE (CC BY 4.0): blender -b -P tools/supra.py
import bpy,bmesh
from mathutils import Vector,Matrix
import json,struct
def convert(src,dst):
    d=open(src,'rb').read();n=struct.unpack('<I',d[12:16])[0];j=json.loads(d[20:20+n]);rest=d[20+n:]
    for m in j['materials']:
        e=m.get('extensions',{}).pop('KHR_materials_pbrSpecularGlossiness',None)
        if not e:continue
        D=e.get('diffuseFactor',[1,1,1,1]);S=e.get('specularFactor',[1,1,1]);rough=max(.18,1-e.get('glossinessFactor',1))
        metal=max(D[:3])<.05 and max(S)>.1 # no fluxo especular, metal tem difuso preto e a cor no especular
        q={'baseColorFactor':(S+[1]) if metal else D,'metallicFactor':.85 if metal else 0,'roughnessFactor':rough}
        tex=e.get('specularGlossinessTexture') if metal else e.get('diffuseTexture')
        if tex:q['baseColorTexture']=tex
        if not metal and max(D[:3])<.01:q['baseColorFactor']=[max(.012,v) for v in S]+[D[3]];q.pop('baseColorTexture',None)
        if m.get('name')=='Paint':q.update(baseColorFactor=[.42,.015,.03,1],metallicFactor=.65,roughnessFactor=.3)
        print(m.get('name'),[round(v,2) for v in q['baseColorFactor']],'tex' if 'baseColorTexture' in q else '')
        m['pbrMetallicRoughness']=q
    for k in ('extensionsUsed','extensionsRequired'):
        if k in j:j[k]=[x for x in j[k] if x!='KHR_materials_pbrSpecularGlossiness']
    b=json.dumps(j).encode();b+=b' '*(-len(b)%4)
    open(dst,'wb').write(d[:8]+struct.pack('<I',20+len(b)+len(rest))+struct.pack('<II',len(b),0x4E4F534A)+b+rest)
convert('tools/source/supra.glb','/tmp/supra_pbr.glb')
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath='/tmp/supra_pbr.glb')
dg=bpy.context.evaluated_depsgraph_get();src=[o for o in bpy.data.objects if o.type=='MESH' and o.name!='Icosphere']
KEY={'Wheel Front L':'wheel_fl','Wheel Front R':'wheel_fr','Wheel Rear L':'wheel_rl','Wheel Rear R':'wheel_rr','Animate_SteeringWheel':'steering'}
groups={}
for o in src:
    me=bpy.data.meshes.new_from_object(o.evaluated_get(dg));me.transform(Matrix.Translation((0,.06,0))@o.matrix_world)
    names=[g.name for g in o.vertex_groups]
    lab=[]
    for v in o.data.vertices:
        n=names[max(v.groups,key=lambda w:w.weight).group] if v.groups else ''
        lab.append(next((val for k,val in KEY.items() if n.startswith(k)),'body'))
    for part in set(lab):
        m=me.copy();b=bmesh.new();b.from_mesh(m);b.verts.ensure_lookup_table()
        bmesh.ops.delete(b,geom=[v for v in b.verts if lab[v.index]!=part],context='VERTS');b.to_mesh(m);b.free()
        if m.polygons:
            n=bpy.data.objects.new(part,m);bpy.context.collection.objects.link(n);groups.setdefault(part,[]).append(n)
for o in [o for o in bpy.data.objects if o not in sum(groups.values(),[])]:bpy.data.objects.remove(o)
total=0
for part,l in groups.items():
    bpy.ops.object.select_all(action='DESELECT')
    for o in l:o.select_set(True)
    bpy.context.view_layer.objects.active=l[0]
    if len(l)>1:bpy.ops.object.join()
    o=bpy.context.object;o.name=part
    d=o.modifiers.new('d','DECIMATE');d.ratio=.5;bpy.ops.object.modifier_apply(modifier='d')
    total+=sum(len(p.vertices)-2 for p in o.data.polygons)
    if part!='body':
        cs=[v.co for v in o.data.vertices];c=Vector([(min(v[i] for v in cs)+max(v[i] for v in cs))/2 for i in range(3)])
        o.data.transform(Matrix.Translation(-c));o.location=c
for m in bpy.data.materials:
    if m.name=='GlassRed':m.name='brakelight'
    elif m.name=='GlassMtl':m.name='glass_supra'
for i in bpy.data.images:
    w,h=i.size
    if max(w,h)>512:k=512/max(w,h);i.scale(max(1,int(w*k)),max(1,int(h*k)));i.pack()
# lâmpadas de ré encostadas no para-choque traseiro
white=bpy.data.materials.new('reverselight');white.use_nodes=True
body=bpy.data.objects['body']
for x in(-.28,.28):
    hit=body.ray_cast(Vector((x,4,.55)),Vector((0,-1,0)))
    if hit[0]:
        bpy.ops.mesh.primitive_cube_add(size=1,location=(x,hit[1].y+.005,.55));c=bpy.context.object;c.scale=(.13,.02,.05);c.name='reverse_lamp';c.data.materials.append(white)
print('TRIS',total)
bpy.ops.export_scene.gltf(filepath='public/models/supra.glb',export_apply=True,export_extras=True,export_animations=False,export_skins=False)
