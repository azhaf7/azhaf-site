"""Models the hero stickers and the desk, and exports dist/models/props.glb, desk.glb and hobbies.glb. Run: blender -b --python blender/props.py"""
import bpy, bmesh, math, os, random
from mathutils import Vector, noise
HERE = os.path.dirname(os.path.abspath(__file__)); R = random.Random(3)
def mat(name, c, rough=.5, metal=0, bump=0, scale=60, emit=0, coat=0):
    m = bpy.data.materials.new(name); m["hex"] = "%02x%02x%02x" % c; m.use_nodes = True; n = m.node_tree; b = n.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*[((v/255)**2.2) for v in c], 1); b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal; b.inputs["Coat Weight"].default_value = coat
    if emit: b.inputs["Emission Color"].default_value = b.inputs["Base Color"].default_value; b.inputs["Emission Strength"].default_value = emit
    if bump:
        t = n.nodes.new("ShaderNodeTexNoise"); t.inputs["Scale"].default_value = scale; k = n.nodes.new("ShaderNodeBump"); k.inputs["Strength"].default_value = bump; k.inputs["Distance"].default_value = .02
        n.links.new(t.outputs[0], k.inputs["Height"]); n.links.new(k.outputs[0], b.inputs["Normal"])
    return m
def put(me, m, bevel=0, smooth=True):
    o = bpy.data.objects.new("o", me); bpy.context.collection.objects.link(o); me.materials.append(m)
    if bevel: b = o.modifiers.new("b", "BEVEL"); b.width = bevel; b.segments = 2
    if smooth: me.polygons.foreach_set("use_smooth", [True]*len(me.polygons)); w = o.modifiers.new("w", "WEIGHTED_NORMAL")
    return o
def box(m, c, s, bevel=.02, rot=(0,0,0)):
    me = bpy.data.meshes.new("b"); bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); [setattr(v, "co", Vector(a*b for a, b in zip(v.co, s))) for v in bm.verts]; bm.to_mesh(me)
    o = put(me, m, bevel); o.location = c; o.rotation_euler = rot; return o
def cyl(m, c, r, h, axis="Z", r2=None, bevel=.015, n=64):
    me = bpy.data.meshes.new("c"); bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r, radius2=r if r2 is None else r2, depth=h); bm.to_mesh(me)
    o = put(me, m, bevel); o.location = c; o.rotation_euler = dict(Z=(0,0,0), Y=(math.pi/2,0,0), X=(0,math.pi/2,0))[axis]; return o
def flat(m, outer, holes, depth, bevel=.02, loc=(0,0,0), rot=(math.pi/2,0,0)):
    cu = bpy.data.curves.new("f", "CURVE"); cu.dimensions = "2D"; cu.fill_mode = "BOTH"; cu.extrude = depth/2; cu.bevel_depth = bevel; cu.bevel_resolution = 0
    for pts in [outer]+holes: s = cu.splines.new("POLY"); s.points.add(len(pts)-1); [setattr(p, "co", (x, y, 0, 1)) for p, (x, y) in zip(s.points, pts)]; s.use_cyclic_u = True
    cu.materials.append(m); o = bpy.data.objects.new("f", cu); bpy.context.collection.objects.link(o); o.location = loc; o.rotation_euler = rot; return o
