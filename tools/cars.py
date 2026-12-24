import bpy,bmesh,math,sys
from mathutils import Vector
P=lambda x,y,z:(x,-z,y)   # coords do jogo (y cima, z frente) -> Blender
def mat(n,col,metal=0,rough=.5,alpha=1,emit=0,coat=0):
    m=bpy.data.materials.new(n);m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF'].inputs
    b['Base Color'].default_value=(*col,1);b['Metallic'].default_value=metal;b['Roughness'].default_value=rough
    b['Coat Weight'].default_value=coat
    if alpha<1:b['Alpha'].default_value=alpha;m.blend_method='BLEND'
    if emit:b['Emission Color'].default_value=(*col,1);b['Emission Strength'].default_value=emit
    return m
def obj(n,verts,faces,m,sub=0,parent=None):
    me=bpy.data.meshes.new(n);me.from_pydata([P(*v) for v in verts],[],faces);me.materials.append(m)
    b=bmesh.new();b.from_mesh(me);bmesh.ops.recalc_face_normals(b,faces=b.faces);b.to_mesh(me);b.free()
    for f in me.polygons:f.use_smooth=True
    o=bpy.data.objects.new(n,me);bpy.context.collection.objects.link(o);o.parent=parent
    if sub:
        s=o.modifiers.new('s','SUBSURF');s.levels=s.render_levels=sub
    return o
def box(n,c,s,m,bev=.02,parent=None,rx=0):
    v=[(dx*s[0]/2,dy*s[1]/2,dz*s[2]/2) for dx in(-1,1) for dy in(-1,1) for dz in(-1,1)]
    f=[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]
    o=obj(n,v,f,m,parent=parent);o.location=P(*c);o.rotation_euler.x=rx
    if bev:
        b=o.modifiers.new('b','BEVEL');b.width=bev;b.segments=3
    return o
