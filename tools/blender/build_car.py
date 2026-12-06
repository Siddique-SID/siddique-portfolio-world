"""Siddique's car: an ORIGINAL fully modified performance coupe in British cherry red.

Not a replica of any real make: no manufacturer grille, badges or signature lines. It has the
attitude he asked for: wide body, front splitter, side skirts, diffuser, swan-neck GT wing,
quad exhausts, deep-dish multi-spoke wheels with red calipers, slim LED lights.

    python tools/blender/build_car.py      # writes public/models/car.glb

GAME coordinates: x = width, y up, z = forward (nose at +z). Length 4.8 m, width ~2.0 m.
Objects: 'Body' (one mesh, materials below) and four wheels 'Wheel_FL/FR/RL/RR' whose origin
is the hub, so the game can spin and steer them.
Materials: paint, carbon, glass, trim, grille, lightW, lightR, chrome, tire, rim, caliper, disc, plate.
"""
import bpy, bmesh, math, os, sys
from mathutils import Vector, Matrix
sys.path.insert(0, os.path.dirname(__file__))
from build_world import reset, mat, g2b, box, cyl, sphere  # noqa: E402

OUT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'models'))
WR, WX, WZF, WZR = .35, .86, 1.43, -1.43        # wheel radius, track half, axle positions

# stations along z: (z, W half-width, yb bottom, ys shoulder/beltline, yr top, Wc cabin half-width or 0)
ST = [
    (2.43, .66, .26, .42, .43, 0), (2.37, .84, .2, .55, .55, 0), (2.2, .94, .17, .655, .655, 0),
    (1.92, .99, .16, .73, .725, 0), (1.55, 1.00, .16, .785, .78, 0), (1.20, .99, .16, .83, .83, 0),
    (.92, .975, .16, .855, .865, 0), (.62, .965, .16, .87, 1.06, .72), (.30, .96, .16, .885, 1.24, .68),
    (0.0, .96, .16, .895, 1.335, .655), (-.45, .965, .16, .90, 1.36, .64), (-.90, .985, .16, .905, 1.29, .63),
    (-1.30, 1.0, .16, .915, 1.14, .625), (-1.62, 1.0, .17, .925, 1.0, .62), (-1.90, .99, .18, .93, .955, 0),
    (-2.15, .96, .2, .92, .945, 0), (-2.32, .90, .26, .88, .90, 0), (-2.40, .80, .33, .80, .82, 0)]


def section(z, W, yb, ys, yr, Wc, n=40):
    """closed cross-section contour (x, y) for one station, counter-clockwise from bottom centre"""
    pts = []
    # half contour on +x side: bottom centre -> bottom corner -> side -> shoulder -> cabin -> roof centre
    half = []
    r = .09
    for i in range(5):                      # bottom, rounding into the side
        a = -math.pi / 2 + (math.pi / 2) * i / 4
        half.append((W - .02 - r + r * math.cos(a) + .0, yb + r + r * math.sin(a)))
    half.insert(0, (0.0, yb))
    for t in (.3, .6, .85):                 # side with a little tumblehome near the shoulder
        y = yb + r + (ys - yb - r) * t
        half.append((W - .02 + .02 * math.sin(t * math.pi), y))
    if Wc > 0:
        half.append((W - .035, ys)); half.append((W - .12, ys + .03))
        # greenhouse: tumblehome from beltline up to the roof edge
        for t in (.15, .5, .82):
            y = ys + .03 + (yr - .06 - ys - .03) * t
            half.append((lerp(W - .14, Wc, t ** .8), y))
        half.append((Wc - .05, yr - .015)); half.append((Wc * .5, yr)); half.append((0.0, yr + .004))
    else:
        # fenders crest above a flatter, slightly sunken hood / deck
        half.append((W - .05, ys)); half.append((W - .17, ys + .03))
        half.append((W * .45, yr)); half.append((0.0, yr + .006))
    full = half + [(-x, y) for (x, y) in reversed(half[1:-1])]
    return [(x, y, z) for (x, y) in full]


def lerp(a, b, t): return a + (b - a) * t


