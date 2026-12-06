"""Build Siddique's stylised character in Blender and export public/models/siddique.glb.

Run with Blender's Python (bpy 4.2):
    python tools/blender/build_character.py

Likeness notes (from his reference photos, which are NOT kept in this repo):
  163 cm, stocky build, dense wavy-curly black hair with volume on top and a fringe
  falling forward, short faded sides, short full beard (denser on the chin) joined to
  the moustache, thick brows, olive-green see-through rectangular glasses with small
  metal rivets. Outfit: oversized black hoodie, olive wide-leg trousers gathered at the
  ankle, chunky white trainers. Brief extras: silver AirPods Max round the neck and a
  crossbody strap to the leather travel purse (the purse itself stays procedural in the
  game because it opens on the bench).

Rig: bones use the SAME names and rest positions as the game's procedural skeleton
(buildCharacter in src/main.js), so the game binds this skinned mesh straight to its
own joints and every procedural move (walk, run, wave, sit, purse handling) deforms it.
Skin weights are computed here from simple per-part rules.

Also exported: 'WindowHead', an unskinned copy of the head (origin = head joint) used
for the plane-window shot in the flight cinematic.

Everything is authored in GAME coordinates (x = his left, y up, z = forward).
"""
import bpy, bmesh, math, os, random
from mathutils import Vector, Matrix

OUT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'models'))
random.seed(163)

# ----------------------------------------------------------------------------- joints
# rest positions in the hero root's space (must match buildCharacter in src/main.js)
JOINTS = {
    'hips': ((0, .89, 0), None), 'spine': ((0, .94, 0), 'hips'), 'chest': ((0, 1.14, 0), 'spine'),
    'neck': ((0, 1.40, 0), 'chest'), 'head': ((0, 1.49, 0), 'neck'),
}
for k, s in (('L', 1), ('R', -1)):
    JOINTS['sh' + k] = ((s * .215, 1.33, 0), 'chest')
    JOINTS['el' + k] = ((s * .215, 1.06, 0), 'sh' + k)
    JOINTS['hip' + k] = ((s * .088, .86, 0), 'hips')
    JOINTS['kn' + k] = ((s * .088, .45, 0), 'hip' + k)
    JOINTS['an' + k] = ((s * .088, .065, 0), 'kn' + k)
BONES = list(JOINTS.keys())


def g2b(x, y, z): return (x, -z, y)
def b2g(v): return (v[0], v[2], -v[1])
def sstep(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a))) if b != a else (1.0 if x >= a else 0.0)
    return t * t * (3 - 2 * t)
def lerp(a, b, t): return a + (b - a) * t


_mats = {}
def mat(name):
    if name not in _mats:
        m = bpy.data.materials.new(name); _mats[name] = m
    return _mats[name]


# ----------------------------------------------------------------------------- mesh helpers
PARTS = []   # (object, weight_rule)

def new_obj(name, bm, material, rule, subsurf=0, smooth=True, solidify=0.0):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    me.materials.append(mat(material))
    for p in me.polygons: p.use_smooth = smooth
    bpy.context.view_layer.objects.active = o
    if solidify:
        m = o.modifiers.new('sol', 'SOLIDIFY'); m.thickness = solidify; m.offset = 1.0
        bpy.ops.object.modifier_apply(modifier=m.name)
    if subsurf:
        m = o.modifiers.new('sub', 'SUBSURF'); m.levels = subsurf; m.render_levels = subsurf
        bpy.ops.object.modifier_apply(modifier=m.name)
    PARTS.append((o, rule))
    return o


def superellipse(a, e):
    c, s = math.cos(a), math.sin(a)
    return (math.copysign(abs(c) ** (2 / e), c), math.copysign(abs(s) ** (2 / e), s))


def loft(name, rings, material, rule, n=24, e=2.0, subsurf=1, cap=(True, True)):
    """rings: (y, cx, cz, rx, rz), bottom to top. Ring around the vertical axis."""
    bm = bmesh.new(); R = []
    for (y, cx, cz, rx, rz) in rings:
        ring = []
        for i in range(n):
            sx, sz = superellipse(2 * math.pi * i / n, e)
            ring.append(bm.verts.new(g2b(cx + rx * sx, y, cz + rz * sz)))
        R.append(ring)
    for a, b in zip(R, R[1:]):
        for i in range(n):
            bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    for idx, on in ((0, cap[0]), (-1, cap[1])):
        if not on: continue
        y, cx, cz, rx, rz = rings[idx]
        c = bm.verts.new(g2b(cx, y, cz)); ring = R[idx]
        for i in range(n): bm.faces.new((ring[i], ring[(i + 1) % n], c))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return new_obj(name, bm, material, rule, subsurf)