def tube(m, pts, r, cyclic=False):
    cu = bpy.data.curves.new("t", "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = r; cu.bevel_resolution = 4 if r > .03 else 0; cu.resolution_u = 6 if r > .03 else 2; s = cu.splines.new("NURBS"); s.points.add(len(pts)-1); [setattr(p, "co", (*q, 1)) for p, q in zip(s.points, pts)]; s.use_endpoint_u = True; s.use_cyclic_u = cyclic
    cu.materials.append(m); o = bpy.data.objects.new("t", cu); bpy.context.collection.objects.link(o); return o
def mesh(m, vs, fs, smooth=True, bevel=0): me = bpy.data.meshes.new("m"); me.from_pydata(vs, [], fs); return put(me, m, bevel, smooth)
ring = lambda x, y, r, n=40: [(x+r*math.cos(2*math.pi*i/n), y+r*math.sin(2*math.pi*i/n)) for i in range(n)]

def camera():
    lea, chrome, blk, glass, red = mat("l",(26,26,28),.55,bump=.9,scale=38), mat("c",(200,200,202),.28,1), mat("k",(16,16,17),.3,coat=.4), mat("g",(24,16,44),.03,.2,coat=1), mat("r",(190,40,36),.4)
    box(lea,(0,0,0),(3.4,.85,1.25),.12); box(chrome,(0,0,.86),(3.4,.87,.5),.1); box(chrome,(0,0,-.72),(3.4,.87,.22),.07)
    mesh(chrome,[(-.62,-.5,1.05),(.62,-.5,1.05),(.62,.4,1.05),(-.62,.4,1.05),(-.36,-.42,1.6),(.36,-.42,1.6),(.3,.3,1.6),(-.3,.3,1.6)],[(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7)],bevel=.06); box(blk,(0,-.52,1.24),(.62,.05,.2),.02)
    for x,r,h in ((-1.2,.3,.26),(1.05,.34,.22),(1.52,.15,.3)): cyl(chrome,(x,0,1.12+h/2),r,h,bevel=.03); cyl(blk,(x,0,1.12+h),r*.72,.05)
    for r,d,y,m in ((.86,.3,-.55,chrome),(.8,.34,-.82,blk),(.84,.24,-1.08,blk),(.78,.3,-1.32,blk),(.8,.08,-1.5,chrome)): cyl(m,(0,y,-.02),r,d,"Y",bevel=.03)
    for k in range(40): a=k*math.pi/20; box(blk,(.85*math.cos(a),-1.08,-.02+.85*math.sin(a)),(.06,.2,.05),.01,(0,-a,0))
    cyl(blk,(0,-1.54,-.02),.68,.06,"Y"); me=bpy.data.meshes.new("s"); bm=bmesh.new(); bmesh.ops.create_uvsphere(bm,u_segments=48,v_segments=24,radius=.58); bm.to_mesh(me); o=put(me,glass); o.scale=(1,.35,1); o.location=(0,-1.46,-.02)
    cyl(red,(-1.28,-.47,.42),.07,.05,"Y"); cyl(chrome,(1.3,-.47,.25),.12,.1,"Y")
def film():
    st, blk, strip = mat("s",(190,190,194),.3,1), mat("k",(20,20,22),.35), mat("f",(28,24,22),.22,coat=.6)
    holes=[ring(.92*math.cos(k*math.pi/3),.92*math.sin(k*math.pi/3),.36) for k in range(6)]+[ring(0,0,.12)]
    for y in (-.28,.28): flat(st,ring(0,0,1.6,96),holes,.05,.02,(0,y,0))
    cyl(strip,(0,0,0),1.42,.5,"Y"); cyl(st,(0,-.33,0),.3,.08,"Y"); cyl(blk,(0,-.38,0),.1,.05,"Y")
    P=[]; 
    for i in range(61): t=i/60; a=-.9; P.append((.88+t*2.1, .12*math.sin(t*6), -1.12-.62*math.sin(t*math.pi*1.15)*(1-t*.35)+t*.3))
    vs=[(x,y+s*.25,z) for x,y,z in P for s in (-1,1)]; o=mesh(strip,vs,[(2*i,2*i+1,2*i+3,2*i+2) for i in range(60)]); so=o.modifiers.new("s","SOLIDIFY"); so.thickness=.02
    w=mat("w",(235,232,224),.5)
    for i in range(1,60,2):
        for s in (-.2,.2): x,y,z=P[i]; q=Vector(P[i+1])-Vector(P[i-1]); box(w,(x,y+s,z),(.045,.05,.05),.005,(0,-math.atan2(q.z,q.x),0))
    pass
def laptop():
    al, key, scr = mat("a",(196,198,202),.32,1), mat("k",(24,24,26),.5), mat("s",(10,18,40),.12,coat=1)
    box(al,(0,0,0),(3.6,2.4,.13),.06); box(mat("b",(150,152,156),.4,1),(0,.3,.066),(3.1,1.12,.01),.01); box(mat("t",(178,180,184),.28,1),(0,-.76,.066),(1.2,.72,.012),.02)
    for r in range(5):
        n=13; [box(key,(-1.4+c*2.8/(n-1),.74-r*.21,.08),(.2,.17,.03),.012) for c in range(n) if not (r==4 and 3<c<9)]
    box(key,(0,-.1,.08),(1.05,.17,.03),.012)
    t=math.radians(108); d=Vector((0,-math.cos(t),math.sin(t))); n=Vector((0,-math.sin(t),-math.cos(t))); b=Vector((0,1.2,.06)); rx=(t-math.pi/2+math.pi/2*0,0,0)
    at=lambda x,h,f: b+Vector((x,0,0))+d*h+n*f; rot=(-(t-math.pi/2)*1+0,0,0)
    box(al,at(0,1.18,0),(3.6,.09,2.36),.05,rot); box(key,at(0,1.18,.048),(3.48,.012,2.24),.01,rot); box(scr,at(0,1.2,.056),(3.3,.012,2.06),.01,rot)
    C=[mat(f"c{i}",c,.4,emit=2.4) for i,c in enumerate(((86,170,255),(120,220,200),(240,180,110),(200,210,230)))]
    for r in range(17):
        x=-1.05+(r%5 in (1,2,3))*.16+(r%5==2)*.16
        for k in range(R.randint(2,5)):
            w=R.uniform(.12,.5)
            if x+w>1.5: break
            box(C[R.randrange(4)],at(x+w/2,2.1-r*.112,.066),(w,.006,.045),0,rot); x+=w+.07
    box(mat("p",(22,34,68),.4,emit=.8),at(-1.4,1.2,.064),(.4,.006,2.0),0,rot)
def padel():
    blk, grn, grip, ball = mat("k",(28,29,32),.4,bump=.25,scale=160,coat=.3), mat("g",(182,222,50),.4), mat("h",(18,18,19),.8,bump=.6,scale=80), mat("b",(214,232,60),.95,bump=1,scale=90)
    for s in (-1,1):
        e=bpy.data.objects.new("e",None); bpy.context.collection.objects.link(e); a0=len(bpy.data.objects); before=set(bpy.data.objects)
        head=[(.98*math.cos(t),1.75+1.12*math.sin(t)*(1 if math.sin(t)>0 else 1.05)) for t in [2*math.pi*i/56 for i in range(56)]]
        hs=[ring(x*.2+(y%2)*.1,1.75+y*.18,.055,9) for y in range(-4,5) for x in range(-4,5) if math.hypot(x*.2+(y%2)*.1,y*.18)<.74]
        flat(blk,head,hs,.26,.04); flat(mat("q",(0,0,0)),[(x*.9,1.75+(z-1.75)*.9) for x,z in head],[],.14,.0); rim=[(1.0*x/.98,0,z) for x,z in head]; tube(grn,rim+rim[:1],.07)
        for k in (-1,1): tube(blk,[(k*.62,0,.86),(k*.36,0,.45),(k*.13,0,.12)],.12)
        cyl(grip,(0,0,-.55),.17,1.5); [cyl(blk,(0,0,-1.2+i*.14),.178,.03,bevel=.01) for i in range(10)]; cyl(grn,(0,0,-1.32),.2,.08); cyl(grn,(0,0,.18),.19,.05)
        for o in set(bpy.data.objects)-before: o.parent=e
        e.rotation_euler=(0,-s*.62,0); e.location=(s*.42,s*.2,-.3)
    me=bpy.data.meshes.new("s"); bm=bmesh.new(); bmesh.ops.create_uvsphere(bm,u_segments=48,v_segments=24,radius=.42); bm.to_mesh(me); put(me,ball).location=(.1,-.6,-1.35)
    tube(mat("w",(245,246,238),.8),[(.1+.425*math.cos(t)*math.cos(.5*math.sin(2*t)),-.6-.425*math.sin(.5*math.sin(2*t)) if 0 else -.6+.425*math.sin(t)*math.cos(.55*math.sin(2*t)),-1.35+.425*math.sin(.55*math.sin(2*t))) for t in [2*math.pi*i/60 for i in range(60)]],.018,True)
def sketchbook():
    page, cover, pen, lead = mat("p",(238,228,204),.85,bump=.12,scale=200), mat("c",(58,38,28),.6,bump=.4), mat("y",(238,170,30),.35,coat=.5), mat("g",(52,50,50),.9)
    prof=lambda u: .34*(1-(1-u)**3)*(1-u*.55)+.03
    box(cover,(0,0,-.03),(4.5,3.1,.09),.04)
    for s in (-1,1):
        N=30
        for lay in range(4): k=lay*.03; vs=[(s*(i/N)*(2.16-k),y*(1.44),prof(i/N)-k*1.6) for i in range(N+1) for y in (-1,1)]; o=mesh(page,vs,[(2*i,2*i+1,2*i+3,2*i+2) for i in range(N)]); m=o.modifiers.new("s","SOLIDIFY"); m.thickness=.03
    P=lambda x,y: (x,y,prof(abs(x)/2.16)+.028)
    def ln(a,b,r=.017): tube(lead,[P(a[0]+(b[0]-a[0])*t/8+R.uniform(-.006,.006),a[1]+(b[1]-a[1])*t/8+R.uniform(-.006,.006)) for t in range(9)],r)
    x=.3
    for w,h in ((.3,.7),(.34,.9),(.28,.75),(.36,.85),(.3,.7)):
        b=-.55; ln((x,b),(x,b+h)); ln((x+w,b),(x+w,b+h)); ln((x,b+h),(x+w/2,b+h+.24)); ln((x+w/2,b+h+.24),(x+w,b+h)); 
        for r in range(3):
            for c in (.28,.7): q=(x+w*c-.03,b+.12+r*.22); ln(q,(q[0]+.07,q[1])); ln((q[0],q[1]),(q[0],q[1]+.12)); ln((q[0]+.07,q[1]),(q[0]+.07,q[1]+.12)); ln((q[0],q[1]+.12),(q[0]+.07,q[1]+.12))
        for i in range(7): ln((x+.02+i*.03,b+h),(x+w/2-.02+i*.01,b+h+.2-i*.02),.005)
        x+=w
    ln((.95,.3),(1.06,1.2)); ln((1.17,.3),(1.06,1.2)); [ln((.96+.012*i,.3+i*.13),(1.16-.012*i,.36+i*.13),.007) for i in range(6)]
    ln((.2,-.55),(2.0,-.55)); [ln((R.uniform(.25,.9),-.66-i*.07),(R.uniform(1.1,1.95),-.66-i*.07),.006) for i in range(8)]
    for i in range(9): ln((-1.8,.95-i*.2),(-1.8+R.uniform(.9,1.45),.95-i*.2),.009)
    c=Vector((-.45,-.25,.62)); d=Vector((.62,-.78,-.04)).normalized(); q=d.to_track_quat("Z","Y").to_euler()
    for m,z,r,h,r2 in ((pen,0,.085,1.7,None),(mat("w",(226,190,140),.7),.97,.085,.24,.03),(lead,1.12,.03,.07,.002),(mat("f",(190,190,190),.3,1),-.92,.09,.16,None),(mat("e",(214,110,110),.8),-1.05,.085,.12,None)): o=cyl(m,c+d*z,r,h,r2=r2,bevel=.004,n=6 if m is pen else 24); o.rotation_euler=q
    pass
def copenhagen():
    win, fr, trim, stone, door = mat("w",(70,90,110),.1,coat=1), mat("f",(240,236,226),.6), mat("t",(226,216,198),.7), mat("s",(120,112,104),.9,bump=.5,scale=20), mat("d",(34,64,54),.4)
    tile = mat("r",(188,84,44),.75,bump=.9,scale=14); brick = mat("b",(140,74,54),.9); leaf = mat("l",(70,104,44),.9,bump=.6,scale=9)
    x=-3.3
    for i,(w,h,c,gable) in enumerate(((1.55,2.5,(200,62,44),1),(1.65,2.6,(232,166,52),0),(1.45,2.75,(82,132,112),1),(1.95,2.45,(214,160,120),0))):
        m=mat(f"h{i}",c,.85,bump=.25,scale=30); cx=x+w/2; box(m,(cx,0,h/2),(w-.01,1.9,h),.01); box(stone,(cx,-.03,.1),(w,1.9,.2),.01); box(trim,(cx,-.02,h),(w+.02,1.98,.08),.02)
        if gable: g=1.05; mesh(m,[(x,-.95,h),(x+w,-.95,h),(cx,-.95,h+g),(x,.9,h),(x+w,.9,h),(cx,.9,h+g)],[(0,1,2),(5,4,3)],False); rf=[(x-.06,-1.03,h-.02),(cx,-1.03,h+g+.05),(x+w+.06,-1.03,h-.02),(x-.06,.95,h-.02),(cx,.95,h+g+.05),(x+w+.06,.95,h-.02)]; o=mesh(tile,rf,[(0,1,4,3),(1,2,5,4)],False)
        else: g=1.0; o=mesh(tile,[(x-.02,-1.05,h),(x+w+.02,-1.05,h),(x+w+.02,0,h+g),(x-.02,0,h+g),(x+w+.02,1.0,h),(x-.02,1.0,h)],[(0,1,2,3),(3,2,4,5)],False); mesh(m,[(x,-.95,h),(x,.95,h),(x,0,h+g-.05),(x+w,-.95,h),(x+w,.95,h),(x+w,0,h+g-.05)],[(0,2,1),(3,4,5)],False)
        so=o.modifiers.new("s","SOLIDIFY"); so.thickness=.07
        def pane(px,py,pz,pw=.24,ph=.4): box(fr,(px,py,pz),(pw+.08,.06,ph+.08),.008); [box(win,(px+a*pw*.26,py-.03,pz+b*ph*.26),(pw*.44,.02,ph*.44),.004) for a in (-1,1) for b in (-1,1)]
        n=3 if w<1.6 else 4 if w>1.8 else 3; di=R.randrange(n)
        for f in range(3):
            for k in range(n):
                px=x+w*(k+.5)/n
                if f==0 and k==di: box(door,(px,-.97,.42),(.3,.06,.68),.01); box(trim,(px,-.98,.8),(.4,.08,.06),.01)
                else: pane(px,-.96,.62+f*.78)
        if gable: pane(cx,-.96,h+.38,.24,.36)
        else:
            for k in (.3,.72): px=x+w*k; box(m,(px,-.6,h+.42),(.42,.7,.46),.01); pane(px,-.96,h+.42,.22,.32); mesh(tile,[(px-.27,-1.0,h+.63),(px+.27,-1.0,h+.63),(px,-1.0,h+.85),(px-.27,-.1,h+.63),(px+.27,-.1,h+.63),(px,-.1,h+.85)],[(0,1,2),(0,2,5,3),(1,4,5,2)],False)
        box(brick,(x+w*.5+(.0 if not gable else .3),.2,h+g+.05),(.26,.3,.6),.01); box(trim,(x+w*.5+(.0 if not gable else .3),.2,h+g+.36),(.32,.36,.06),.01); x+=w
    box(stone,(0,-.5,-.12),(6.9,3.0,.24),.03)
    for px in (-3.0,-1.5,.2,1.7,3.05):
        cyl(brick,(px,-1.35,.12),.13,.24,r2=.17); 
        for _ in range(9): me=bpy.data.meshes.new("s"); bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=2,radius=R.uniform(.09,.16)); [setattr(v,"co",v.co*(1+.6*noise.noise(v.co*14))) for v in bm.verts]; bm.to_mesh(me); put(me,leaf).location=(px+R.uniform(-.14,.14),-1.35+R.uniform(-.1,.1),.36+R.uniform(0,.26))
    pass