def loft_body():
    bm = bmesh.new(); rings = []
    for st in ST:
        rings.append([bm.verts.new(g2b(*p)) for p in section(*st)])
    n = len(rings[0])
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    for ring in (rings[0], rings[-1]):
        c = bm.verts.new(sum((v.co for v in ring), Vector()) / n)
        for i in range(n): bm.faces.new((ring[i], ring[(i + 1) % n], c))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('Body'); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('Body', me); bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    m = o.modifiers.new('sub', 'SUBSURF'); m.levels = 3; bpy.ops.object.modifier_apply(modifier=m.name)
    # wheel wells
    for z in (WZF, WZR):
        bpy.ops.mesh.primitive_cylinder_add(radius=WR + .06, depth=3.0, vertices=48, location=g2b(0, WR, z), rotation=(0, math.pi / 2, 0))
        cut = bpy.context.object
        bpy.context.view_layer.objects.active = o
        b = o.modifiers.new('cut', 'BOOLEAN'); b.operation = 'DIFFERENCE'; b.object = cut; b.solver = 'EXACT'
        bpy.ops.object.modifier_apply(modifier=b.name)
        bpy.data.objects.remove(cut)
    for p in o.data.polygons: p.use_smooth = True
    # materials by region: paint, glass (greenhouse), trim (pillars/window surrounds), carbon (roof panel)
    names = ['paint', 'glass', 'trim', 'carbon']
    for nme in names: o.data.materials.append(mat(nme))
    for p in o.data.polygons:
        c = p.center; x, y, z = c.x, c.z, -c.y
        st = interp(z)
        if st is None: continue
        W, yb, ys, yr, Wc = st
        if Wc <= 0 or y < ys + .045: continue
        top = yr - y
        if abs(x) < Wc * .78 and top < .05 and -1.05 < z < .25: p.material_index = 3; continue   # carbon roof
        side = abs(x) > Wc * .7
        if side:
            if -.32 < z < -.2 or z > .6 or z < -1.35 or top < .07: p.material_index = 2   # B pillar, A/C pillars, drip rail
            else: p.material_index = 1
        else:
            if z > .25 and y > ys + .03: p.material_index = 1      # windscreen
            elif z < -1.0 and top > .03: p.material_index = 1       # rear screen
    return o


def interp(z):
    for a, b in zip(ST, ST[1:]):
        if b[0] <= z <= a[0]:
            t = (z - a[0]) / (b[0] - a[0])
            Wc = lerp(a[5], b[5], t) if (a[5] and b[5]) else (a[5] or b[5])
            return (lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerp(a[3], b[3], t), lerp(a[4], b[4], t), Wc)
    return None


def flare(z, front):
    """wide-body arch flare: a swept half-ring around the wheel opening, bolted on"""
    pts = []
    for i in range(19):
        a = math.radians(-8 + 196 * i / 18)
        pts.append((math.cos(a) * (WR + .09), WR + math.sin(a) * (WR + .09)))
    for s in (1, -1):
        bm = bmesh.new(); rings = []
        for (dz, dy) in pts:
            P = Vector((s * (1.0 if not front else .985), dy, z + dz))
            ring = []
            for k, (ox, oy) in enumerate(((-.05, 0), (.045, .0), (.045, .05), (-.05, .055))):
                rad = Vector((0, dy - WR, dz)).normalized()
                q = P + Vector((s * ox, 0, 0)) + rad * oy
                ring.append(bm.verts.new(g2b(*q)))
            rings.append(ring)
        for A, B in zip(rings, rings[1:]):
            for k in range(4): bm.faces.new((A[k], A[(k + 1) % 4], B[(k + 1) % 4], B[k]))
        for r_ in (rings[0], rings[-1]): bm.faces.new(r_)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        me = bpy.data.meshes.new('Flare'); bm.to_mesh(me); bm.free()
        o = bpy.data.objects.new('Flare', me); bpy.context.collection.objects.link(o); me.materials.append(mat('carbon' if front else 'paint'))
        for p in me.polygons: p.use_smooth = True