def ellipsoid(name, c, r, material, rule, rot=(0, 0, 0), seg=20, rings=12, subsurf=0):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=1.0)
    rx, ry, rz = r
    M = Matrix.Rotation(rot[0], 4, 'X') @ Matrix.Rotation(rot[1], 4, 'Y') @ Matrix.Rotation(rot[2], 4, 'Z')
    for v in bm.verts:
        g = (v.co.x, v.co.z, -v.co.y)                     # blender unit sphere -> game unit sphere
        p = M @ Vector((g[0] * rx, g[1] * ry, g[2] * rz))   # rotation in game axes
        v.co = Vector(g2b(c[0] + p.x, c[1] + p.y, c[2] + p.z))
    return new_obj(name, bm, material, rule, subsurf)


def rbox(name, c, size, material, rule, bev=.01, rot=(0, 0, 0)):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    o = new_obj(name, bm, material, rule)
    o.scale = (size[0], size[2], size[1])
    o.rotation_euler = (rot[0], rot[2], -rot[1])
    o.location = g2b(*c)
    bpy.context.view_layer.objects.active = o
    o.select_set(True); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); o.select_set(False)
    if bev:
        m = o.modifiers.new('bev', 'BEVEL'); m.width = bev; m.segments = 3
        bpy.ops.object.modifier_apply(modifier=m.name)
        for p in o.data.polygons: p.use_smooth = True
    return o


def sweep(name, pts, material, rule, w=.01, t=None, n=8, closed=False, normal_fn=None):
    """Sweep an elliptical section (w across, t thick) along game-space points."""
    t = t or w
    bm = bmesh.new(); R = []; N = len(pts)
    for i, p in enumerate(pts):
        p = Vector(p)
        a = Vector(pts[(i - 1) % N] if (closed or i > 0) else pts[i]); b = Vector(pts[(i + 1) % N] if (closed or i < N - 1) else pts[i])
        T = (b - a).normalized()
        nn = Vector(normal_fn(p)) if normal_fn else (Vector((0, 1, 0)) if abs(T.y) < .9 else Vector((1, 0, 0)))
        Nn = (nn - T * nn.dot(T)).normalized(); B = T.cross(Nn)
        ring = []
        for k in range(n):
            a_ = 2 * math.pi * k / n
            q = p + Nn * (math.cos(a_) * t) + B * (math.sin(a_) * w)
            ring.append(bm.verts.new(g2b(*q)))
        R.append(ring)
    pairs = list(zip(R, R[1:])) + ([(R[-1], R[0])] if closed else [])
    for A, Bq in pairs:
        for k in range(n): bm.faces.new((A[k], A[(k + 1) % n], Bq[(k + 1) % n], Bq[k]))
    if not closed:
        for ring in (R[0], R[-1]): bm.faces.new(ring)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return new_obj(name, bm, material, rule)


def catmull(P, samples=10):
    out = []
    P = [Vector(p) for p in P]; P = [P[0]] + P + [P[-1]]
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1], P[i], P[i + 1], P[i + 2]
        for s in range(samples):
            t = s / samples
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3))
    out.append(P[-2]); return [tuple(v) for v in out]


# ----------------------------------------------------------------------------- weight rules
def W(**k): return k
def rigid(b): return lambda p: W(**{b: 1.0})

TORSO = [  # (y, rx, rz, cz)
    (.735, .18, .122, 0), (.748, .19, .13, 0), (.778, .19, .133, 0), (.795, .2, .143, .005),
    (.88, .204, .15, .01), (.98, .205, .156, .012), (1.08, .205, .153, .01), (1.18, .204, .146, .008),
    (1.26, .196, .134, 0), (1.32, .178, .12, -.005), (1.365, .145, .1, -.01), (1.395, .1, .085, -.01), (1.415, .066, .064, -.008)]
TORSO_E = 2.7