def mountains():
    N=190; peaks=((-2.35,.1,2.35,1.75),(.05,.3,3.5,2.05),(2.3,.0,2.5,1.6),(-3.6,-.2,1.15,1.2),(3.6,-.2,1.3,1.2),(-1.1,-.9,1.35,1.2),(1.3,-1.0,1.25,1.2)); vs=[]
    def h(x,y):
        wx=x+.32*noise.noise(Vector((x*1.1,y*1.1,1))); wy=y+.32*noise.noise(Vector((x*1.1,y*1.1,7))); z=max(p[2]*max(0,1-math.hypot(wx-p[0],(wy-p[1])*1.1)/p[3])**1.12 for p in peaks); r=0; a=1; f=1.1
        for _ in range(6): r+=a*(.5-abs(noise.noise(Vector((x*f,y*f,4.2)))))*2; a*=.5; f*=2.1
        return z*(.78+.2*r)+.1*r
    foot=lambda x,y: 1-math.hypot(x/(4.7+.25*noise.noise(Vector((x,y,3)))),(y+.3)/(2.3+.3*noise.noise(Vector((x*1.4,y,5)))))
    for j in range(N+1):
        for i in range(N+1): x=-4.9+9.8*i/N; y=-2.9+5.2*j/N; vs.append((x,y,h(x,y)*min(1,max(0,foot(x,y))*3)))
    V=[Vector(v) for v in vs]; F={"snow":[],"rock":[],"meadow":[]}
    for j in range(N):
        for i in range(N):
            f=(j*(N+1)+i,j*(N+1)+i+1,(j+1)*(N+1)+i+1,(j+1)*(N+1)+i); c=sum((V[k] for k in f),Vector())/4
            if foot(c.x,c.y)<0: continue
            up=(V[f[1]]-V[f[0]]).cross(V[f[3]]-V[f[0]]).normalized().z; n=noise.noise(c*1.8)
            F["snow" if c.z+n*.7>1.25 and up>.36+.1*n else "meadow" if c.z+n*.4<.62 else "rock"].append(f)
    for k,fs in F.items(): used=sorted({i for f in fs for i in f}); ix={v:i for i,v in enumerate(used)}; mesh(mat(k,dict(snow=(244,247,250),rock=(134,128,130),meadow=(104,142,66))[k]),[vs[i] for i in used],[tuple(ix[i] for i in f) for f in fs])

