# Mustang (Ddiaz Design, CC BY-NC-SA 4.0) e Charger (Emmanual Robinson Jr., CC BY 4.0)
# uso: blender -b -P tools/muscle.py
import bpy,bmesh
from mathutils import Vector,Matrix
def bb(vs):return Vector([min(v[i] for v in vs) for i in range(3)]),Vector([max(v[i] for v in vs) for i in range(3)])
def car(name,wb,a,paint=None):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=f'tools/source/{name}.glb')
    dg=bpy.context.evaluated_depsgraph_get();src=[o for o in bpy.data.objects if o.type=='MESH' and o.name!='Icosphere']
    meshes=[]
    for o in src:
        me=bpy.data.meshes.new_from_object(o.evaluated_get(dg));me.transform(o.matrix_world)
        chain=[];p=o
        while p:chain.append(p.name);p=p.parent
        groups=[g.name for g in o.vertex_groups]
        meshes.append((me,' '.join(chain+groups)))
    for o in list(bpy.data.objects):bpy.data.objects.remove(o)
    lo,hi=bb([v.co for me,_ in meshes for v in me.vertices]);xm=(lo.x+hi.x)/2;half=(hi.x-lo.x)/2
    keys={'Front L':'wheel_fl','Front R':'wheel_fr','Rear L':'wheel_rl','Rear R':'wheel_rr'}
    hubs={}
    if name=='mustang':
        for me,label in meshes:
            for k,v in keys.items():
                if '3DWheel '+k in label:
                    p,q=bb([x.co for x in me.vertices]);hubs[v]=(p+q)/2;R=(q.z-p.z)/2
    else: # pontos que tocam o chão marcam os quatro pneus
        low=[v.co for me,_ in meshes for v in me.vertices if v.co.z<lo.z+(hi.z-lo.z)*.012 and abs(v.co.x-xm)>half*.45]
        ym=(min(v.y for v in low)+max(v.y for v in low))/2
        R=(hi.z-lo.z)*.245
        for v,(sx,sy) in {'wheel_fl':(1,-1),'wheel_fr':(-1,-1),'wheel_rl':(1,1),'wheel_rr':(-1,1)}.items():
            pts=[c for c in low if (c.x-xm)*sx>0 and (c.y-ym)*sy>0];p,q=bb(pts)
            hubs[v]=Vector(((p.x+q.x)/2,(p.y+q.y)/2,lo.z+R))
    front=(hubs['wheel_fl'].y+hubs['wheel_fr'].y)/2;rear=(hubs['wheel_rl'].y+hubs['wheel_rr'].y)/2
    S=wb/(rear-front);ym=(front+rear)/2;shift=(a-(wb-a))/2
    T=lambda v:Vector(((v.x-xm)*S,(v.y-ym)*S-shift,(v.z-lo.z)*S))
    groups={}
    for me,label in meshes:
        b=bmesh.new();b.from_mesh(me);bmesh.ops.remove_doubles(b,verts=b.verts,dist=(hi.y-lo.y)*2e-6);b.verts.ensure_lookup_table()
        lab={};named=next((v for k,v in keys.items() if '3DWheel '+k in label),None)
        if named:lab={v.index:named for v in b.verts}
        else:
            seen=set()
            for v0 in b.verts:
                if v0.index in seen:continue
                comp=[v0];seen.add(v0.index);i=0
                while i<len(comp):
                    for e in comp[i].link_edges:
                        w=e.other_vert(comp[i])
                        if w.index not in seen:seen.add(w.index);comp.append(w)
                    i+=1
                p,q=bb([v.co for v in comp]);c=(p+q)/2;d=q-p;part='body'
                if name=='charger':
                    for k,h in hubs.items():
                        if (c.x-xm)*(h.x-xm)>0 and abs(c.x-h.x)<half*.3 and abs(c.y-h.y)<R*.45 and abs(c.z-h.z)<R*.45 and d.y<R*2.45 and d.z<R*2.45 and abs(d.y-d.z)<R*.25:part=k
                for v in comp:lab[v.index]=part
        for part in set(lab.values()):
            c=b.copy();c.verts.ensure_lookup_table()
            bmesh.ops.delete(c,geom=[v for v in c.verts if lab[v.index]!=part],context='VERTS')
            if c.faces:
                m=me.copy();c.to_mesh(m);o=bpy.data.objects.new(part,m);bpy.context.collection.objects.link(o);groups.setdefault(part,[]).append(o)
            c.free()
        b.free()
    total=0;assert all(k in groups for k in hubs),list(groups)
    for part,l in groups.items():
        bpy.ops.object.select_all(action='DESELECT')
        for o in l:o.select_set(True)
        bpy.context.view_layer.objects.active=l[0]
        if len(l)>1:bpy.ops.object.join()
        o=bpy.context.object;o.name=part
        for v in o.data.vertices:v.co=T(v.co)
        # as normais originais não sobrevivem à solda e à redução: recalcula
        if o.data.has_custom_normals:bpy.ops.mesh.customdata_custom_splitnormals_clear()
        o.data.use_auto_smooth=True;o.data.auto_smooth_angle=.7
        tris=sum(len(p.vertices)-2 for p in o.data.polygons)
        limit=90000 if part=='body' else 7000
        if tris>limit:
            d=o.modifiers.new('d','DECIMATE');d.ratio=limit/tris;bpy.ops.object.modifier_apply(modifier='d')
        total+=min(tris,limit)
        if part!='body':
            p,q=bb([v.co for v in o.data.vertices]);c=(p+q)/2;o.data.transform(Matrix.Translation(-c));o.location=c
            print(name,part,[round(x,2) for x in c],'raio',round((q.z-p.z)/2,3))
    for m in bpy.data.materials:
        low=m.name.lower()
        if low=='red_glass':m.name='brakelight'
        elif 'windowa' in low or 'translucent_glass' in low:
            m.name='glass_'+name
            if m.use_nodes and 'Principled BSDF' in m.node_tree.nodes:m.node_tree.nodes['Principled BSDF'].inputs['Transmission Weight'].default_value=0
    for i in bpy.data.images:
        w,h=i.size
        if max(w,h)>512:k=512/max(w,h);i.scale(max(1,int(w*k)),max(1,int(h*k)));i.pack()
    body=bpy.data.objects['body']
    lamps=[('reverselight',.3,(.85,.87,.9))]+([] if 'brakelight' in bpy.data.materials else [('brakelight',.62,(.35,.004,.004))])
    for mn,x,col in lamps:
        m=bpy.data.materials.new(mn);m.use_nodes=True;m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(*col,1)
        for s in(-x,x):
            hit=body.ray_cast(Vector((s,5,.72)),Vector((0,-1,0)))
            if hit[0]:
                bpy.ops.mesh.primitive_cube_add(size=1,location=(s,hit[1].y+.004,.72));c=bpy.context.object;c.scale=(.16,.02,.06);c.name='lamp';c.data.materials.append(m)
    print(name,'TRIS',total)
    bpy.ops.export_scene.gltf(filepath=f'public/models/{name}.glb',export_apply=True,export_animations=False,export_skins=False)
    bpy.context.scene.render.engine='CYCLES';sc=bpy.context.scene;sc.cycles.samples=16;sc.cycles.use_denoising=False;sc.render.resolution_x=600;sc.render.resolution_y=340
    sc.world=bpy.data.worlds.new('w');sc.world.use_nodes=True;sc.world.node_tree.nodes['Background'].inputs[0].default_value=(.6,.65,.75,1)
    for o in bpy.data.objects:
        if o.name.startswith('wheel_'):o.location.x*=1.5 # afasta as rodas só na prévia
    cam=bpy.data.objects.new('c',bpy.data.cameras.new('c'));sc.collection.objects.link(cam);sc.camera=cam
    cam.location=(7,-7,3.4);cam.rotation_euler=(Vector((0,0,.6))-cam.location).to_track_quat('-Z','Y').to_euler()
    sc.render.filepath=f'/tmp/{name}_split.png';bpy.ops.render.render(write_still=True)
car('mustang',2.573,1.11)
car('charger',2.972,1.28)