def torso_ring(y):
    for a, b in zip(TORSO, TORSO[1:]):
        if a[0] <= y <= b[0]:
            t = (y - a[0]) / (b[0] - a[0]); return tuple(lerp(a[i], b[i], t) for i in range(1, 4))
    return TORSO[0][1:] if y < TORSO[0][0] else TORSO[-1][1:]

def torso_surface(y, ang, off=0.0):
    rx, rz, cz = torso_ring(y); sx, sz = superellipse(math.radians(ang), TORSO_E)
    p = Vector((rx * sx, y, cz + rz * sz)); n = Vector((p.x, 0, p.z - cz)).normalized()
    return tuple(p + n * off)

def torso_rule(p):
    x, y, z = p
    if y < .96: w = {'hips': 1.0}
    elif y < 1.04: t = sstep(.96, 1.04, y); w = {'hips': 1 - t, 'spine': t}
    elif y < 1.10: w = {'spine': 1.0}
    elif y < 1.18: t = sstep(1.10, 1.18, y); w = {'spine': 1 - t, 'chest': t}
    else: w = {'chest': 1.0}
    if abs(x) > .11 and y > 1.2:   # shoulders follow the arm a little (wave, swing)
        side = 'L' if x > 0 else 'R'
        d = (Vector(p) - Vector(JOINTS['sh' + side][0])).length
        ws = .55 * (1 - sstep(.05, .16, d))
        if ws > 0:
            w = {k: v * (1 - ws) for k, v in w.items()}; w['sh' + side] = ws
    return w

def arm_rule(side):
    def f(p):
        y = p[1]
        if y > 1.12: w = {'sh' + side: 1.0}
        elif y > .99: t = sstep(.99, 1.12, y); w = {'sh' + side: t, 'el' + side: 1 - t}
        else: w = {'el' + side: 1.0}
        wc = sstep(1.30, 1.39, y) * .7
        if wc: w = {k: v * (1 - wc) for k, v in w.items()}; w['chest'] = wc
        return w
    return f

def leg_rule(side):
    def f(p):
        y = p[1]
        if y >= .90: return {'hips': 1.0}
        if y >= .78: t = sstep(.78, .90, y); return {'hips': t, 'hip' + side: 1 - t}
        if y >= .52: return {'hip' + side: 1.0}
        if y >= .40: t = sstep(.40, .52, y); return {'hip' + side: t, 'kn' + side: 1 - t}
        return {'kn' + side: 1.0}
    return f

def pelvis_rule(p):
    x, y, z = p
    wl = sstep(.86, .74, y)
    if wl <= 0: return {'hips': 1.0}
    sl = sstep(-.03, .03, x)
    return {'hips': 1 - wl, 'hipL': wl * sl, 'hipR': wl * (1 - sl)}

def neck_rule(p):
    y = p[1]; wc = 1 - sstep(1.38, 1.43, y); wh = sstep(1.44, 1.49, y)
    return {'chest': wc, 'neck': max(0.0, 1 - wc - wh), 'head': wh}


# ----------------------------------------------------------------------------- head
HC = Vector((0, 1.535, .005)); HR = Vector((.098, .125, .112))

def head_point(u):
    """unit-sphere direction (game axes) -> sculpted head surface point"""
    x, y, z = u
    cheek = sstep(-.05, -.45, y) * (1 - sstep(-.7, -.98, y))
    x *= 1 + .1 * cheek                                   # full cheeks
    x *= 1 - .18 * sstep(-.75, -1.0, y)                   # rounder chin
    if y < -.45 and z > .2: z += .1 * (-.45 - y) * z      # chin forward
    if z < -.35 and y > -.2: z *= .95                      # slightly flatter back
    return Vector((HC.x + x * HR.x, HC.y + y * HR.y, HC.z + z * HR.z))

def surf(x, y):
    """approx. z of the face surface at game (x, y)"""
    ux, uy = (x - HC.x) / HR.x, (y - HC.y) / HR.y
    return HC.z + HR.z * math.sqrt(max(0.0, 1 - ux * ux - uy * uy))