def desk():
    top, side, knob = mat("t",(214,170,120),.6), mat("s",(168,122,80),.7), mat("k",(60,52,48),.4)
    box(top,(0,0,-.18),(18,8.4,.36),.06); box(side,(0,-3.7,-1.05),(17,.3,1.4),.03)
    for x in (-5.5,0,5.5): box(top,(x,-3.9,-1.05),(4.9,.14,1.05),.05); cyl(knob,(x,-4.05,-1.05),.16,.2,"Y")
def lamp():
    shade, arm = mat("s",(214,70,48),.4), mat("a",(70,72,78),.4)
    cyl(shade,(0,0,.12),.85,.24,bevel=.05); tube(arm,[(0,0,.2),(0,0,.4),(-.55,0,2.6),(-.55,0,2.62)],.07); cyl(arm,(-.55,0,2.62),.16,.3,"Y"); tube(arm,[(-.55,0,2.62),(-.5,0,2.66),(1.0,0,4.3),(1.05,0,4.35)],.07); cyl(arm,(1.05,0,4.35),.14,.3,"Y")
    e=.5; o=cyl(shade,(1.05+.42*math.sin(e),0,4.35-.42*math.cos(e)),.95,.95,r2=.24,bevel=.02); o.rotation_euler=(0,-e,0); o=cyl(mat("b",(255,226,150),.3),(1.05+.9*math.sin(e),0,4.35-.9*math.cos(e)),.8,.02); o.rotation_euler=(0,-e,0)
