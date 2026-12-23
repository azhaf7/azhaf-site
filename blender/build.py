"""Models every 3D scene on the site and exports it to dist/models.
Run: blender -b --python blender/build.py
Material names (paper, light, mid, dark, ink, leaf, field, sand) are tones; dist/scenes.js engraves them.
"""
import sys, bpy, math, os, random
from collections import defaultdict
from mathutils import Matrix, Vector, noise

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "dist", "models")
os.makedirs(OUT, exist_ok=True)
TONES = dict(paper=1, light=.82, mid=.55, dark=.3, ink=0, leaf=.5, field=.85, sand=.97, window=0, glow=0, bulb=1)   # the last three light up at night
geo = defaultdict(lambda: ([], []))   # (object, tone) -> verts, faces
origin = {}
obj = "static"
M = Matrix()
R = random.Random(7)

def add(tone, vs, fs):
    V, F = geo[(obj, tone)]
    n = len(V)
    V.extend((M @ Vector(v))[:] for v in vs)
    F.extend(tuple(i + n for i in f) for f in fs)

class at:
    """Nest a local transform: with at(x, y, z, rot): ..."""
    def __init__(s, x=0, y=0, z=0, r=0, k=1): s.m = Matrix.Translation((x, y, z)) @ Matrix.Rotation(r, 4, "Z") @ Matrix.Scale(k, 4)
    def __enter__(s):
        global M
        s.old = M; M = M @ s.m
    def __exit__(s, *a):
        global M
        M = s.old

class part:
    """Collect geometry into its own exported object, so the page can move it."""
    def __init__(s, name, at=(0, 0, 0)): s.n = name; origin[name] = at
    def __enter__(s):
        global obj, M
        s.old = obj, M; obj = s.n; M = Matrix()
    def __exit__(s, *a):
        global obj, M
        obj, M = s.old