def head_region(name, material, keep, offset, solid=0.0, rule=rigid('head'), seg=40, rings=28, subsurf=0, face_mat=None, mask=None):
    """A region of the sculpted head surface, pushed out by offset(u). face_mat(u) -> extra material name or None."""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=1.0)
    U = {}; dead = []
    for v in bm.verts:
        u = Vector((v.co.x, v.co.z, -v.co.y)); U[v] = u
        if keep and not keep(u): dead.append(v); continue
        p = head_point(u); n = (p - HC); n = Vector((n.x / HR.x ** 2, n.y / HR.y ** 2, n.z / HR.z ** 2)).normalized()
        off = offset(u) if offset else 0.0
        v.co = Vector(g2b(*(p + (off if isinstance(off, Vector) else n * off))))
    if mask:   # drop the parts sunk under the skin (keep one ring of margin)
        dset = set(dead)
        hidden = {v for v in bm.verts if v not in dset and mask(U[v]) <= 1e-4}
        dead += [v for v in hidden if all(e.other_vert(v) in hidden or e.other_vert(v) in dset for e in v.link_edges)]
    extra = []
    if face_mat:
        deadset = set(dead)
        for f in bm.faces:
            if any(v in deadset for v in f.verts): continue
            c = sum((U[v] for v in f.verts), Vector()) / len(f.verts)
            m = face_mat(c)
            if m:
                if m not in extra: extra.append(m)
                f.material_index = 1 + extra.index(m)
    if dead: bmesh.ops.delete(bm, geom=dead, context='VERTS')
    o = new_obj(name, bm, material, rule, subsurf=0)
    for m in extra: o.data.materials.append(mat(m))
    bpy.context.view_layer.objects.active = o
    if solid:
        m = o.modifiers.new('sol', 'SOLIDIFY'); m.thickness = solid; m.offset = 1.0; m.material_offset = 0
        bpy.ops.object.modifier_apply(modifier=m.name)
    if subsurf:
        m = o.modifiers.new('sub', 'SUBSURF'); m.levels = subsurf; bpy.ops.object.modifier_apply(modifier=m.name)
    for p_ in o.data.polygons: p_.use_smooth = True
    return o

HEAD_PARTS = []

def hair_line(u):
    x, y, z = u
    f = sstep(.3, .75, z); b = sstep(-.1, -.5, z)
    side = .2 - .26 * sstep(.72, .86, abs(x)) * sstep(.02, .12, z) * (1 - sstep(.38, .5, z))   # short sideburns
    return lerp(lerp(side, .6 + .06 * sstep(.15, .6, abs(x)), f), -.46, b)

def hairline(u):
    return u[1] > hair_line(u)

def hair_mask(u):
    L = hair_line(u); return sstep(L - .09, L + .09, u[1])

def hair_off(u):
    """thin faded sides and back; wavy volume that grows UP and FORWARD on top (not outward).
    Outside the hairline the shell sinks under the skin, so the edge is a smooth curve."""
    x, y, z = u
    n = Vector((x / HR.x, y / HR.y, z / HR.z)).normalized()
    top = sstep(.5, .95, y) * (1 - .5 * sstep(-.1, -.6, z))
    front = sstep(.1, .7, z) * sstep(.58, .88, y)
    m = hair_mask(u)
    return n * lerp(-.014, .0035 + .004 * top, m) + Vector((0, .026 * top + .005 * front, .012 * front)) * m

def hair_faded(u):
    return 'hairFade' if u[1] < .42 else None

def beard_mask(u):
    x, y, z = u
    L = lerp(-.08, -.33, sstep(.3, .8, z))
    m = sstep(L + .1, L - .1, y) * sstep(-.36, -.1, z)
    hole = sstep(.3, .18, abs(x)) * sstep(-.62, -.54, y) * sstep(-.33, -.41, y) * sstep(.66, .82, z)
    return m * (1 - hole)

def beard_keep(u):
    return beard_mask(u) > 0 or u[1] < .1

def beard_off(u):
    x, y, z = u
    t = .003 + .01 * sstep(-.55, -.95, y) * sstep(-.1, .6, z) + .003 * sstep(-.3, -.7, y)
    return lerp(-.014, t, beard_mask(u))