def ink():   # a squat bottle of black ink with a quill standing in it
    glass, label, black, cork, vane, spine = mat("g",(38,40,48),.2), mat("l",(250,242,224),.8), mat("k",(16,15,18),.3), mat("c",(190,140,88),.8), mat("v",(248,242,230),.7), mat("s",(214,190,150),.6)
    box(glass,(0,0,.62),(1.7,1.4,1.2),.22); cyl(glass,(0,0,1.28),.62,.2,r2=.42,bevel=.03); cyl(glass,(0,0,1.45),.4,.26,bevel=.02); cyl(label,(0,0,1.57),.49,.12,bevel=.04); cyl(black,(0,0,1.635),.36,.02,bevel=0)
    box(label,(0,-.71,.6),(1.2,.04,.78),.01); flat(black,[(0,.27),(.1,.08),(.17,-.06),(.15,-.19),(0,-.26),(-.15,-.19),(-.17,-.06),(-.1,.08)],[],.03,.004,(0,-.75,.58))
    cyl(cork,(1.35,-.35,.2),.36,.4,r2=.3,bevel=.04); at=lambda t: Vector((.1+.75*t+.75*t*t,0,1.2+3.1*t-.35*t*t))
    tube(spine,[at(t/12) for t in range(13)],.045)
    n=30; side=lambda e:[(p.x+e*w*.95,p.z-e*w*.32-.0) for t in [.24+.76*k/n for k in range(n+1)] for p in [at(t)] for w in [(.44*math.sin(math.pi*min(1,((t-.24)/.76)**.7))**.6)*(1 if int((t-.24)/.76*n)%7 else .72)]]
    a,b=side(-1),side(1); flat(vane,a+b[1:-1][::-1],[],.05,.006)