QUADS = [(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
def box(t, x, y, z, w, d, h):
    """Box standing on z, centred on x/y."""
    a, b = w/2, d/2
    add(t, [(x-a,y-b,z),(x+a,y-b,z),(x+a,y+b,z),(x-a,y+b,z),(x-a,y-b,z+h),(x+a,y-b,z+h),(x+a,y+b,z+h),(x-a,y+b,z+h)], QUADS)
def beam(t, p, q, w):
    p, q = Vector(p), Vector(q); d = (q-p).normalized()
    s = d.cross(Vector((0,0,1)) if abs(d.z) < .99 else Vector((0,1,0))).normalized()*w/2; u = d.cross(s).normalized()*w/2
    add(t, [p-s-u,p+s-u,p+s+u,p-s+u,q-s-u,q+s-u,q+s+u,q-s+u], QUADS)
def poly(t, pts, y0, y1):
    """Extrude an x/z outline between y0 and y1."""
    n = len(pts)
    add(t, [(x,y0,z) for x,z in pts]+[(x,y1,z) for x,z in pts],
        [tuple(range(n)), tuple(range(2*n-1,n-1,-1))]+[(i,n+i,n+(i+1)%n,(i+1)%n) for i in range(n)])
def lathe(t, x, y, prof, n=12):
    vs = [(x+r*math.cos(2*math.pi*i/n), y+r*math.sin(2*math.pi*i/n), z) for r,z in prof for i in range(n)]
    fs = [(j*n+i, j*n+(i+1)%n, (j+1)*n+(i+1)%n, (j+1)*n+i) for j in range(len(prof)-1) for i in range(n)]
    add(t, vs, fs+[tuple(range(n))[::-1], tuple(range(len(vs)-n,len(vs)))])
def cyl(t, x, y, z, r, h, r2=None, n=12): lathe(t, x, y, [(r,z),(r if r2 is None else r2,z+h)], n)

ICO = {}
def blob(t, x, y, z, r, sub=1, squash=.85, rough=.35):
    if sub not in ICO:
        import bmesh
        bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub+1, radius=1)
        ICO[sub] = [v.co.copy() for v in bm.verts], [tuple(v.index for v in f.verts) for f in bm.faces]; bm.free()
    vs, fs = ICO[sub]; o = Vector((R.random()*99,)*3)
    add(t, [(x+v.x*r*k, y+v.y*r*k, z+v.z*r*k*squash) for v in vs for k in [1+rough*noise.noise(v*1.9+o)]], fs)
def tree(x, y, z, s=1, sub=1):
    cyl("dark", x, y, z-.2, .13*s, 1.5*s, .08*s, 6)
    for i in range(4): blob("leaf", x+R.uniform(-.55,.55)*s, y+R.uniform(-.5,.5)*s, z+(1.5+i*.45)*s, (.95-.12*i)*s, sub)
def pine(x, y, z, s=1):
    cyl("dark", x, y, z-.2, .1*s, 1*s, n=6)
    for i in range(4): lathe("leaf", x, y, [((1-.2*i)*s, z+(.7+i*.62)*s), (.05*s, z+(1.75+i*.62)*s)], 9)

def window(x, y, z, w, h, frame="paper"):
    """South-facing window with a cross bar."""
    box(frame, x, y-.03, z-.06, w+.14, .1, h+.12); box("window", x, y-.07, z, w, .08, h)
    box(frame, x, y-.1, z, .05, .06, h); box(frame, x, y-.1, z+h*.55, w, .06, .05)

def house(x, y, z, w, floors, tone, roof, style, depth=4.5):
    h = .5+floors*1.15
    box(tone, x, y+depth/2, z, w, depth, h)
    box("light" if tone != "light" else "paper", x, y-.02, z, w, .12, .32)
    n = max(2, round(w/.85))
    xs = [x+(i-(n-1)/2)*w/(n+.25) for i in range(n)]; door = R.randrange(n)
    for f in range(floors):
        for i, wx in enumerate(xs):
            if f == 0 and i == door: box("ink", wx, y-.04, z, .5, .12, 1.15); box("paper", wx, y-.05, z+1.15, .66, .16, .1)
            else: window(wx, y, z+.55+f*1.15, .4, .66)
    box("paper", x, y-.05, z+h-.06, w+.08, .2, .14)
    if style == "gable":
        g = w*.62
        poly(roof, [(x-w/2-.12,z+h),(x+w/2+.12,z+h),(x,z+h+g)], y+.12, y+depth)
        poly(tone, [(x-w/2,z+h),(x+w/2,z+h),(x,z+h+g-.08)], y, y+.2); window(x, y, z+h+g*.22, .4, .55)
        top = z+h+g
    elif style == "step":
        k = 4
        for i in range(k): box(tone, x, y+.15, z+h+i*.42, w*(1-i/k), .3, .44); box("paper", x, y+.15, z+h+i*.42+.42, w*(1-i/k)+.08, .4, .06)
        poly(roof, [(x-w/2,z+h),(x+w/2,z+h),(x,z+h+1.6)], y+.25, y+depth); window(x, y, z+h+.3, .4, .6); top = z+h+1.6
    else:
        g = 1.7
        add(roof, [(x-w/2-.06,y-.12,z+h),(x+w/2+.06,y-.12,z+h),(x+w/2+.06,y+depth/2,z+h+g),(x-w/2-.06,y+depth/2,z+h+g),(x+w/2+.06,y+depth,z+h),(x-w/2-.06,y+depth,z+h)],
            [(0,1,2,3),(3,2,4,5),(0,3,5),(1,4,2),(0,5,4,1)])
        for dx in ([-.25,.25] if w > 2.4 else [0]):
            box(tone, x+dx*w, y+.75, z+h+.1, .62, 1.1, .8); window(x+dx*w, y+.2, z+h+.22, .34, .46)
            poly(roof, [(x+dx*w-.42,z+h+.88),(x+dx*w+.42,z+h+.88),(x+dx*w,z+h+1.22)], y+.1, y+1.6)
        top = z+h+g
    box("mid", x+w*.28, y+depth*.45, top-.7, .4, .5, 1.1); box("paper", x+w*.28, y+depth*.45, top+.4, .5, .6, .08)

def boat(x, y, r=0, k=1, sail=True):
    with at(x, y, 0, r, k):
        ring = lambda z, s: [(2*s,0,z+.25),(1.1*s,-.55*s,z),(-1.3*s,-.55*s,z),(-1.7*s,-.3*s,z+.08),(-1.7*s,.3*s,z+.08),(-1.3*s,.55*s,z),(1.1*s,.55*s,z)]
        add("dark", ring(-.2,.8)+ring(.55,1), [tuple(range(6,-1,-1))]+[(i,(i+1)%7,7+(i+1)%7,7+i) for i in range(7)])
        add("paper", ring(.56,1.02)+ring(.68,1.02), [tuple(range(7,14))]+[(i,(i+1)%7,7+(i+1)%7,7+i) for i in range(7)])
        box("light", -.7, 0, .65, .9, .6, .45); beam("dark", (.25,0,.5), (.25,0,4.6), .09)
        beam("dark", (.25,0,1.1), (-1.6,0,1.15), .06)
        if sail:
            add("paper", [(.2,.02,4.4),(.2,.02,1.2),(-1.5,.25,1.25)], [(0,1,2),(2,1,0)])
            add("light", [(.35,-.02,4.2),(1.9,-.02,.9),(.45,-.3,1.1)], [(0,1,2),(2,1,0)])
        else: beam("mid", (.25,0,1.25), (-1.5,0,1.28), .2); beam("dark", (.25,0,4.5), (1.9,0,.9), .03); beam("dark", (.25,0,4.5), (-1.6,0,.8), .03)

def terrain(tone, x0, x1, y0, y1, nx, ny, f, keep=lambda x, y: True):
    vs = []; ids = {}; fs = []
    P = lambda i, j: (x0+(x1-x0)*i/nx, y0+(y1-y0)*j/ny)
    def vid(i, j):
        if (i,j) not in ids: x, y = P(i,j); ids[i,j] = len(vs); vs.append((x,y,f(x,y)))
        return ids[i,j]
    for i in range(nx):
        for j in range(ny):
            if keep(*P(i+.5,j+.5)): fs.append((vid(i,j),vid(i+1,j),vid(i+1,j+1),vid(i,j+1)))
    add(tone, vs, fs)

def sweep(t, pts, half, thick):
    """Ribbon following pts, used for roads and rails."""
    vs = []
    for i, p in enumerate(pts):
        a, b = Vector(pts[max(0,i-1)]), Vector(pts[min(len(pts)-1,i+1)]); d = (b-a).normalized(); s = Vector((-d.y,d.x,0)).normalized()*half; p = Vector(p)
        vs += [p-s, p+s, p+s-Vector((0,0,thick)), p-s-Vector((0,0,thick))]
    n = len(pts)
    add(t, vs, [(4*i+k,4*i+4+k,4*i+4+(k+1)%4,4*i+(k+1)%4) for i in range(n-1) for k in range(4)]+[(3,2,1,0),(4*n-4,4*n-3,4*n-2,4*n-1)])

def car():
    poly("paper", [(-1,.18),(1,.18),(1.02,.5),(.55,.58),(-.95,.6)], -.4, .4); poly("ink", [(-.7,.58),(.42,.56),(.2,.92),(-.52,.92)], -.36, .36)
    box("paper", -.16, 0, .9, .74, .74, .05); box("paper", -.12, 0, .58, .06, .75, .34)
    for x in (-.6,.6):
        for y in (-.4,.4): poly("ink", [(x+.2*math.cos(a*math.pi/5),.2+.2*math.sin(a*math.pi/5)) for a in range(10)], y-.05, y+.05)

def train_car(cab, wires=True):
    L = 9.4; prof = [(-.78,.35),(.78,.35),(.86,.9),(.86,1.75),(.62,2.12),(-.62,2.12),(-.86,1.75),(-.86,.9)]
    end = L/2-(.45 if cab else 0); n = len(prof)
    add("paper", [(-L/2,y,z) for y,z in prof]+[(end,y,z) for y,z in prof], [tuple(range(n-1,-1,-1)),tuple(range(n,2*n))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)])
    for s in (-1,1):
        box("glow", -.2, s*.865, 1.13, L-1.7, .03, .52); box("mid", 0, s*.85, .5, L-.6, .05, .16)
        for x in (-3.2,0,3.2): box("light", x, s*.875, .5, .8, .05, 1.25); box("ink", x, s*.89, 1.12, .56, .05, .5)
        for x in (-1.9,-1.2,1.2,1.9): box("paper", x, s*.88, 1.1, .08, .04, .58)
    for x in (-3.3,3.3):
        box("ink", x, 0, .1, 1.7, 1.1, .3)
        for dx in (-.5,.5): beam("ink", (x+dx,-.62,.24), (x+dx,.62,.24), .42)
    box("mid", .6, 0, 2.1, 2.2, .8, .16); box("mid", -2.6, 0, 2.1, 1.4, .8, .16)
    if cab:   # the Oresund train's thick rubber nose
        for i in range(14):
            a, b = i/14*2*math.pi, (i+1)/14*2*math.pi; p = lambda q: (L/2-.18, .68*math.copysign(abs(math.cos(q))**.6, math.cos(q)), 1.24+.78*math.copysign(abs(math.sin(q))**.6, math.sin(q)))
            beam("ink", p(a), p(b), .36)
        box("paper", L/2-.35, 0, .5, .3, 1.3, .6); box("ink", L/2-.3, 0, 1.15, .24, 1.2, .72)
        for y in (-.4,.4): box("paper", L/2-.16, y, .72, .06, .2, .12)
    else: box("ink", L/2, 0, .5, .3, 1.2, 1.4)
    if not cab and wires: beam("ink", (-.5,0,2.2), (0,0,2.75), .06); beam("ink", (0,0,2.75), (-.5,0,3.0), .06); beam("ink", (-.5,-.6,3.0), (-.5,.6,3.0), .07)

def rail_height(x):                     # keep in step with railHeight() in dist/scenes.js
    t = min(1, max(0, (x-10)/140)); return 2.6+4.4*math.sin(math.pi*t)**2