def build_head():
    hp = []
    hp.append(head_region('Head', 'skin', None, None, seg=36, rings=24, subsurf=1))
    hp.append(head_region('HairShell', 'hair', lambda u: u[1] > -.6, hair_off, solid=.004, seg=46, rings=30, face_mat=hair_faded, subsurf=1, mask=hair_mask))
    hp.append(head_region('Beard', 'beard', lambda u: u[1] < .15 and u[2] > -.45, beard_off, solid=.003, seg=48, rings=32, subsurf=1, mask=beard_mask))
    # curls: clumps over the crown and a fringe that falls forward (to his right)
    dirs = []; N = 420
    for i in range(N):
        y = 1 - 2 * (i + .5) / N; r = math.sqrt(1 - y * y); a = i * 2.39996
        u = Vector((math.cos(a) * r, y, math.sin(a) * r))
        if u.y > .6 and hairline(u) and (u.z > -.2 or u.y > .8): dirs.append(u)
    for k, u in enumerate(dirs):
        p = head_point(u)
        base = p + hair_off(u) * .92
        fr = sstep(.55, .85, u.z) * (1 - sstep(.6, .82, u.y))     # fringe zone
        base += Vector((-.01 * fr, -.01 * fr, .006 * fr))
        s = random.uniform(.013, .019) * (1.0 + .2 * sstep(.6, .95, u.y))
        c = tuple(base)
        hp.append(ellipsoid('Curl%d' % k, c, (s, s * random.uniform(.75, 1.0), s * random.uniform(.8, 1.1)), 'hair', rigid('head'),
                            rot=(random.uniform(0, 6), random.uniform(0, 6), random.uniform(0, 6)), seg=8, rings=5))
    # face
    for s in (1, -1):
        ex, ey = s * .036, 1.545; ez = surf(ex, ey) - .003
        hp.append(ellipsoid('Eye', (ex, ey, ez), (.016, .0105, .008), 'eyeWhite', rigid('head'), seg=16, rings=10))
        hp.append(ellipsoid('Iris', (ex - s * .002, ey - .001, ez + .0055), (.0072, .0078, .004), 'iris', rigid('head'), seg=12, rings=8))
        hp.append(ellipsoid('Glint', (ex - s * .0005 + .002, ey + .003, ez + .0085), (.0018, .0018, .001), 'glint', rigid('head'), seg=6, rings=4))
        bx, by = s * .039, 1.582
        hp.append(ellipsoid('Brow', (bx, by, surf(bx, by) + .0025), (.024, .0075, .007), 'brow', rigid('head'), rot=(0, 0, s * -.1), seg=12, rings=6))
        hp.append(ellipsoid('Ear', (s * .1, 1.528, -.004), (.011, .03, .021), 'skin', rigid('head'), rot=(0, s * .25, 0), seg=12, rings=8))
        hp.append(ellipsoid('Nostril', (s * .0135, 1.508, surf(s * .0135, 1.508) + .006), (.0105, .0085, .009), 'skin', rigid('head'), seg=10, rings=6))
    hp.append(ellipsoid('NoseBridge', (0, 1.532, surf(0, 1.532) + .004), (.0125, .028, .012), 'skin', rigid('head'), rot=(-.25, 0, 0), seg=12, rings=8))
    hp.append(ellipsoid('NoseTip', (0, 1.512, surf(0, 1.512) + .013), (.0155, .014, .0135), 'skin', rigid('head'), seg=12, rings=8))
    hp.append(ellipsoid('Lip', (0, 1.474, surf(0, 1.474) + .006), (.019, .0055, .007), 'lip', rigid('head'), seg=12, rings=6))
    for i in range(7):   # moustache arc, joined to the beard at the mouth corners
        t = (i / 6) * 2 - 1; x = t * .031; y = 1.4905 - .012 * t * t
        hp.append(ellipsoid('Mous', (x, y, surf(x, y) + .007 - .004 * t * t), (.011, .0065, .0065), 'beard', rigid('head'), rot=(0, 0, -t * .35), seg=10, rings=6))
    hp.append(ellipsoid('Goatee', (0, 1.432, surf(0, 1.44) - .004), (.03, .022, .02), 'beard', rigid('head'), seg=14, rings=8))
    # glasses: olive-green see-through rectangular frames with silver rivets
    for s in (1, -1):
        cx, cy, cz = s * .038, 1.546, .124
        pts = []; w, h, r = .023, .0175, .008
        for (qx, qy, a0) in ((w - r, h - r, 0), (-(w - r), h - r, 90), (-(w - r), -(h - r), 180), (w - r, -(h - r), 270)):
            for k in range(5):
                a = math.radians(a0 + 90 * k / 4)
                px = qx + r * math.cos(a); py = qy + r * math.sin(a)
                wrap = -s * .12 * (px * s) / w      # lenses wrap slightly round the face
                pts.append((cx + px, cy + py, cz + wrap * .02))
        hp.append(sweep('Frame', pts, 'frame', rigid('head'), w=.0034, t=.0028, n=6, closed=True, normal_fn=lambda p: (0, 0, 1)))
        bm = bmesh.new(); vs = [bm.verts.new(g2b(p[0], p[1], p[2] - .002)) for p in pts]; bm.faces.new(vs)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        hp.append(new_obj('Lens', bm, 'lens', rigid('head')))
        hp.append(ellipsoid('Rivet', (cx + s * .017, cy + .013, cz + .004), (.0022, .0022, .0015), 'rivet', rigid('head'), seg=8, rings=4))
        tp = [(cx + s * .0235, cy + .008, cz - .004), (s * .094, 1.552, .07), (s * .104, 1.548, .0), (s * .102, 1.535, -.028)]
        hp.append(sweep('Temple', catmull(tp, 6), 'frame', rigid('head'), w=.0028, t=.0022, n=6))
    hp.append(sweep('Bridge', catmull([(.0148, 1.556, .125), (0, 1.559, .127), (-.0148, 1.556, .125)], 5), 'frame', rigid('head'), w=.0026, t=.0022, n=6))
    return hp