def radio():   # switches the sound on
    body, grille, trim, dark = mat("b",(196,84,58),.4), mat("g",(247,236,212),.6), mat("t",(236,206,140),.3), mat("d",(38,40,48),.4)
    box(body,(0,0,1.05),(3.3,1.05,1.9),.24); [box(dark,(x,0,.06),(.4,.8,.12),.02) for x in (-1.1,1.1)]
    cyl(trim,(-.72,-.53,1.02),.74,.06,"Y",bevel=.02); cyl(dark,(-.72,-.57,1.02),.65,.04,"Y",bevel=0); [box(grille,(-.72,-.6,1.02+z),(2*math.sqrt(.4-z*z),.03,.05),0) for z in (-.48,-.32,-.16,0,.16,.32,.48)]
    box(grille,(.86,-.53,1.42),(1.16,.05,.5),.03); box(dark,(1.02,-.565,1.42),(.05,.03,.42),0); [box(dark,(.42+i*.22,-.565,1.3),(.025,.02,.12),0) for i in range(5)]
    for x in (.56,1.16): cyl(trim,(x,-.58,.68),.23,.16,"Y",bevel=.03); box(dark,(x,-.67,.76),(.04,.02,.14),0)
    tube(trim,[(-1.2,0,1.95),(-1.2,0,2.42),(1.2,0,2.42),(1.2,0,1.95)],.07); tube(trim,[(1.35,.3,1.95),(1.75,.3,2.9)],.035); cyl(trim,(1.75,.3,2.9),.08,.12)