def finish(name):
    """Turn collected geometry into objects, export one GLB, save the .blend."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mats = {}
    for t, v in TONES.items():
        m = bpy.data.materials.new(t); m.use_nodes = True; m.diffuse_color = (v,v,v,1)
        m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (v,v,v,1); mats[t] = m
    parts = {}; tris = 0
    for (o, t), (vs, fs) in geo.items():
        me = bpy.data.meshes.new(f"{o}-{t}"); me.from_pydata(vs, [], fs); me.materials.append(mats[t]); me.validate()
        me.polygons.foreach_set("use_smooth", [True]*len(me.polygons)); me.update()
        if o not in parts:
            e = bpy.data.objects.new(o, None); e.location = origin.get(o, (0,0,0)); bpy.context.collection.objects.link(e); parts[o] = e
        ob = bpy.data.objects.new(f"{o}-{t}", me); ob.parent = parts[o]; bpy.context.collection.objects.link(ob); tris += sum(len(f)-2 for f in fs)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, name+".glb"), export_format="GLB", export_yup=True, export_texcoords=False, export_animations=False)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, name+".blend"))
    print("BUILT", name, tris, "tris", os.path.getsize(os.path.join(OUT, name+".glb"))//1024, "KB")
    geo.clear(); origin.clear()

# ─── 1. The crossing: Copenhagen, the Oresund bridge, Kristianstad ───────────
def crossing():
    # Copenhagen quay
    box("light", -46, 23, -.6, 112, 54, 3); box("paper", -46, -3.8, 2.4, 112.3, .7, .16)
    for x in range(-100, 10, 4): box("dark", x, -4.25, -.3, .25, .3, 2.3); cyl("ink", x+2, -3.7, 2.5, .13, .4, .17, 8)
    x = -98; styles = ["gable","ridge","step","ridge","gable"]; i = 0
    while x < -17:
        w = R.choice([2.3,2.7,3.1,3.5]); house(x+w/2, 4.2, 2.4, w, R.choice([3,3,4,4]), ["light","mid","paper","dark","light","paper"][i%6], ["dark","mid","dark"][i%3], styles[i%5]); x += w+.04; i += 1
    x = -100
    while x < -14:
        w = R.uniform(3,4.6); house(x+w/2, 14+R.uniform(0,3), 2.4, w, R.choice([4,5,5]), R.choice(["light","paper","mid"]), "mid", R.choice(["ridge","gable"])); x += w+.3
    # Church of Our Saviour, with the stair winding round its spire
    with at(-41, 24, 2.4, 0, .84):
        box("mid", 0, 0, 0, 5, 5, 10)
        for a, y in ((-1.3,-2.5),(1.3,-2.5)): window(a, y, 5.8, .8, 2.4)
        box("paper", 0, 0, 10, 5.6, 5.6, .35); lathe("light", 0, 0, [(2.3,10.3),(2.3,13.2),(2.6,13.3),(2.6,13.6)], 8)
        for k in range(8): a = k*math.pi/4+.39; box("ink", 2.15*math.cos(a), 2.15*math.sin(a), 10.9, .6, .6, 1.7)
        lathe("dark", 0, 0, [(2.1,13.6),(1.4,16.5),(.75,20),(.25,23.4)], 12)
        rr = lambda t: 2.35*(1-t)**.85+.3
        for k in range(110):
            t, u = k/110, (k+1)/110; p = lambda s, dz: (rr(s)*math.cos(s*8*math.pi), rr(s)*math.sin(s*8*math.pi), 13.7+9.4*s+dz)
            beam("paper", p(t,0), p(u,0), .34); beam("paper", p(t,.5), p(u,.5), .07)
        lathe("paper", 0, 0, [(.1,23.2),(.55,23.8),(.55,24.2),(.1,24.8),(.04,26.2)], 10)
    # Copper-roofed tower further back
    with at(-76, 30, 2.4):
        box("light", 0, 0, 0, 4, 4, 13); box("paper", 0, 0, 13, 4.5, 4.5, .3); lathe("dark", 0, 0, [(2.4,13.3),(1.7,15),(.9,16),(.9,17.6),(.5,18.4),(.08,24)], 8)
        for z in (3,6.5,10): window(0, -2, z, 1, 1.7)
    for px, py, r, s in ((-88,-7.5,.05,0),(-74,-8.2,.0,0),(-61,-7.2,3.1,0),(-49,-9.6,.1,0),(-33,-7.4,.05,0),(-20,-9,3.2,0),(-5,-15,.3,1),(22,-16,-.2,1),(47,22,.4,1),(118,-20,.2,1),(136,15,3.4,1)): boat(px, py, r, 1.25, bool(s))
    for tx in range(-96, 6, 7): tree(tx+R.uniform(-1,1), 1.9, 2.4, .62)
    for lx in range(-92, 6, 12): beam("ink", (lx,-3,2.4), (lx,-3,5.4), .09); box("bulb", lx, -3, 5.4, .32, .32, .4); lathe("ink", lx, -3, [(.28,5.8),(.03,6.05)], 6)
    for _ in range(26): tree(R.uniform(-13,7), R.uniform(6,30), 2.4, R.uniform(.9,1.5))
    # Rail line and bridge
    for y in (-.5,.5): sweep("ink", [(x,y,rail_height(x)+.1) for x in range(-110,300,3)], .06, .1)
    sweep("mid", [(x,0,2.48) for x in (-110,9)], 1.3, .1); sweep("mid", [(x,0,2.52) for x in range(150,300,10)], 1.3, .1)
    for x in range(-109, 9): box("dark", x, 0, 2.44, .28, 1.7, .08)
    top = lambda x: rail_height(x)+3.1
    B = range(10, 151, 4); sweep("light", [(x,0,rail_height(x)) for x in range(9,152)], 1.7, .32)
    road = [(-9,17,2.5),(-6,13,2.9),(-2,8,3.7),(3,3,4.8),(8,.5,5.5)]+[(x,0,top(x)) for x in range(12,149,2)]+[(152,.5,5.6),(157,3.5,4.9),(162,9,3.9),(166,15,3.1),(172,24,3.4)]
    sweep("paper", road, 2.1, .3)
    for s in (-2.05,2.05): sweep("light", [(x,s,top(x)+.42) for x in range(12,149,2)], .05, .1)
    for x in B:
        for s in (-1.75,1.75):
            z, z2 = rail_height(x), rail_height(x+4); beam("mid", (x,s,z-.1), (x,s,z+3), .2)
            if x < 150: beam("mid", (x,s,z), (x+2,s,rail_height(x+2)+3), .17); beam("mid", (x+2,s,rail_height(x+2)+3), (x+4,s,z2), .17)
        if (x < 56 or x > 104) and (x-10)%12 == 0: box("light", x, 0, -1, 1.1, 3.2, rail_height(x)+.7); box("light", x, 0, -1, 2.2, 4.6, 1.5)
    for px in (62,98):
        for s in (-1,1):
            add("light", [(px+a*1.1,s*3+b*.75,-1) for a,b in ((-1,-1),(1,-1),(1,1),(-1,1))]+[(px+a*.6,s*2.75+b*.4,33) for a,b in ((-1,-1),(1,-1),(1,1),(-1,1))], QUADS)
            for k in range(9):
                for d in (-1,1): beam("ink", (px,s*2.7,31.6-k*2.35), (px+d*(17.6-k*1.75),s*2.15,top(px+d*(17.6-k*1.75))), .085)
        box("light", px, 0, rail_height(px)-1.2, 1.4, 6, .9); box("mid", px, 0, -1, 5, 9, 1.6)
    # Offshore wind farm
    for k in range(8):
        tx, ty = 18+k*8.5, 46+k*2.6; cyl("paper", tx, ty, 0, .42, 15, .22, 8); box("light", tx, ty-.3, 14.8, .6, 1.5, .6)
        with part(f"rotor_{k}", (tx, ty-1.2, 15.1)):
            for j in range(3):
                a = j*2*math.pi/3; c, s = math.cos(a), math.sin(a); add("paper", [(.25*s,0,-.25*c),(-.25*s,0,.25*c),(6*c-.05*s,.05,6*s+.05*c),(2*c+.42*s,.05,2*s-.42*c)], [(0,1,2,3),(3,2,1,0)])
            lathe("mid", 0, 0, [(.32,-.3),(.32,.3)], 8)
    # Skane: shore, fields, wood
    coast = lambda x: -6+2.2*math.sin(x*.09)+1.2*math.sin(x*.23)
    def land(x, y):
        e = min(1, max(0, min((y-coast(x))/3, (x-151+.6*math.sin(y*.5))/3))); hill = min(1, max(0, (y-22)/30))
        return -.6+3*e*e*(3-2*e)+hill*(5+5*noise.noise(Vector((x*.045,y*.04,3))))+.12*noise.noise(Vector((x*.5,y*.5,1)))*(abs(y) > 2.5)*e
    terrain("field", 149, 300, -10, 80, 110, 60, land, lambda x, y: y > coast(x)-1.5)
    g = land
    # Holy Trinity Church, Kristianstad: ornate gables and slim spire
    with at(207, 17, 2.3):
        box("mid", 0, 0, 0, 13, 6, 6.4); poly_y = [(-3,6.4),(3,6.4),(0,10)]
        add("dark", [(-6.6,y,z) for y,z in poly_y]+[(6.6,y,z) for y,z in poly_y], [(0,1,2),(5,4,3),(0,3,4,1),(1,4,5,2),(2,5,3,0)])
        for gx in (-4.2,0,4.2):
            box("mid", gx, -3.1, 0, 3.4, 1, 6.6)
            for k in range(5): box("mid", gx, -3.3, 6.6+k*.62, 3.4*(1-k*.2), .5, .64); box("paper", gx, -3.3, 7.2+k*.62, 3.4*(1-k*.2)+.2, .6, .1)
            window(gx, -3.62, 1.7, 1.3, 3.8); lathe("paper", gx, -3.3, [(.12,9.7),(.2,10),(.02,10.9)], 6)
        box("mid", -8, 0, 0, 3.8, 3.8, 11.5); box("paper", -8, 0, 11.5, 4.2, 4.2, .25); lathe("dark", -8, 0, [(2.2,11.7),(1.4,13.2),(1.1,13.4),(1.1,15),(1.3,15.1),(.5,16.2),(.06,19.6)], 8)
        for z in (3,6.6): window(-8, -1.9, z, .9, 1.9)
    # University building
    with at(231, 14, 2.3):
        box("light", 0, 0, 0, 17, 6, 5.6); box("paper", 0, -.1, 5.6, 17.6, 6.6, .35); box("dark", 0, -3.05, 0, 3.2, .5, 6.6); box("paper", 0, -3.1, 6.6, 3.6, .8, .2)
        for f in range(3):
            for k in range(8):
                wx = -7.4+k*2.11
                if abs(wx) > 1.9: window(wx, -3, .8+f*1.7, 1.1, 1)
        box("ink", 0, -3.35, 0, 1.6, .1, 2); beam("ink", (6.5,-5,0), (6.5,-5,7.5), .1); add("mid", [(6.5,-5,7.4),(8.6,-5.2,7.3),(8.6,-5.2,6.1),(6.5,-5,6.2)], [(0,1,2,3),(3,2,1,0)])
    x = 184
    while x < 200: w = R.uniform(2.4,3.3); house(x+w/2, 9.5, 2.3, w, 2, R.choice(["light","paper","mid"]), "dark", R.choice(["ridge","gable"])); x += w+.5
    x = 244
    while x < 262: w = R.uniform(2.6,3.4); house(x+w/2, 11, 2.3, w, 2, R.choice(["light","paper"]), "dark", "ridge"); x += w+1.2
    # Swedish red cottages by the water
    for cx, cy in ((167,-4.0),(175,9)): house(cx, max(cy,4.2), 2.3, 3.4, 1, "dark", "mid", "ridge", 3)
    for _ in range(120):
        x, y = R.uniform(156,296), R.uniform(6,70)
        if 181 < x < 264 and y < 24 and not y > 22.5: continue
        (pine if R.random() < .35 else tree)(x, y, g(x,y), R.uniform(.9,1.7))
    for x in range(180, 270, 5): tree(x+R.uniform(-.6,.6), 4.2, 2.35, R.uniform(.55,.8))
    for _ in range(60): x = R.uniform(155,296); blob("leaf", x, coast(x)+R.uniform(1.8,3), 2, R.uniform(.4,.8))
    with part("cab"): train_car(True)
    with part("coach"): train_car(False)
    with part("car"): car()
    finish("crossing")

# ─── 2. One object per project ───────────────────────────────────────────────
def objects():
    def rounded(w, h, r, n=5): return [(sx*(w/2-r)+r*math.cos(a), sz*(h/2-r)+r*math.sin(a)) for sx,sz,q in ((1,1,0),(-1,1,1),(-1,-1,2),(1,-1,3)) for i in range(n+1) for a in [(q+i/n)*math.pi/2]]
    with part("nilsson"):          # a phone holding a report, and the damaged parcel it is about
        with at(-.35, 0, 2.3, 0):
            poly("dark", rounded(2.5,5,.42), -.18, .18); poly("paper", rounded(2.24,4.72,.32), -.22, -.17); poly("ink", rounded(.62,.16,.08), -.25, -.2)
            poly("dark", rounded(1.9,1.55,.12), -.28, -.2)   # photo: hills and sun
        with at(-.35, 0, 2.3):
            for i, (z, w, t) in enumerate(((1.72,1.25,"ink"),(1.42,.8,"mid"))): box(t, -.95+w/2, -.24, z, w, .06, .16)
            poly("paper", [(-.85,-.6),(-.2,.3),(.15,-.1),(.4,.2),(.85,-.6)], -.34, -.26); poly("paper", [(.5+.2*math.cos(a*math.pi/6),.42+.2*math.sin(a*math.pi/6)) for a in range(12)], -.33, -.26)
            for z in (-1.15,-1.45): box("mid", -.1, -.24, z, 1.7, .06, .12)
            poly("ink", [(x,z-1.95) for x,z in rounded(1.9,.46,.2)], -.3, -.2); box("paper", 0, -.33, -2.0, .8, .05, .1)
        with at(1.75, -.9, 0, -.45):
            box("light", 0, 0, 0, 1.7, 1.5, 1.35); box("dark", 0, 0, .0, .3, 1.54, 1.37)
            add("light", [(-.85,-.75,1.35),(.85,-.75,1.35),(1.0,-1.15,1.75),(-.75,-1.2,1.7)], [(0,1,2,3),(3,2,1,0)]); add("light", [(.85,-.75,1.35),(.85,.75,1.35),(1.4,.7,1.6),(1.4,-.7,1.6)], [(0,1,2,3),(3,2,1,0)])
            box("ink", 0, 0, 1.33, 1.5, 1.3, .04); beam("ink", (-.75,-.77,.9), (-.45,-.77,.6), .06); beam("ink", (-.45,-.77,.6), (-.6,-.77,.4), .06); beam("ink", (-.6,-.77,.4), (-.3,-.77,.15), .06)
        with at(-2.25, -.7, 0, .3):
            poly("mid", [(-.85,0),(.85,0),(0,1.55)], -.1, .1); poly("paper", [(-.58,.14),(.58,.14),(0,1.2)], -.14, -.08); box("ink", 0, -.16, .42, .14, .06, .45); box("ink", 0, -.16, .22, .14, .06, .13)
    with part("pineapple"):        # scales placed on Fibonacci spirals
        prof = lambda t: 1.45*math.sin(math.pi*(.12+.8*t))**.62
        lathe("dark", 0, 0, [(prof(i/16)*.95,.3+3.5*i/16) for i in range(17)], 28)
        N = 150
        for i in range(N):
            t = (i+.5)/N; a = i*2.399963; r = prof(t); z = .3+3.5*t; n = Vector((math.cos(a),math.sin(a),(t-.5)*.9)).normalized(); u = Vector((-math.sin(a),math.cos(a),0)); v = n.cross(u); c = Vector((r*math.cos(a),r*math.sin(a),z)); s = .3
            ring = [c+u*s-n*.05, c+v*s*1.05-n*.05, c-u*s-n*.05, c-v*s*1.05-n*.05]; tip = [c+(p-c)*.5+n*.15 for p in ring]
            add("light", ring+tip, [(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7)]); beam("ink", c+n*.12, c+n*.2+v*.05, .05)
        for i in range(46):
            q = i/46; a = i*2.399963; up = .25+1.15*q; L = 1.15+1.5*q; w = .27-.1*q; d = Vector((math.cos(a),math.sin(a),0)); s = Vector((-math.sin(a),math.cos(a),0)); pts = []
            for k in range(6):
                f = k/5; c = d*(.42*(1-q)+L*(1-q*.72)*f*(.55+.25*f))+Vector((0,0,3.65+q*.35+L*up*f*(1-.42*f*(1-q)))); ww = w*(1-f)**.7*(1 if k else .8)
                pts += [c-s*ww+Vector((0,0,.06)), c-d*.05, c+s*ww+Vector((0,0,.06))]
            fs = [(3*k+j,3*k+j+1,3*k+j+4,3*k+j+3) for k in range(5) for j in range(2)]; add("mid" if i%3 else "dark", pts, fs+[f[::-1] for f in fs])
        for k, (w, z) in enumerate(((4.4,-.12),(4.3,.0),(4.2,.12))): box("paper" if k%2 else "light", 0, 0, z, w, 3.3, .1)   # planner it stands on
        for gx in range(6):
            for gy in range(4):
                if (gx,gy) not in ((1,0),(4,2),(5,0)): box("mid", -1.7+gx*.68, -1.25+gy*.72, .22, .56, .05, .02); box("mid", -1.7+gx*.68, -1.0+gy*.72, .22, .02, .5, .02)
                else: box("dark", -1.7+gx*.68, -1.0+gy*.72, .22, .5, .5, .03)
    with part("aurora"):           # the hotel, windows lit, sign on the roof
        box("light", 0, 0, 0, 5.6, 3.4, .2); box("light", 0, .1, .2, 4.6, 2.6, 3.5); box("paper", 0, .1, 3.7, 4.9, 2.9, .16); box("light", 0, .2, 3.86, 3.4, 2, .9); box("paper", 0, .2, 4.76, 3.65, 2.2, .14)
        for f in range(3):
            for k in range(7):
                wx = -1.86+k*.62
                for side in (0,1):
                    with at(0, .1, 0, side*math.pi): window(wx, -1.3, 1.35+f*.8, .32, .5)
            for k in range(3):
                for side in (-1,1):
                    with at(0, .1, 0, side*math.pi/2): window(-.75+k*.75, -2.3, 1.35+f*.8, .32, .5)
            for k in (-1.86,-.62,.62,1.86): box("paper", k, -1.38, 1.24+f*.8, .56, .34, .05); beam("ink", (k-.27,-1.53,1.5+f*.8), (k+.27,-1.53,1.5+f*.8), .03); [beam("ink", (k+j*.09,-1.53,1.28+f*.8), (k+j*.09,-1.53,1.5+f*.8), .02) for j in range(-3,4)]
        for k in range(5): window(-1.24+k*.62, -.8, 4.05, .32, .5)
        box("ink", 0, -1.22, .2, 1, .1, .9); poly("dark", [(-.95,1.12),(.95,1.12),(.75,1.4),(-.75,1.4)], -2.0, -1.2)
        for s in (-.85,.85): beam("ink", (s,-1.95,.2), (s,-1.95,1.12), .05); blob("leaf", s*1.5, -1.6, .5, .28); box("dark", s*1.5, -1.6, .2, .3, .3, .22)
        for k in (-1.9,1.9): poly("mid", [(k-.45,1.0),(k+.45,1.0),(k+.38,1.2),(k-.38,1.2)], -1.6, -1.2); box("ink", k, -1.22, .3, .8, .08, .7)
        G = dict(H=["101","101","111","101","101"],O=["111","101","101","101","111"],T=["111","010","010","010","010"],E=["111","100","110","100","111"],L=["100","100","100","100","111"])
        for i, ch in enumerate("HOTEL"):
            for r, row in enumerate(G[ch]):
                for c, b in enumerate(row):
                    if b == "1": box("paper", -1.44+i*.64+c*.17-.01, -.3, 5.12+(4-r)*.17, .172, .16, .172)
        for x in (-1.4,-.5,.5,1.4): beam("paper", (x,-.3,4.85), (x,-.3,5.15), .06); beam("paper", (x,.4,4.85), (x,-.25,5.8), .05)
        beam("paper", (-1.7,-.3,5.08), (1.7,-.3,5.08), .06)
        for s in (-2.45,2.45): cyl("dark", s, -1.35, .2, .05, 1.3, n=6); blob("leaf", s, -1.35, 1.8, .45); blob("leaf", s, -1.3, 2.2, .3)
    with part("tracker"):          # board with stages, and the briefcase waiting beneath it
        box("dark", 0, .3, .9, 5.6, .2, 3.7); box("paper", 0, .19, 1.05, 5.3, .1, 3.4)
        for s in (-2.3,2.3): beam("mid", (s,.45,0), (s*.96,.42,4.6), .16); beam("mid", (s,1.6,0), (s*.96,.45,4.4), .13)
        for c, n in enumerate((3,2,1)):
            x = -1.72+c*1.72; box("ink", x, .1, 4.1, 1.3, .06, .14)
            if c: box("light", x-.86, .12, 1.2, .04, .05, 3.05)
            for k in range(n):
                z = 3.15-k*.95; t = ("light","mid","dark")[c]
                with at(x+R.uniform(-.05,.05), 0, 0): box(t, 0, .06, z, 1.4, .1, .78); box("ink" if c < 2 else "paper", -.2, .0, z+.5, .75, .04, .1); box("paper" if c else "mid", -.1, .0, z+.25, .95, .04, .07); cyl("ink", .52, -.02, z+.6, .07, .06, n=8)
        poly("ink", [(1.72+a,2.35+b) for a,b in ((-.46,.02),(-.12,-.36),(.5,.36),(.34,.5),(-.12,-.05),(-.3,.16))], -.05, .1)   # the offer
        with at(1.25, -1.25, 0, -.25):
            box("dark", 0, 0, 0, 2.3, .75, 1.45); box("paper", 0, -.02, .78, 2.36, .8, .07); box("light", 0, -.4, .66, .34, .06, .3); beam("ink", (-.4,0,1.45), (-.4,0,1.75), .1); beam("ink", (.4,0,1.45), (.4,0,1.75), .1); beam("ink", (-.45,0,1.75), (.45,0,1.75), .12)
        with at(-1.5, -1.3, 0, .2):
            cyl("light", 0, 0, 0, .42, .9, .5, 16); cyl("ink", 0, 0, .86, .43, .06, n=16); [beam("light", (.45+.32*math.sin(a*.63),0,.45-.27*math.cos(a*.63)), (.45+.32*math.sin(a*.63+.63),0,.45-.27*math.cos(a*.63+.63)), .1) for a in range(5)]
    finish("objects")

# ─── 3. The bay at the end of the page ───────────────────────────────────────
def bay():
    xs = lambda y: -9+.028*(y-14)**2            # shoreline; keep in step with bayShore() in dist/scenes.js
    inland = lambda x, y: (xs(y)-x)/math.sqrt(1+(.056*(y-14))**2)
    def land(x, y):
        d = inland(x,y)
        if d < 6: return -.5+1.15*min(1, max(0, (d+1.5)/6))
        k = min(1, (d-6)/3)*.35; hill = min(1, max(0, (d-13)/22))
        return .65+k+hill*hill*(3-2*hill)*(7+7*noise.noise(Vector((x*.05,y*.05,9))))+(.35*noise.noise(Vector((x*.35,y*.35,2))) if d > 13 else 0)
    terrain("sand", -70, 62, -26, 78, 150, 120, land, lambda x, y: -2.2 < inland(x,y) < 13.4)
    terrain("field", -110, 90, -26, 120, 130, 110, land, lambda x, y: inland(x,y) >= 12.4)
    line = lambda off, dz: [(xs(y)-off*1/math.sqrt(1+(.056*(y-14))**2), y+off*(.056*(y-14))/math.sqrt(1+(.056*(y-14))**2), dz) for y in [v*.75 for v in range(-32,90)]]
    sweep("light", line(10.2,1.12), 1.3, .3)
    for o in (9.7,10.7): sweep("ink", line(o,1.24), .06, .1)
    # striped beach huts
    for k in range(9):
        y = 3+k*2.6; s = .056*(y-14); n = math.sqrt(1+s*s); x = xs(y)-5.4/n
        with at(x, y+5.4*s/n, .55, math.pi/2+math.atan2(-s,1)*-1*-1):
            box(["paper","mid","light","dark"][k%4], 0, .8, 0, 1.25, 1.6, 1.35); poly("dark" if k%2 else "mid", [(-.78,1.3),(.78,1.3),(0,1.95)], -.12, 1.7); box("paper" if k%2 else "ink", 0, -.03, .1, .5, .1, .95)
            for j in (-.45,.45): box("ink", j, -.02, 0, .07, .06, 1.35)
    # town along the far shore
    for _ in range(46):
        y = R.uniform(22,62); d = R.uniform(14,27); x = xs(y)-d*math.sqrt(1+(.056*(y-14))**2)*.8
        if inland(x,y) < 12.5: continue
        with at(x, y, land(x,y)-.3, R.uniform(-.25,.25)): house(0, 0, 0, R.uniform(2.2,3.6), R.choice([1,2,2,3]), R.choice(["paper","paper","light","mid"]), R.choice(["dark","mid"]), R.choice(["ridge","gable"]), 3)
    for _ in range(300):
        y = R.uniform(-8,100); x = R.uniform(-75,60); d = inland(x,y)
        if d < 13: continue
        (pine if R.random() < .3 else tree)(x, y, land(x,y), R.uniform(.7,1.5))
    # lighthouse on the point
    with at(27, 46, 0):
        for _ in range(16): blob("mid", R.uniform(-4,4), R.uniform(-3,3), .1, R.uniform(.8,1.9), 1, .55)
        lathe("paper", 0, 0, [(1.7,.6),(1.5,3)], 14); lathe("dark", 0, 0, [(1.5,3),(1.32,5.4)], 14); lathe("paper", 0, 0, [(1.32,5.4),(1.16,7.8)], 14); lathe("dark", 0, 0, [(1.16,7.8),(1.02,10)], 14)
        lathe("paper", 0, 0, [(1.6,10),(1.6,10.25)], 14); lathe("glow", 0, 0, [(.75,10.25),(.75,11.6)], 10); lathe("dark", 0, 0, [(1.1,11.6),(.1,12.7),(.05,13.4)], 10); box("paper", 3.2, .5, .9, 2.6, 2.2, 1.6); box("dark", 3.2, .5, 2.5, 2.9, 2.5, .5)
    # foreground: dune grass, brush, one windswept pine
    for _ in range(420):
        x, y = R.uniform(-26,3), R.uniform(-20,-9); d = inland(x,y)
        if d < 12.6 or R.random() > .75: continue
        blob("leaf", x, y, land(x,y)+.1, R.uniform(.3,.85), 1, .8, .6)
    for _ in range(500):
        x, y = R.uniform(-28,12), R.uniform(-20,2); d = inland(x,y)
        if d < 11.6 or d > 22: continue
        z = land(x,y)
        for j in range(4): a = R.uniform(0,6.3); add("dark", [(x-.03,y,z-.1),(x+.03,y,z-.1),(x+.35*math.cos(a),y+.3*math.sin(a),z+R.uniform(.5,1.0))], [(0,1,2),(2,1,0)])
    tx, ty = -11.5, -7.5; z = land(tx,ty); prev = (tx,ty,z-.4)
    for k in range(1, 9): p = (tx+.055*k*k*.5, ty, z+k*.85); beam("dark", prev, p, .52-.04*k); prev = p
    for k in range(17):
        a = k*2.4; q = k/17; p = (tx+.4+q*1.5+math.cos(a)*(2.2-q*1.2), ty+math.sin(a)*(1.7-q), z+4.6+q*3.6); beam("dark", (tx+.5+q,ty,p[2]-.6), p, .1); blob("leaf", *p, 1.15-.35*q, 2, .5, .7)
    with part("cab"): train_car(True)
    with part("coach"): train_car(False)
    for i in range(3):
        with part(f"boat_{i}"): boat(0, 0, 0, 1)
    finish("bay")

# ─── 4. The corner shop: a front with sliding doors, aisles behind it, and four stands facing the door (keep in step with BAYS in dist/scenes.js) ───
def store():
    tone = lambda: R.choice(("paper","light","mid","dark","ink"))
    def bottle(x, y, z, t): lathe(t, x, y, [(.14,z),(.14,z+.46),(.05,z+.64),(.05,z+.76)], 8); cyl("paper" if t != "paper" else "ink", x, y, z+.14, .148, .2, n=8); cyl("paper", x, y, z+.76, .065, .06, n=6)
    def can(x, y, z, t): cyl(t, x, y, z, .14, .36, n=10); cyl("paper" if t != "paper" else "dark", x, y, z+.1, .148, .15, n=10)
    def bag(x, y, z, t): poly(t, [(x-.25,z),(x+.25,z),(x+.2,z+.08),(x+.23,z+.6),(x-.23,z+.6),(x-.2,z+.08)], y-.1, y+.1); box("paper" if t != "paper" else "mid", x, y-.11, z+.2, .28, .03, .2)
    def carton(x, y, z, t): box(t, x, y, z, .34, .3, .52); box("paper" if t != "paper" else "ink", x, y-.16, z+.16, .24, .03, .2)
    def row(kind, x0, x1, y, z, step):
        x = x0
        while x < x1:
            t = tone(); k = R.randint(2,4)
            for _ in range(k):
                if x < x1: kind(x, y, z, t); x += step
    def shelf(x, y, z, w, d): box("light", x, y, z-.08, w, d, .08); box("ink", x, y-d/2-.02, z-.14, w, .04, .15); [box("paper", x-w/2+.3+k*.62, y-d/2-.05, z-.12, .22, .03, .1) for k in range(int(w/.62))]
    def fridge(x):
        box("glow", x, -.3, .5, 4.3, .1, 5); box("dark", x, -.8, 0, 4.7, 1.3, .5); box("paper", x, -.8, 5.4, 4.7, 1.3, .7); box("ink", x, -1.47, 5.58, 3.6, .04, .34)
        for s in (-2.3,2.3): box("paper", x+s, -.8, .5, .16, 1.3, 4.95)
        for k in range(5): box("light", x, -.75, .5+k*.98, 4.4, .8, .06); row(can if k in (1,3) else bottle, x-2, x+2.05, -.85, .56+k*.98, .33)
        for a,b in ((-2.18,-.04),(.04,2.18)):
            for p in (a+.06,b-.06): box("light", x+p, -1.45, .5, .12, .1, 4.9)
            for z in (.5,5.28): box("light", x+(a+b)/2, -1.45, z, b-a, .1, .12)
        for s in (-.22,.22): box("ink", x+s, -1.55, 2.4, .07, .1, 1.3)
    def snacks(x, rows=5):
        H = .4+rows*1.04; box("mid", x, -.12, 0, 4.6, .1, H); box("dark", x, -.7, 0, 4.6, 1.2, .3); box("paper", x, -.3, H, 4.6, .4, .3)
        for s in (-2.3,2.3): box("light", x+s, -.6, 0, .1, 1.1, H)
        for k, kind in enumerate((carton,bag,bag,carton,bag)[:rows]): z = .42+k*1.04; shelf(x, -.65, z, 4.5, 1); row(kind, x-1.95, x+2, -.82, z, .56 if kind is bag else .42)
    def counter(x, w):
        box("light", x, -1.5, 0, w, 1.7, 1.95); box("ink", x, -1.5, 1.95, w+.2, 1.9, .14); box("dark", x, -2.37, 0, w, .06, .25)
        n = round(w/1.5); [box("mid", x-w/2+(k+.5)*w/n, -2.37, .42, w/n-.22, .05, 1.3) for k in range(n)]
    def sign(x):
        box("ink", x, -1.14, 5.98, 5, .1, 1.42); box("paper", x, -1.2, 6.05, 4.86, .06, 1.28); [beam("ink", (x+s,-1.15,7.4), (x+s,-1.15,9), .05) for s in (-1.9,1.9)]
    def stand(w): box("mid", 0, .22, 0, w, .4, 7.5); box("paper", 0, .2, 7.5, w+.2, .6, .16)
    with part("shell"):   # everything that must not throw the shop into shade
        box("light", 0, 13, 8.4, 25, 42.6, .12)
        for x in (-7.4,0,7.4):
            for k in range(9): box("bulb", x, -4.6+k*4.5, 8.28, 1.5, 3.5, .1); box("mid", x, -4.6+k*4.5, 8.3, 1.9, 3.9, .06)
        for k in range(18): box("mid", 0, -7+k*2.25, 8.36, 25, .05, .05)
        for s in (-1,1):
            box("paper", s*12.4, 13, 0, .3, 42.6, 8.4); box("light", s*11.4, -8.1, 0, 3.4, .5, 8.4); box("dark", s*6.4, -8.1, 0, 6.6, .5, 1.15); box("paper", s*6.4, -8.3, 1.15, 6.8, .7, .16); box("light", s*3, -8.1, 0, .5, .5, 5.7)
            for x in (3.3,6.4,9.6): box("paper", s*x, -8.1, 1.2, .16, .2, 4.4)
        box("light", 0, -8.1, 5.4, 26.2, .5, 3.1); box("ink", 0, -8.5, 5.95, 21, .4, 2.35); box("paper", 0, -8.52, 8.3, 21.4, .5, .16); box("paper", 0, -8.52, 5.8, 21.4, .5, .16)
        box("light", 0, -5.4, 8.5, 26.2, 5, 9); box("mid", 0, -8, 8.5, 26.6, .5, .25)
        for x in range(-10,11,5): window(x, -7.9, 10, 2, 3.2); box("paper", x, -8.1, 9.7, 2.5, .4, .16)
        for k in range(20):   # striped awning
            a, b = -10.4+k*1.04, -10.4+(k+1)*1.04; t = "paper" if k%2 else "ink"; add(t, [(a,-8.6,5.85),(b,-8.6,5.85),(b,-10.3,5.05),(a,-10.3,5.05)], [(0,1,2,3),(3,2,1,0)]); poly(t, [(a,5.05),(b,5.05),(b,4.78),((a+b)/2,4.6),(a,4.78)], -10.32, -10.28)
        box("paper", 0, 34.2, 0, 25, .3, 8.4)
    for name, s in (("door_l",-1),("door_r",1)):
        with part(name):
            for x in (.06,2.64): box("ink", s*x, -8.1, 0, .12, .1, 5.3)
            for z in (.02,2.5,5.2): box("ink", s*1.35, -8.1, z, 2.6, .1, .14)
            box("paper", s*.45, -8.2, 1.9, .1, .12, 1.4)
    with part("room"):
        for i in range(-8,8):
            for j in range(-6,23): add("mid" if (i+j)%2 else "paper", [(i*1.55,j*1.5+1,0),(i*1.55+1.55,j*1.5+1,0),(i*1.55+1.55,j*1.5+2.5,0),(i*1.55,j*1.5+2.5,0)], [(0,1,2,3)])
        box("light", 0, -19, -.12, 70, 22, .1); box("mid", 0, -15.2, -.1, 70, .3, .1)
        for x, w, f, t, r, st in ((-17.6,8.4,3,"paper","dark",0),(17.4,8,4,"mid","dark",1),(-26,8,4,"light","mid",1),(25.6,8,3,"paper","dark",0)): house(x, -7.9, 0, w, f, t, r, st)
        # what lines the walls
        for k in range(8):
            with at(-12.2, -4.6+k*4.85, 0, math.pi/2): fridge(0) if k < 5 else snacks(0)
            with at(12.2, -4.6+k*4.85, 0, -math.pi/2): snacks(0)
        # low shelves between the aisles, stocked on both sides
        for x, y in ((6,4),(-7.6,13),(6.6,22),(-7.8,27.5)):
            for d in (-2.4,2.4):
                for r in (1,-1):
                    with at(x, y+d, 0, r*math.pi/2): snacks(0, 3)
            for e in (-4.85,4.85): box("paper", x, y+e, 0, 2.5, .12, 3.8)
        # photography: print counter and peg board
        with at(-3.5, 6):
            stand(6.8); sign(0); box("ink", 0, -.08, 2.3, 6, .1, 3.75); box("light", 0, -.14, 2.42, 5.76, .06, 3.5); counter(0, 6.6)
            for i in range(19): [box("ink", -2.7+i*.3, -.18, 2.62+j*.3, .045, .03, .045) for j in range(11)]
            box("mid", 2.55, -1.5, 2.09, 1.1, 1, .42); box("ink", 2.55, -2.02, 2.2, .8, .05, .1); [carton(-2.95+k*.42, -1.7, 2.09, t) for k,t in enumerate(("dark","mid"))]
        # sketching: notice board, pencils, magazines
        with at(4, 15):
            stand(6.8); sign(0); box("ink", 0, -.1, 1.88, 5.95, .16, 4.2); box("paper", 0, -.17, 2.03, 5.65, .04, 3.9); box("light", 0, -.4, 1.72, 6.1, .6, .12)
            for k in range(3): shelf(0, -.5-.3*(2-k), .2+k*.5, 5.8, .4); [box(tone(), -2.55+c*.64, -.62-.3*(2-k), .22+k*.5, .52, .05, .62) for c in range(9)]
            for q in (-2.7,2.65): cyl("mid", q, -.45, 1.84, .16, .34); [beam(t, (q+d,-.45,2.1), (q+d*2.4,-.45,2.75), .05) for d,t in ((-.08,"ink"),(0,"dark"),(.08,"ink"))]
        # padel: an arcade machine
        with at(-4, 24):
            box("dark", 0, -1, 0, 5.3, 2, 6.1); box("ink", 0, -2.02, 1.6, 4.96, .08, 4.5); box("dark", 0, -1.15, 6.1, 5.3, 2.2, 1.2); box("paper", 0, -2.28, 6.17, 4.9, .06, 1.06)
            for s in (-2.62,2.62): add("light", [(s+d,y,z) for d in (-.09,.09) for y,z in ((0,0),(-2.2,0),(-2.35,1),(-3.4,1.3),(-3.4,1.7),(-2.35,1.95),(-2.2,6),(-2.5,6.2),(-2.5,7.3),(0,7.3))], [tuple(range(10)), tuple(range(19,9,-1))]+[(i,10+i,10+(i+1)%10,(i+1)%10) for i in range(10)])
            add("mid", [(-2.5,-2.05,1.72),(2.5,-2.05,1.72),(2.5,-3.35,1.5),(-2.5,-3.35,1.5),(-2.5,-3.35,1.15),(2.5,-3.35,1.15)], [(3,2,1,0),(4,5,2,3)]); box("dark", 0, -2.7, 1, 5, 1.2, .16)
            for q in (-1.6,.6): beam("ink", (q,-2.7,1.6), (q+.06,-2.7,2.05), .07); blob("paper", q+.07, -2.7, 2.12, .15, 1, 1, 0); cyl("ink", q, -2.7, 1.6, .24, .05, n=16)
            for q in (-.7,-.3,1.5,1.9): cyl("paper", q, -2.72, 1.58, .13, .09, n=12)
            box("light", 0, -2.05, .15, 1.9, .08, .8); [box("ink", s, -2.12, .3, .12, .05, .34) for s in (-.4,.4)]
        # movies: television over the checkout, at the back
        with at(2, 33):
            stand(8); sign(0); box("ink", 0, -.2, 2.36, 6.2, .3, 3.72); counter(0, 7.4)
            box("mid", -3.1, -1.6, 2.09, .9, .9, .3); add("paper", [(-3.5,-1.95,2.39),(-2.7,-1.95,2.39),(-2.7,-1.4,2.85),(-3.5,-1.4,2.85)], [(0,1,2,3),(3,2,1,0)]); [bag(-1.9+k*.6, -1.8, 2.09, t) for k,t in enumerate(("dark","mid","ink"))]
        # coffee, slush and hot dogs
        with at(-6.4, 33.8):
            counter(0, 4); box("dark", -1.15, -1.3, 2.09, 1.3, 1.1, 1.7); box("paper", -1.15, -1.88, 3.1, 1, .05, .5); box("ink", -1.15, -1.95, 2.3, .8, .3, .6); [cyl("paper", -1.4+k*.5, -1.95, 2.34, .1, .3, .13, 8) for k in range(2)]
            for k,t in enumerate(("mid","light")): box("ink", .35+k*.85, -1.3, 2.09, .75, .9, .5); cyl(t, .35+k*.85, -1.3, 2.6, .34, 1.15, n=14); cyl("paper", .35+k*.85, -1.3, 3.75, .36, .16, n=14); box("paper", .35+k*.85, -1.8, 2.3, .14, .16, .2)
            for z in (4.5,5.4): box("light", 0, -.4, z, 4, .7, .1)
            for k in range(8): cyl("paper", -1.7+k*.48, -.45, 4.6, .13, .5, .18, 8)
            for j in range(5): cyl(tone(), -1.6+j*.8, -.45, 5.5, .2, .4, n=10)
        # just inside the door: gumballs, papers, baskets
        with at(4.6, -5.6): cyl("ink", 0, 0, 0, .55, .12, n=16); cyl("dark", 0, 0, .1, .09, 1.2, n=8); cyl("mid", 0, 0, 1.3, .42, .5, n=16); blob("paper", 0, 0, 2.3, .58, 1, 1, 0); [blob(tone(), .5*math.cos(a)*math.cos(b), .5*math.sin(a)*math.cos(b), 2.3+.5*math.sin(b), .13, 0, 1, 0) for a in [i*.7 for i in range(9)] for b in (-.7,-.2,.3,.8)]; cyl("ink", 0, 0, 2.82, .3, .16, .12, 12)
        for px, py in ((-7.6,-5.6),(7.6,-10.2)):
            with at(px, py):
                for k in range(3): box("mid", 0, -.5+k*.35, .25+k*.62, 2.2, .3, .08); [(box("paper", -.7+c*.7, -.52+k*.35, .3+k*.62, .58, .06, .72), box("ink", -.7+c*.7, -.56+k*.35, .84+k*.62, .46, .03, .1), box("mid", -.7+c*.7, -.56+k*.35, .48+k*.62, .46, .03, .28)) for c in range(3)]
                for s in (-1.12,1.12): beam("ink", (s,.4,0), (s,.4,2.4), .08); beam("ink", (s,-.6,0), (s,.4,1.9), .06)
        with at(-5, -10.4): cyl("dark", 0, 0, 0, .55, .9, .7, 12); [beam(("ink","mid","dark")[k%3], (0,0,.8), (math.cos(k*2.4)*(.35+k*.05), math.sin(k*2.4)*(.35+k*.05), 3.1-k*.09), .17) for k in range(15)]
    finish("store")

# ─── 5. The platform every project steps out on to ───
def station():
    with part("cab"): train_car(True)
    with part("coach"):
        train_car(False, False); box("ink", 0, -.9, .5, .84, .03, 1.27)   # the way in, behind two sliding leaves
    for name, s in (("leaf_l",-1),("leaf_r",1)):
        with part(name): box("light", s*.21, -.925, .5, .41, .03, 1.25); box("ink", s*.21, -.945, 1.0, .24, .02, .56)
    with part("platform"):
        box("paper", 18.2, -.9, -.62, 43.6, 4.9, .45); box("ink", 18.2, -3.37, -.32, 43.6, .05, .06); box("dark", 18.2, -.9, -.95, 43.2, 4.5, .35)
        for k in range(72): box("mid", -3.3+k*.6, 1.1, -.17, .5, .34, .025)
        for y in (2.6,4.4): box("ink", 18, y, -1.42, 45, .12, .14)
        for k in range(44): box("mid", -3.2+k, 3.5, -1.5, .4, 3, .1)
        with at(3.7, .2): cyl("ink", 0, 0, -.17, .16, .3, n=10); beam("ink", (0,0,0), (0,0,4.4), .11); beam("ink", (-.6,0,4.3), (.6,0,4.3), .08); [lathe("bulb", q, 0, [(.1,3.72),(.27,3.85),(.27,4.05),(.12,4.22)], 12) for q in (-.6,.6)]
        with at(7.4, .3):
            box("mid", 0, 0, .55, 2.6, .8, .1); box("mid", 0, .4, .8, 2.6, .08, .6); [box("ink", q, 0, -.17, .1, .7, .75) for q in (-1.05,1.05)]
    with part("tunnel"):
        box("mid", -4.1, 3.6, -1.6, 1.2, 5, 6.2); box("paper", -4.1, 3.6, 4.6, 1.5, 5.4, .34); box("paper", -4.1, 1.12, -1.6, 1.3, .12, .5)
        for k in range(7): box("light", -4.1, 1.08, -1+k*.8, 1.22, .04, .05)
        arch = [(2,-1.5),(5.2,-1.5),(5.2,1.9)]+[(3.6+1.6*math.cos(a*math.pi/10),1.9+1.6*math.sin(a*math.pi/10)) for a in range(1,10)]+[(2,1.9)]
        add("ink", [(-3.48,y,z) for y,z in arch], [tuple(range(len(arch)))])
        for a in range(11): q = a*math.pi/10; beam("paper", (-3.45,3.6+1.72*math.cos(q),1.9+1.72*math.sin(q)), (-3.45,3.6+2.05*math.cos(q),1.9+2.05*math.sin(q)), .3)
    finish("station")

only = sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []   # e.g. blender -b --python blender/build.py -- store
for scene in (crossing, objects, bay, store, station):
    if not only or scene.__name__ in only: scene()