# ----------------------------------------------------------------------------- body
def build_body():
    # neck
    loft('Neck', [(1.36, 0, -.008, .05, .05), (1.44, 0, -.006, .049, .05), (1.50, 0, -.004, .046, .048)], 'skin', neck_rule, n=16)
    # oversized black hoodie
    loft('Hoodie', [(y, 0, cz, rx, rz) for (y, rx, rz, cz) in TORSO], 'hoodie', torso_rule, n=28, e=TORSO_E)
    for (y0, y1) in ((.735, .78),):   # ribbed hem band
        loft('Hem', [(y0 - .001, 0, 0, .184, .126), (y1, 0, 0, .193, .135)], 'hoodieDark', torso_rule, n=28, e=TORSO_E, cap=(False, False))
    # hood bunched behind the neck
    bm = bmesh.new()
    bmesh.ops.create_circle(bm, segments=1, radius=1)  # placeholder to init
    bm.free()
    bm = bmesh.new(); R = []; n1, n2 = 28, 10
    for i in range(n1):
        a = 2 * math.pi * i / n1; ca, sa = math.cos(a), math.sin(a)
        back = sstep(.1, -.9, sa)                       # 0 at front, 1 at back
        maj = .078 + .036 * back; mn = .013 + .034 * back
        cy = 1.384 + .03 * back
        ring = []
        for j in range(n2):
            b = 2 * math.pi * j / n2
            rr = maj + mn * math.cos(b)
            ring.append(bm.verts.new(g2b(ca * rr * 1.18, cy + mn * math.sin(b) * 1.1, -.012 + sa * rr * 1.05)))
        R.append(ring)
    for i in range(n1):
        A, B = R[i], R[(i + 1) % n1]
        for j in range(n2): bm.faces.new((A[j], A[(j + 1) % n2], B[(j + 1) % n2], B[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    new_obj('Hood', bm, 'hoodie', rigid('chest'), subsurf=1)
    # kangaroo pocket + small white chest mark
    py = .905; rx, rz, cz = torso_ring(py)
    rbox('Pocket', (0, py, cz + rz + .004), (.24, .12, .016), 'hoodieDark', torso_rule, bev=.007)
    ly = 1.215; rx, rz, cz = torso_ring(ly); sx = .085
    fz = cz + rz * (1 - (sx / rx) ** TORSO_E) ** (1 / TORSO_E)
    rbox('Mark', (sx, ly, fz + .001), (.022, .007, .004), 'logo', torso_rule, bev=.002)
    # sleeves (dropped shoulders), cuffs and hands
    for k, s in (('L', 1), ('R', -1)):
        rings = [(1.385, .205, 0, .045, .05), (1.35, .215, 0, .07, .073), (1.27, .222, 0, .072, .072), (1.17, .226, .0, .07, .07),
                 (1.07, .227, .003, .067, .067), (.98, .227, .006, .063, .063), (.905, .226, .008, .059, .059), (.88, .226, .008, .057, .057)]
        loft('Sleeve' + k, [(y, s * cx, cz, rx, rz) for (y, cx, cz, rx, rz) in rings], 'hoodie', arm_rule(k), n=18)
        loft('Cuff' + k, [(.885, s * .226, .008, .05, .05), (.868, s * .226, .008, .048, .048), (.835, s * .226, .007, .045, .045), (.83, s * .226, .007, .04, .04)],
             'hoodieDark', arm_rule(k), n=16)
        hx = s * .226
        ellipsoid('Palm' + k, (hx, .792, .012), (.022, .045, .04), 'skin', rigid('el' + k), seg=14, rings=10)
        ellipsoid('Fingers' + k, (hx + s * .002, .742, .02), (.02, .034, .036), 'skin', rigid('el' + k), rot=(.28, 0, 0), seg=14, rings=10)
        ellipsoid('Thumb' + k, (hx - s * .012, .786, .05), (.013, .029, .013), 'skin', rigid('el' + k), rot=(.5, 0, s * .25), seg=10, rings=8)
    # pelvis filler + olive wide-leg trousers gathered at the ankle
    ellipsoid('Pelvis', (0, .85, .005), (.185, .1, .132), 'trousers', pelvis_rule, seg=24, rings=14)
    for k, s in (('L', 1), ('R', -1)):
        rings = [(.93, .095, 0, .085, .095), (.86, .1, .005, .095, .105), (.72, .105, .01, .1, .108), (.58, .105, .012, .098, .104),
                 (.45, .105, .015, .096, .1), (.32, .106, .015, .097, .1), (.2, .107, .015, .098, .1), (.135, .107, .015, .094, .096),
                 (.105, .104, .012, .075, .08), (.09, .103, .012, .068, .072)]
        loft('Leg' + k, [(y, s * cx, cz, rx, rz) for (y, cx, cz, rx, rz) in reversed(rings)], 'trousers', leg_rule(k), n=20)
        # chunky white trainers with cloud-pod soles
        x = s * .1; r = rigid('an' + k)
        rbox('Sole' + k, (x, .021, .048), (.114, .042, .268), 'sole', r, bev=.016)
        for zz in (-.06, -.005, .05, .105):
            for side in (1, -1):
                rbox('Pod' + k, (x + side * .058, .016, zz), (.008, .02, .038), 'soleAccent', r, bev=0)
        up = ellipsoid('Upper' + k, (x, .062, .04), (.051, .05, .12), 'shoe', r, seg=22, rings=14)
        for v in up.data.vertices:
            if v.co.z < .035: v.co.z = .035
        ellipsoid('Toe' + k, (x, .052, .118), (.047, .034, .062), 'shoe', r, seg=18, rings=10)
        ellipsoid('Heel' + k, (x, .07, -.05), (.046, .042, .04), 'shoeAccent', r, seg=16, rings=10)
        sweep('Collar' + k, [(x + .043 * math.cos(a), .104, -.015 + .05 * math.sin(a)) for a in [2 * math.pi * i / 16 for i in range(16)]],
              'collar', r, w=.009, t=.007, n=6, closed=True)
        for i, (zz, yy) in enumerate(((.035, .107), (.06, .1), (.085, .09))):
            rbox('Lace' + k, (x, yy, zz), (.042, .004, .009), 'lace', r, bev=.0015, rot=(-.35, 0, 0))
    # AirPods Max resting round the neck
    cups = []
    for s in (1, -1):
        c = (s * .088, 1.345, .1)
        rbox('Cup', c, (.056, .07, .03), 'silver', rigid('chest'), bev=.014, rot=(-.42, s * .38, 0))
        q = Matrix.Rotation(-.42, 4, 'X') @ Matrix.Rotation(s * .38, 4, 'Y')
        cb = Vector(c) + (q @ Vector((0, 0, -.022)))
        rbox('Cushion', tuple(cb), (.05, .062, .013), 'cushion', rigid('chest'), bev=.006, rot=(-.42, s * .38, 0))
        cups.append(Vector(c) + (q @ Vector((0, .034, 0))))
    L, Rr = cups[0], cups[1]
    band = [tuple(L), (.103, 1.425, .01), (.07, 1.445, -.085), (0, 1.452, -.112), (-.07, 1.445, -.085), (-.103, 1.425, .01), tuple(Rr)]
    sweep('Band', catmull(band, 6), 'silver', rigid('chest'), w=.007, t=.0055, n=8)
    sweep('Canopy', catmull(band[1:-1], 6), 'cushion', rigid('chest'), w=.013, t=.003, n=8)
    # crossbody strap: right shoulder -> left hip, where the game's purse hangs
    def path(ctrl):
        pts = [torso_surface(y, a, .011) for (y, a) in [(y, a) for (y, a) in ctrl]]
        return catmull(pts, 6)
    top = [(1.376, 168)]
    front = top + [(1.31, 125), (1.2, 100), (1.08, 78), (.97, 45), (.905, 12)]
    back = top + [(1.31, 212), (1.2, 245), (1.08, 278), (.97, 318), (.905, 348)]
    nf = lambda p: (p[0], 0, p[2])
    sweep('StrapF', path(front), 'strap', torso_rule, w=.012, t=.0035, n=6, normal_fn=nf)
    sweep('StrapB', path(back)[1:], 'strap', torso_rule, w=.012, t=.0035, n=6, normal_fn=nf)


# ----------------------------------------------------------------------------- assemble
def build():
    bpy.ops.wm.read_factory_settings(use_empty=True); _mats.clear(); PARTS.clear()
    head_parts = build_head()
    build_body()

    # weights
    import collections; cnt = collections.Counter()
    for o, _ in PARTS: cnt[''.join(c for c in o.name if not c.isdigit()).split('.')[0]] += len(o.data.vertices)
    print('PARTS', cnt.most_common(12))
    for o, rule in PARTS:
        groups = {b: o.vertex_groups.new(name=b) for b in BONES}
        for v in o.data.vertices:
            p = b2g(o.matrix_world @ v.co)
            w = rule(p); tot = sum(w.values()) or 1.0
            for b, val in w.items():
                if val > 1e-4: groups[b].add([v.index], val / tot, 'REPLACE')

    # window head: unskinned copy of the head parts, origin at the head joint
    hj = Vector(JOINTS['head'][0])
    copies = []
    for o in head_parts:
        c = o.copy(); c.data = o.data.copy(); bpy.context.collection.objects.link(c)
        c.vertex_groups.clear(); copies.append(c)
    bpy.ops.object.select_all(action='DESELECT')
    for c in copies: c.select_set(True)
    bpy.context.view_layer.objects.active = copies[0]; bpy.ops.object.join()
    wh = bpy.context.view_layer.objects.active; wh.name = 'WindowHead'
    dec = wh.modifiers.new('dec', 'DECIMATE'); dec.ratio = .4; bpy.ops.object.modifier_apply(modifier=dec.name)
    for v in wh.data.vertices: v.co -= Vector(g2b(*hj))

    # one skinned mesh for the body
    bpy.ops.object.select_all(action='DESELECT')
    for o, _ in PARTS: o.select_set(True)
    bpy.context.view_layer.objects.active = PARTS[0][0]; bpy.ops.object.join()
    body = bpy.context.view_layer.objects.active; body.name = 'Siddique'

    # armature with the game's joint names
    arm_data = bpy.data.armatures.new('Rig'); arm = bpy.data.objects.new('Rig', arm_data)
    bpy.context.collection.objects.link(arm); bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    for name, (pos, parent) in JOINTS.items():
        eb = arm_data.edit_bones.new(name); eb.head = g2b(*pos)
        eb.tail = g2b(pos[0], pos[1] + .06, pos[2])
    for name, (pos, parent) in JOINTS.items():
        if parent: arm_data.edit_bones[name].parent = arm_data.edit_bones[parent]
    bpy.ops.object.mode_set(mode='OBJECT')
    body.parent = arm
    mod = body.modifiers.new('Armature', 'ARMATURE'); mod.object = arm

    bpy.context.scene['sidRig'] = 'standin-v1'
    stats = (len(body.data.vertices), len(body.data.polygons), len(wh.data.vertices))
    print('body verts/faces', stats[0], stats[1], 'window head verts', stats[2])
    bpy.ops.object.select_all(action='SELECT')
    path = os.path.join(OUT, 'siddique.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True, export_apply=False, export_skins=True,
                              export_animations=False, export_materials='EXPORT', export_normals=True, export_extras=True,
                              export_texcoords=False)
    print('wrote', path, os.path.getsize(path), 'bytes')


if __name__ == '__main__':
    build()