def clipboard():   # the short version of the site: everything on one sheet
    board, paper, ink, metal = mat("b",(170,116,70),.7), mat("p",(252,246,232),.8), mat("k",(34,36,44),.6), mat("m",(200,196,186),.3,1)
    box(board,(0,0,.06),(2.5,3.3,.12),.05); box(paper,(0,-.1,.14),(2.2,2.9,.03),.005); box(metal,(0,1.46,.2),(1.1,.34,.14),.05); cyl(metal,(0,1.6,.24),.16,.12,bevel=.03)
    box(ink,(-.3,.94,.16),(1.4,.26,.02),0)
    for i in range(4): y=.42-i*.5; box(ink,(-.8,y,.16),(.34,.34,.02),0); box(ink,(.2,y+.09,.16),(1.3,.1,.02),0); box(ink,(.02,y-.1,.16),(.94,.06,.02),0)
def flaps():
    body, cell, ink = mat("b",(236,196,60),.4), mat("c",(34,36,42),.5), mat("w",(250,246,236),.5)
    box(body,(0,0,.8),(3.5,.9,1.5),.12); [box(cell,(x,.0,.03),(.4,.8,.08),.02) for x in (-1.2,1.2)]
    for i,ch in enumerate("JAVA"):
        x=-1.2+i*.8; box(cell,(x,-.45,.8),(.7,.08,1.08),.04)
        cu=bpy.data.curves.new("t","FONT"); cu.body=ch; cu.size=1.02; cu.align_x="CENTER"; cu.align_y="CENTER"; cu.extrude=.012; cu.offset=.018; cu.materials.append(ink); o=bpy.data.objects.new("t",cu); bpy.context.collection.objects.link(o); o.location=(x,-.5,.8); o.rotation_euler=(math.pi/2,0,0)
        box(cell,(x,-.51,.8),(.7,.03,.025),0)
def photo():   # an empty frame; the picture itself is added in scenes.js
    wood, back = mat("f",(196,92,58),.5), mat("k",(40,36,34),.8)
    for x in (-1.1,1.1): box(wood,(x,0,0),(.2,.18,2.95),.03)
    for z in (-1.375,1.375): box(wood,(0,0,z),(2.4,.18,.2),.03)
    box(back,(0,.03,0),(2.1,.05,2.6),0)
def letter():
    paper, line, stamp = mat("p",(248,240,222),.8), mat("l",(120,104,92),.8), mat("s",(206,58,44),.5)
    box(paper,(.18,.12,.03),(2.5,1.7,.05),.01,(0,0,.16)); box(paper,(0,0,.09),(2.5,1.7,.06),.01)
    for a,b in (((-1.22,.82),(0,-.12)),((1.22,.82),(0,-.12)),((-1.22,-.82),(-.28,.08)),((1.22,-.82),(.28,.08))): tube(line,[(a[0]+(b[0]-a[0])*t/4,a[1]+(b[1]-a[1])*t/4,.125) for t in range(5)],.014)
    cyl(stamp,(0,-.1,.15),.24,.07,bevel=.02)
def window():
    W,H=11,6.2; frame, wall, sky = mat("f",(244,238,224),.6), mat("w",(134,164,136),.9), mat("k",(178,212,238),1)
    flat(wall,[(-60,-30),(60,-30),(60,40),(-60,40)],[[(-W/2,0),(W/2,0),(W/2,H),(-W/2,H)]],.1,0); box(sky,(0,9,3),(40,.1,30),0)
    for x in (-W/2,W/2): box(frame,(x,-.1,H/2),(.34,.4,H+.34),.04)
    for x in (-W/6,W/6): box(frame,(x,-.05,H/2),(.16,.2,H),.02)
    for z in (0,H): box(frame,(0,-.1,z),(W+.34,.4,.34),.04)
    box(frame,(0,-.05,H*.68),(W,.2,.14),.02); box(frame,(0,-.4,-.24),(W+1,1.1,.16),.04)
def suitcase(leather):
    body, trim, metal = mat("b",leather,.6,bump=.4,scale=30), mat("s",(74,44,30),.6), mat("m",(214,186,120),.3,1)
    box(body,(0,0,1.8),(5.2,1.3,3.6),.16); box(trim,(0,0,1.8),(5.24,.1,3.64),.04)
    for x in (-2.02,2.02): box(trim,(x,0,1.8),(.3,1.36,3.66),.03); box(metal,(x,-.7,2.9),(.42,.06,.34),.03)
    for x in (-2.5,2.5):
        for z in (.12,3.48): box(metal,(x,-.5,z),(.34,.42,.36),.08)
    for x in (-.62,.62): box(metal,(x,0,3.68),(.2,.3,.16),.03)
    tube(trim,[(-.62,0,3.7),(-.6,0,4.1),(0,0,4.22),(.6,0,4.1),(.62,0,3.7)],.09)