def car(name,color,S,roof,wing):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    paint=mat('paint',color,.75,.28,coat=1);dark=mat('trim',(.012,.012,.014),0,.55);glass=mat('glass',(.05,.08,.1),0,.05,.28)
    lamp=mat('headlight',(.9,.95,1),0,.1,emit=2);tail=mat('brakelight',(.35,.004,.008),0,.2,emit=1)
    leather=mat('leather',(.035,.03,.032),0,.75);chrome=mat('chrome',(.7,.72,.75),1,.22);rubber=mat('rubber',(.008,.008,.009),0,.92)
    # carroceria: seções transversais (z, meia largura, base, cintura)
    V=[];F=[];K=10
    for z,w,lo,hi in S:
        half=[(w*.5,lo),(w*.93,lo+.02),(w,lo+.17),(w*.99,(lo+hi)/2+.08),(w*.9,hi),(w*.7,hi+.025)]
        sec=[(0,lo)]+half+[(0,hi+.045)]+[(-x,y) for x,y in half[::-1]]
        V+=[(x,y,z) for x,y in sec]
    n=14
    for i in range(len(S)-1):
        for j in range(n):
            cabin=S[i][0]>=-1.0 and S[i+1][0]<=.75 and 5<=j<=8
            if not cabin:F.append((i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j))
    F+=[tuple(range(n)),tuple(range((len(S)-1)*n,len(S)*n))]
    body=obj('body',V,F,paint,sub=2)
    # caixas de roda
    for z in(1.2 if name=='raijin' else 1.24,-1.46 if name=='raijin' else -1.31):
        bpy.ops.mesh.primitive_cylinder_add(vertices=40,radius=.385,depth=2.6,location=P(0,.32,z),rotation=(0,math.pi/2,0))
        c=bpy.context.object;c.hide_render=True;c.hide_viewport=False;c.name='cut';c.data.materials.append(dark)
        b=body.modifiers.new('a','BOOLEAN');b.object=c;b.operation='DIFFERENCE';b.solver='EXACT'
    # vidros, teto e colunas: roof=(z base diant., z teto diant., z teto tras., z base tras., altura)
    zf,rf,rr,zr,h=roof
    a=[(-.74,.87,zf),(.74,.87,zf),(.57,h,rf),(-.57,h,rf),(-.57,h,rr),(.57,h,rr),(.74,.9,zr),(-.74,.9,zr)]
    obj('windows',a,[(0,1,2,3),(4,5,6,7),(1,6,5,2),(0,3,4,7)],glass)
    obj('roof',[(x,y+.008,z) for x,y,z in a[2:6]],[(0,1,2,3)],paint)
    def bar(p,q,r=.028):
        cu=bpy.data.curves.new('p','CURVE');cu.dimensions='3D';cu.bevel_depth=r;s=cu.splines.new('POLY');s.points.add(1)
        for k,v in enumerate((p,q)):s.points[k].co=(*P(*v),1)
        o=bpy.data.objects.new('pillar',cu);bpy.context.collection.objects.link(o);cu.materials.append(paint)
    for i,j in[(0,3),(1,2),(5,6),(4,7),(2,3),(4,5),(3,4),(2,5)]:bar(a[i],a[j])
    for sx in(-1,1):
        bar((sx*.73,.88,-.35),(sx*.57,h,-.35))
        front=S[-1][0];back=S[0][0];ws=S[-2][1]
        box('lamp',(sx*.46,.62,front-.09),(.42,.11 if name=='raijin' else .15,.08),lamp,.035)
        box('tail',(sx*.56,.76,back+.015),(.4,.13,.05),tail,.03 if name=='raijin' else .06)
        box('mirror',(sx*.93,.96,zf-.15),(.2,.11,.13),paint,.05)
        box('skirt',(sx*.89,.27,-.08),(.06,.1,1.75),dark)
        bar((sx*.55,.9,back+.25),(sx*.62,wing,back+.17),.02)
        ex=box('exhaust',(sx*.45,.34,back+.02),(.14,.1,.12),chrome,.045)
    box('wing',(0,wing+.02,S[0][0]+.15),(1.62,.05,.3),paint,.02)
    box('intake',(0,.42,S[-1][0]-.015),(1.05,.19,.07),dark,.04)
    box('splitter',(0,.24,S[-1][0]-.2),(1.45,.05,.3),dark)
    white=mat('reverselight',(.9,.92,.95),0,.15,emit=1)
    nose=S[-1][0];rear=S[0][0]
    for sx in(-1,1):
        box('rev',(sx*.24,.62,rear+.005),(.14,.08,.05),white,.02)
        box('housing',(sx*.46,.62,nose-.105),(.47,.16 if name=='raijin' else .2,.07),dark,.05)
        box('duct',(sx*.6,.4,nose-.03),(.22,.13,.07),dark,.04)
        box('handle',(sx*.892,.78,-.42),(.02,.035,.16),chrome,.01)
        box('seam',(sx*.893,.57,.55),(.006,.5,.012),dark,0);box('seam2',(sx*.893,.57,-.72),(.006,.5,.012),dark,0)
    for i in range(4):box('grille',(0,.36+i*.035,nose+.025),(.9,.008,.015),chrome,0)
    box('plate',(0,.55,rear-.005),(.4,.12,.025),chrome,.008);box('diffuser',(0,.27,rear+.08),(1.2,.1,.16),dark,.03)
    # motor, visível sob o capô em câmera livre
    box('engine',(0,.62,1.35),(.45,.22,.75),chrome,.05)
    # interior (motorista à direita = x negativo)
    box('floor',(0,.32,-.15),(1.5,.04,1.8),dark)
    box('dash',(0,.83,.55),(1.5,.2,.36),leather,.07);box('binnacle',(-.4,.97,.5),(.48,.1,.2),dark,.045)
    box('console',(0,.52,-.05),(.22,.2,1.1),dark,.04);box('lever',(0,.7,.05),(.03,.18,.03),chrome);box('knob',(0,.8,.05),(.07,.07,.07),leather,.03)
    for sx in(-.4,.4):
        box('seat',(sx,.47,-.45),(.5,.14,.5),leather,.06);box('back',(sx,.78,-.75),(.5,.62,.14),leather,.07,rx=-.18)
        box('head',(sx,1.12,-.82),(.26,.17,.1),leather,.05)
        for k in(-1,1):box('bolster',(sx+k*.23,.78,-.7),(.08,.5,.14),leather,.035,rx=-.18)
    for sx in(-.76,.76):box('doorcard',(sx,.66,-.15),(.05,.42,1.5),leather)
    for i in range(3):box('pedal',(-.55+i*.14,.42,.55),(.08,.14,.03),chrome,.01)
    w,hh=.2,.075
    sc=obj('screen',[(-.4+w,.9-hh+.03,.385),(-.4-w,.9-hh+.03,.385),(-.4-w,.9+hh+.03,.385),(-.4+w,.9+hh+.03,.385)],[(0,1,2,3)],dark)
    uv=sc.data.uv_layers.new()
    for l,c in zip(sc.data.loops,[(0,0),(1,0),(1,1),(0,1)]):uv.data[l.index].uv=c
    st=bpy.data.objects.new('steering',None);bpy.context.collection.objects.link(st);st.location=P(-.4,.82,.2)
    bpy.ops.mesh.primitive_torus_add(major_radius=.17,minor_radius=.022,rotation=(math.pi/2,0,0))
    t=bpy.context.object;t.parent=st;t.data.materials.append(leather)
    for a0 in(0,math.pi,-math.pi/2):
        box('spoke',(math.cos(a0)*.085,math.sin(a0)*.085,0),(.17 if a0!=-math.pi/2 else .035,.035 if a0!=-math.pi/2 else .17,.025),chrome,.008,parent=st)
    # roda (eixo x, na origem; o jogo clona quatro)
    wh=bpy.data.objects.new('wheel',None);bpy.context.collection.objects.link(wh)
    def lathe(n,profile,m,seg=40):
        v=[(x,r*math.cos(2*math.pi*k/seg),r*math.sin(2*math.pi*k/seg)) for k in range(seg) for x,r in profile];q=len(profile)
        obj(n,v,[(k*q+j,k*q+j+1,((k+1)%seg)*q+j+1,((k+1)%seg)*q+j) for k in range(seg) for j in range(q-1)],m,parent=wh)
    lathe('tire',[(-.11,.23),(-.13,.27),(-.12,.31),(-.08,.325),(.08,.325),(.12,.31),(.13,.27),(.11,.23)],rubber)
    lathe('rim',[(-.11,.232),(.115,.232),(.125,.215),(.09,.2),(-.09,.2)],chrome)
    lathe('disc',[(-.02,.06),(-.02,.17),(0,.17),(0,.06)],mat('steel',(.18,.17,.16),1,.45))
    lathe('hub',[(.05,.07),(.09,.06),(.1,.001)],chrome)
    k=10 if name=='raijin' else 5
    for i in range(k):
        g=2*math.pi*i/k
        o=box('spoke',(.085,math.cos(g)*.125,math.sin(g)*.125),(.035,.17,.022 if name=='raijin' else .06),chrome,.008,parent=wh);o.rotation_euler.x=g
    for x in(-.06,0,.06):lathe('groove',[(x-.006,.326),(x+.006,.326)],dark)
    box('caliper',(.02,.04,-.15),(.06,.09,.11),mat('caliper',(.6,.02,.02),.4,.35),.02,parent=wh)
    bpy.ops.export_scene.gltf(filepath=f'public/models/{name}.glb',export_apply=True)
    if '--preview' in sys.argv:
        for o in bpy.data.objects:
            if o.name.startswith('cut'):o.hide_render=True
        wh.location=P(.82,.32,1.2 if name=='raijin' else 1.24);st
        sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.samples=40;sc.cycles.use_denoising=False;sc.render.resolution_x=800;sc.render.resolution_y=450
        cam=bpy.data.objects.new('c',bpy.data.cameras.new('c'));sc.collection.objects.link(cam);sc.camera=cam
        cam.location=P(5,2,4.6);cam.rotation_euler=(Vector(P(0,.6,0))-cam.location).to_track_quat('-Z','Y').to_euler()
        su=bpy.data.objects.new('s',bpy.data.lights.new('s','SUN'));sc.collection.objects.link(su);su.data.energy=4;su.rotation_euler=(.6,.4,.3)
        sc.world=bpy.data.worlds.new('w');sc.world.use_nodes=True;sc.world.node_tree.nodes['Background'].inputs[0].default_value=(.5,.6,.75,1)
        sc.render.filepath=f'/tmp/{name}.png';bpy.ops.render.render(write_still=True)
car('raijin',(.09,.015,.35),[(-2.25,.72,.34,.86),(-2.1,.84,.27,.93),(-1.46,.91,.27,.93),(-1.0,.88,.24,.88),(-.3,.86,.23,.86),(.75,.88,.23,.87),(1.2,.9,.25,.84),(1.9,.85,.25,.77),(2.2,.72,.3,.68)],(.85,.2,-.8,-1.35,1.36),1.2)
car('kaze',(.55,.02,.04),[(-2.2,.6,.38,.8),(-1.95,.84,.28,.91),(-1.31,.94,.26,.93),(-1.0,.9,.24,.87),(-.3,.86,.22,.83),(.75,.88,.22,.83),(1.24,.91,.24,.8),(1.9,.8,.26,.68),(2.25,.55,.32,.54)],(.95,.12,-.65,-1.55,1.3),1.08)