def wheel(name, x, z):
    side = 1 if x > 0 else -1
    parts = []
    # tyre: lathe profile
    prof = [(.255, -.13), (.31, -.142), (.345, -.13), (.352, -.06), (.352, .06), (.345, .13), (.31, .142), (.255, .13)]
    bm = bmesh.new(); rings = []; N = 48
    for (r, w) in prof:
        rings.append([bm.verts.new(g2b(w, r * math.sin(2 * math.pi * k / N), r * math.cos(2 * math.pi * k / N))) for k in range(N)])
    for A, B in zip(rings, rings[1:]):
        for k in range(N): bm.faces.new((A[k], A[(k + 1) % N], B[(k + 1) % N], B[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name + 'Tyre'); bm.to_mesh(me); bm.free()
    t = bpy.data.objects.new(name + 'Tyre', me); bpy.context.collection.objects.link(t); me.materials.append(mat('tire'))
    for p in me.polygons: p.use_smooth = True
    parts.append(t)
    # deep-dish rim: open barrel, chrome lip, dark backing so the spokes read
    bm = bmesh.new(); N = 48
    rings = [[bm.verts.new(g2b(w, r * math.sin(2 * math.pi * k / N), r * math.cos(2 * math.pi * k / N))) for k in range(N)]
             for (r, w) in ((.25, -.12), (.25, .12), (.235, .12))]
    for A, B in zip(rings, rings[1:]):
        for k in range(N): bm.faces.new((A[k], A[(k + 1) % N], B[(k + 1) % N], B[k]))
    me = bpy.data.meshes.new(name + 'Barrel'); bm.to_mesh(me); bm.free()
    bo = bpy.data.objects.new(name + 'Barrel', me); bpy.context.collection.objects.link(bo); me.materials.append(mat('rim'))
    for p in me.polygons: p.use_smooth = True
    parts.append(bo)
    bpy.ops.mesh.primitive_torus_add(major_radius=.252, minor_radius=.011, major_segments=48, minor_segments=8,
                                     location=g2b(side * .122, 0, 0), rotation=(0, math.pi / 2, 0))
    lip = bpy.context.object; lip.data.materials.append(mat('chrome')); parts.append(lip)
    parts.append(cyl(.236, .01, (side * -.02, 0, 0), 'grille', verts=40, axis='x'))
    parts.append(cyl(.2, .012, (side * -.005, 0, 0), 'disc', verts=40, axis='x'))
    for k in range(10):                      # 10 twin spokes, dished towards the hub
        a = 2 * math.pi * k / 10
        for off in (-.075, .075):
            aa = a + off
            parts.append(box((.026, .2, .026), (side * .085, math.sin(aa) * .135, math.cos(aa) * .135), 'rim', 0, rot_x=math.pi / 2 - aa))
    parts.append(cyl(.065, .05, (side * .1, 0, 0), 'rim', verts=24, axis='x'))
    parts.append(cyl(.034, .06, (side * .112, 0, 0), 'chrome', verts=20, axis='x'))
    # caliper (does not spin, but sits inside the wheel; kept separate)
    cal = box((.06, .14, .16), (side * -.0, .13, -.12 if z > 0 else .12), 'caliper', .015)
    cal.name = name + 'Caliper'
    bpy.ops.object.select_all(action='DESELECT')
    for p in parts:
        p.select_set(True)
        bpy.context.view_layer.objects.active = p
        for m in list(p.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
    bpy.context.view_layer.objects.active = parts[0]
    for p in parts: p.select_set(True)
    bpy.ops.object.join(); w = bpy.context.view_layer.objects.active; w.name = name
    w.location = g2b(x, WR, z); cal.location = Vector(cal.location) + Vector(g2b(x, WR, z))
    return w, cal


def details():
    # front: carbon splitter, original trapezoid intake with slatted mesh, side intakes, slim LED headlights
    box((1.7, .022, .1), (0, .18, 2.405), 'carbon', .006)
    for s in (-1, 1): box((.04, .06, .14), (s * .88, .2, 2.39), 'carbon', .008)
    box((1.1, .17, .06), (0, .32, 2.425), 'grille', .02)
    for k in range(9): box((1.06, .008, .02), (0, .25 + k * .018, 2.45), 'chrome', 0)
    for s in (-1, 1):
        box((.2, .09, .03), (s * .72, .3, 2.375), 'grille', .015, rot_y=-s * .25)
        box((.34, .04, .05), (s * .6, .53, 2.365), 'lightW', .008, rot_y=-s * .38, rot_x=-.25)
        box((.28, .014, .05), (s * .6, .49, 2.37), 'lightW', 0, rot_y=-s * .38, rot_x=-.25)
        box((.38, .1, .045), (s * .6, .515, 2.355), 'trim', .015, rot_y=-s * .38, rot_x=-.25)
    # hood vents
    for s in (-1, 1): box((.26, .02, .4), (s * .3, .845, 1.45), 'grille', .01)
    # side skirts + mirrors
    for s in (-1, 1):
        box((.06, .09, 2.1), (s * .995, .2, 0), 'carbon', .02)
        sphere(.075, (s * 1.02, .985, .6), 'carbon', scale=(1.25, .75, 1.0))
        box((.09, .02, .04), (s * .95, .96, .6), 'carbon', 0)
    # rear: full-width LED bar, diffuser with fins, quad exhausts, ducktail
    box((1.62, .035, .05), (0, .83, -2.37), 'lightR', 0)
    for s in (-1, 1):
        box((.3, .07, .05), (s * .78, .79, -2.33), 'lightR', 0, rot_y=s * .3)
        box((.36, .12, .05), (s * .76, .79, -2.315), 'trim', .02, rot_y=s * .3)
    box((1.5, .14, .32), (0, .23, -2.3), 'carbon', .02, rot_x=.25)
    for k in range(-3, 4): box((.02, .16, .3), (k * .2, .22, -2.31), 'carbon', 0, rot_x=.25)
    for s in (-1, 1):
        for d in (.6, .72):
            cyl(.048, .2, (s * d, .3, -2.37), 'chrome', verts=24, axis='z')
            cyl(.036, .22, (s * d, .3, -2.37), 'grille', verts=20, axis='z')
    box((1.7, .04, .14), (0, .97, -2.27), 'carbon', .01, rot_x=-.15)                  # ducktail lip
    # swan-neck GT wing
    for s in (-1, 1):
        box((.025, .32, .14), (s * .42, 1.12, -2.05), 'carbon', .005, rot_x=-.3)
    box((1.72, .025, .3), (0, 1.27, -2.13), 'carbon', .01, rot_x=-.12)
    box((1.72, .02, .1), (0, 1.3, -2.26), 'carbon', 0, rot_x=-.5)                     # gurney flap
    for s in (-1, 1): box((.012, .16, .42), (s * .87, 1.26, -2.15), 'carbon', .004)
    # number plates (blank)
    box((.52, .11, .01), (0, .4, 2.44), 'plateF', 0)
    box((.52, .11, .01), (0, .5, -2.4), 'plate', 0)


def build():
    reset()
    body = loft_body()
    flare(WZF, True); flare(WZR, False)
    details()
    # dark wheel-well liners
    for z in (WZF, WZR):
        for s in (-1, 1): cyl(WR + .055, .22, (s * .82, WR, z), 'grille', verts=36, axis='x')
    # join everything except wheels into the body
    statics = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    for o in statics:
        bpy.context.view_layer.objects.active = o
        for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
    bpy.ops.object.select_all(action='DESELECT')
    for o in statics: o.select_set(True)
    bpy.context.view_layer.objects.active = body; bpy.ops.object.join()
    body = bpy.context.view_layer.objects.active; body.name = 'Body'
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    print('body verts', len(body.data.vertices))
    for (n, x, z) in (('Wheel_FL', WX, WZF), ('Wheel_FR', -WX, WZF), ('Wheel_RL', WX, WZR), ('Wheel_RR', -WX, WZR)):
        w, cal = wheel(n, x, z)
        cal.select_set(False)
    # callipers join into the body (they don't spin)
    bpy.ops.object.select_all(action='DESELECT')
    for o in bpy.context.scene.objects:
        if o.name.endswith('Caliper'): o.select_set(True)
    body.select_set(True); bpy.context.view_layer.objects.active = body; bpy.ops.object.join()
    bpy.ops.object.select_all(action='SELECT')
    path = os.path.join(OUT, 'car.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_apply=True, export_yup=True,
                              export_materials='EXPORT', export_normals=True, export_texcoords=False)
    print('wrote', path, os.path.getsize(path))


if __name__ == '__main__':
    build()