def case0(): suitcase((182,104,58))
def case1(): suitcase((52,120,98))
def case2(): suitcase((232,176,74))
def tag():
    flat(mat("t",(250,242,224),.8),[(-1.07,.2),(-.85,.43),(1.07,.43),(1.07,-.43),(-.85,-.43),(-1.07,-.2)],[ring(-.87,0,.09,20)],.05,.012)

TONES=dict(case0=dict(b="mid",s="ink",m="paper"),case1=dict(b="dark",s="ink",m="paper"),case2=dict(b="light",s="ink",m="paper"),tag=dict(t="paper"),camera=dict(l="dark",c="paper",k="dark",g="ink",r="light"),film=dict(s="paper",k="dark",f="dark",w="paper"),laptop=dict(a="light",b="mid",t="paper",k="dark",s="ink",c="paper",p="dark"),
 padel=dict(q="ink",k="light",g="paper",h="dark",b="paper",w="ink"),sketchbook=dict(p="paper",c="dark",y="mid",g="ink",w="light",f="light",e="mid"),copenhagen=dict(w="ink",f="paper",t="paper",s="mid",d="ink",r="dark",b="mid",l="leaf",h0="mid",h1="paper",h2="dark",h3="light"),mountains=dict(snow="paper",rock="mid",meadow="leaf"),
 clipboard=dict(b="mid",p="paper",k="ink",m="light"),radio=dict(b="mid",g="paper",t="light",d="ink"),ink=dict(g="dark",l="paper",k="ink",c="mid",v="paper",s="mid"),desk=dict(t="paper",s="light",k="dark"),lamp=dict(s="mid",a="paper",b="paper"),flaps=dict(b="light",c="ink",w="paper"),photo=dict(f="light",k="ink"),letter=dict(p="paper",l="ink",s="dark"),window=dict(f="paper",w="ink",k="paper"))
def build(file, names):
    bpy.ops.wm.read_factory_settings(use_empty=True); done=[]
    for name in names:
        tones=TONES[name]
        before=set(bpy.data.objects); globals()[name](); obs=[o for o in bpy.data.objects if o not in before]; dg=bpy.context.evaluated_depsgraph_get(); bpy.context.view_layer.update(); root=bpy.data.objects.new(name,None); by={}
        for o in obs:
            if o.type=="EMPTY": continue
            me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); me.transform(o.evaluated_get(dg).matrix_world); n=o.data.materials[0].name.split(".")[0]; by.setdefault((tones.get(n) or tones[n[0]])+"-"+o.data.materials[0]["hex"],[]).append(me)   # tone-colour
        for o in obs: bpy.data.objects.remove(o)
        pts=[v.co for ms in by.values() for m in ms for v in m.vertices]; lo=Vector(min(p[i] for p in pts) for i in range(3)); hi=Vector(max(p[i] for p in pts) for i in range(3)); mid=(lo+hi)/2; done.append((root,by,mid,name))
    for m in list(bpy.data.materials): m.name="x"
    for root,by,mid,name in done:
        bpy.context.collection.objects.link(root)
        for tone,ms in by.items():
            bm=bmesh.new(); [bm.from_mesh(m) for m in ms]; me=bpy.data.meshes.new(name+"-"+tone); bmesh.ops.translate(bm,verts=bm.verts,vec=-mid); [setattr(f,"material_index",0) for f in bm.faces]; bm.to_mesh(me); me.materials.append(bpy.data.materials.get(tone) or bpy.data.materials.new(tone)); o=bpy.data.objects.new(name+"-"+tone,me); o.parent=root; bpy.context.collection.objects.link(o)
        print("PROP",name,sum(len(m.polygons) for ms in by.values() for m in ms))
    p=os.path.join(HERE,"..","dist","models",file+".glb"); bpy.ops.export_scene.gltf(filepath=p,export_format="GLB",export_texcoords=False,export_animations=False); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE,file+".blend")); print("BUILT",file,os.path.getsize(p)//1024,"KB")
build("props", ("camera","film","laptop","padel","sketchbook","copenhagen","mountains"))
build("desk", ("camera","laptop","sketchbook","copenhagen","desk","lamp","ink","radio","clipboard","flaps","photo","letter","window","padel"))
build("hobbies", ("camera","sketchbook","padel","film"))
build("cases", ("case0","case1","case2","tag"))
