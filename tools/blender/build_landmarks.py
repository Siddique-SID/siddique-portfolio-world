"""Landmarks of Mumbai and Liverpool, modelled at real-world scale for the scroll journey.

    python tools/blender/build_landmarks.py [name ...]     # writes public/models/land/<name>.glb

GAME coordinates (x right, y up, z = the side the camera approaches from). Material names
map to landMaterial() in src/scroll/materials.js.
"""
import bpy, bmesh, math, os, sys
from mathutils import Vector
sys.path.insert(0, os.path.dirname(__file__))
from build_world import reset, mat, g2b, box, cyl, sphere  # noqa: E402

OUT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'models', 'land'))
os.makedirs(OUT, exist_ok=True)


def apply_mods(o):
    bpy.context.view_layer.objects.active = o
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)


def pointed_prism(cx, cy0, w, h, z0, z1, segs=12):
    """prism with a pointed (two-centred) arch profile in the x-y plane, spanning z0..z1. Returns object."""
    r = w * .8  # two-centred: each arc's radius larger than half-width => pointed
    spring = cy0 + h - math.sqrt(r * r - (r - w / 2) ** 2)
    prof = [(cx - w / 2, cy0 - .5)]
    # left arc centre at (cx - w/2 + r, spring), from angle pi to the apex
    apx = math.acos((r - w / 2) / r)
    for i in range(segs + 1):
        a = math.pi - apx * i / segs
        prof.append((cx - w / 2 + r + r * math.cos(a), spring + r * math.sin(a)))
    for i in range(segs - 1, -1, -1):          # skip the apex: it is already in the list
        a = math.pi - apx * i / segs
        prof.append((cx + w / 2 - r - r * math.cos(a), spring + r * math.sin(a)))
    prof.append((cx + w / 2, cy0 - .5))
    bm = bmesh.new()
    f0 = [bm.verts.new(g2b(x, y, z0)) for (x, y) in prof]
    f1 = [bm.verts.new(g2b(x, y, z1)) for (x, y) in prof]
    n = len(prof)
    bm.faces.new(f0); bm.faces.new(list(reversed(f1)))
    for i in range(n): bm.faces.new((f0[i], f0[(i + 1) % n], f1[(i + 1) % n], f1[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('cut'); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('cut', me); bpy.context.collection.objects.link(o)
    return o


def cut(target, cutter):
    bpy.context.view_layer.objects.active = target
    b = target.modifiers.new('cut', 'BOOLEAN'); b.operation = 'DIFFERENCE'; b.object = cutter; b.solver = 'EXACT'
    bpy.ops.object.modifier_apply(modifier=b.name)
    bpy.data.objects.remove(cutter)


def arch_trim(cx, cy0, w, h, z, m='basaltDark', t=.35, d=.5, segs=16):
    """raised moulding following a pointed arch on a facade at z (facing +z)"""
    r = w * .8; spring = cy0 + h - math.sqrt(r * r - (r - w / 2) ** 2); apx = math.acos((r - w / 2) / r)
    pts = []
    for i in range(segs + 1):
        a = math.pi - apx * i / segs; pts.append((cx - w / 2 + r + r * math.cos(a), spring + r * math.sin(a)))
    for i in range(segs, -1, -1):
        a = math.pi - apx * i / segs; pts.append((cx + w / 2 - r - r * math.cos(a), spring + r * math.sin(a)))
    pts = [(cx - w / 2, cy0)] + pts + [(cx + w / 2, cy0)]
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        L = math.hypot(x1 - x0, y1 - y0)
        if L < 1e-3: continue
        a = math.atan2(y1 - y0, x1 - x0)
        box((L + .05, t, d), ((x0 + x1) / 2, (y0 + y1) / 2, z + d / 2), m, 0, rot_z=-a)


def chhatri(x, y, z, r=1.4, posts=6, m='basalt'):
    """small domed pavilion on posts"""
    cyl(r + .2, .3, (x, y + .15, z), 'basaltDark', verts=posts * 2)
    for i in range(posts):
        a = 2 * math.pi * i / posts
        cyl(.13, 1.7, (x + math.cos(a) * r * .8, y + 1.15, z + math.sin(a) * r * .8), m, verts=8)
    cyl(r + .3, .3, (x, y + 2.1, z), 'basaltDark', verts=posts * 2)
    sphere(r * .95, (x, y + 2.25, z), 'dome', scale=(1, 1.05, 1), half=True)
    cyl(.08, .9, (x, y + 3.6, z), 'gold', verts=8)
    sphere(.18, (x, y + 3.3, z), 'gold')


def merlons(x0, x1, y, z, d=.5, step=.9, m='basalt'):
    n = int((x1 - x0) / step)
    for i in range(n):
        x = x0 + (i + .5) * (x1 - x0) / n
        box((.45, .7, d), (x, y + .35, z), m, 0)


def jali(cx, cy, w, h, z, m='basaltDark'):
    """lattice screen: a grid of small slabs"""
    box((w, h, .15), (cx, cy, z - .1), 'dark', 0)
    nx, ny = max(2, int(w / .45)), max(2, int(h / .45))
    for i in range(nx + 1): box((.08, h, .12), (cx - w / 2 + i * w / nx, cy, z), m, 0)
    for j in range(ny + 1): box((w, .08, .12), (cx, cy - h / 2 + j * h / ny, z), m, 0)


def octagon_tower(x, z, r, h, m='basalt'):
    cyl(r, h, (x, h / 2, z), m, verts=8)
    for y in (2.5, h * .45, h * .75, h - .4):
        cyl(r + .18, .35, (x, y, z), 'basaltDark', verts=8)
    # small pointed niches on the outward faces
    for k in range(8):
        a = math.pi / 8 + k * math.pi / 4
        nx, nz = math.cos(a), math.sin(a)
        for yy in (h * .3, h * .6):
            box((.7, 1.6, .2), (x + nx * (r * .93), yy, z + nz * (r * .93)), 'dark', 0, rot_y=-(a - math.pi / 2))


def export(name):
    objs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    for o in objs: apply_mods(o)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    for p in o.data.polygons: p.use_smooth = False
    path = os.path.join(OUT, name + '.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_apply=True, export_yup=True,
                              export_materials='EXPORT', export_normals=True, export_texcoords=False)
    print(name, 'verts', len(o.data.vertices), 'bytes', os.path.getsize(path))


# --------------------------------------------------------------------------- Gateway of India (Mumbai)
def gateway():
    """Indo-Saracenic basalt arch on the Apollo Bunder waterfront: ~26 m central arch, four octagonal
    corner turrets crowned with domed kiosks, side halls with smaller arches, latticework, crenellations.
    Faces the sea at -z; the city/approach side is +z."""
    reset()
    W, D, H = 24.0, 15.0, 19.5
    # stepped platform
    box((42, .6, 30), (0, .3, 0), 'stone', .05)
    box((38, .6, 26), (0, .9, 0), 'stone', .05)
    y0 = 1.2
    # main block with the great arch cut through it
    core = box((W, H, D), (0, y0 + H / 2, 0), 'basalt', 0)
    cut(core, pointed_prism(0, y0, 9.0, 16.5, -D, D))
    # side passages through the core (perpendicular, smaller)
    for zf in (D / 2, -D / 2):
        s = 1 if zf > 0 else -1
        arch_trim(0, y0, 9.8, 17.3, zf, t=.45, d=.5)
        arch_trim(0, y0, 11.0, 18.3, zf, m='basalt', t=.3, d=.3)
        # facade bands, inscription panel and jharokha balconies flanking the arch
        for y in (y0 + .6, y0 + 9.5):            # bands stop at the great arch
            for sx in (-1, 1): box((W / 2 - 5.2, .35, .4), (sx * (W / 4 + 2.6), y, zf + s * .2), 'basaltDark', 0)
        box((7.0, 1.4, .3), (0, y0 + H - 1.6, zf + s * .15), 'stoneDark', .03)
        for sx in (-1, 1):
            x = sx * 7.6
            # lower pointed niche + upper jali window with a small balcony and dome hood
            nich = pointed_prism(x, y0 + .7, 2.4, 5.2, min(zf, zf + s * .06), max(zf, zf + s * .06)); nich.data.materials.append(mat('dark'))
            arch_trim(x, y0 + .2, 2.8, 5.6, zf, t=.25, d=.3)
            jali(x, y0 + 12.3, 2.4, 3.2, zf + s * .1)
            box((3.4, .3, 1.2), (x, y0 + 10.5, zf + s * .6), 'basaltDark', .04)
            for bx in (-1.4, 1.4): cyl(.12, 2.0, (x + bx, y0 + 11.6, zf + s * 1.05), 'basalt', verts=8)
            box((3.6, .25, 1.4), (x, y0 + 12.7, zf + s * .65), 'basaltDark', .04)
            sphere(.9, (x, y0 + 12.85, zf + s * .55), 'dome', scale=(1.6, .8, .7), half=True)
    # crenellated parapet and the low central dome behind it
    box((W + .6, .7, D + .6), (0, y0 + H + .35, 0), 'basaltDark', .04)
    for zf in (D / 2 + .1, -D / 2 - .1): merlons(-W / 2 + .5, W / 2 - .5, y0 + H + .7, zf, d=.4)
    for xf in (W / 2 + .1, -W / 2 - .1):
        for i in range(12):
            z = -D / 2 + (i + .5) * D / 12; box((.4, .7, .45), (xf, y0 + H + 1.05, z), 'basalt', 0)
    cyl(6.2, 2.0, (0, y0 + H + 1.4, 0), 'basalt', verts=32)
    sphere(6.4, (0, y0 + H + 2.3, 0), 'dome', scale=(1, .55, 1), half=True)
    cyl(.15, 2.2, (0, y0 + H + 6.8, 0), 'gold', verts=8); sphere(.4, (0, y0 + H + 6.2, 0), 'gold')
    # four octagonal corner turrets with chhatris
    for sx in (-1, 1):
        for sz in (-1, 1):
            x, z = sx * (W / 2 + .4), sz * (D / 2 + .4)
            octagon_tower(x, z, 2.3, y0 + H + 3.2)
            merlons(x - 2, x + 2, y0 + H + 3.2, z + sz * 2.2, d=.35, step=.8)
            chhatri(x, y0 + H + 3.4, z, r=1.7, posts=8)
    # side halls (the wings), each with a pointed arch facing outwards and a jali frieze
    for sx in (-1, 1):
        xw = sx * (W / 2 + 5.0)
        hall = box((7.0, 11.5, 11.0), (xw, y0 + 5.75, 0), 'basalt', 0)
        cut(hall, pointed_prism(xw, y0, 3.6, 7.8, -6, 6))
        for zf in (5.5, -5.5): arch_trim(xw, y0, 4.2, 8.4, zf, t=.3, d=.35)
        box((7.6, .6, 11.6), (xw, y0 + 11.8, 0), 'basaltDark', .04)
        for zf in (5.85, -5.85): merlons(xw - 3.3, xw + 3.3, y0 + 12.1, zf, d=.35, step=.85)
    export('gateway')


ALL = {'gateway': gateway}


def slab(poly, axis, t, m):
    """extrude a 2D polygon. axis 'y': poly is [(x, z)] at height y=centre given via poly items (x, y, z) projected;
    pass poly as list of 3D game points lying in a plane; t extrudes along the plane normal (both sides)."""
    import mathutils
    P = [Vector(p) for p in poly]
    n = (P[1] - P[0]).cross(P[2] - P[0]).normalized()
    bm = bmesh.new()
    a = [bm.verts.new(g2b(*(p + n * t / 2))) for p in P]; b = [bm.verts.new(g2b(*(p - n * t / 2))) for p in P]
    bm.faces.new(a); bm.faces.new(list(reversed(b)))
    k = len(P)
    for i in range(k): bm.faces.new((a[i], a[(i + 1) % k], b[(i + 1) % k], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('slab'); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('slab', me); bpy.context.collection.objects.link(o); me.materials.append(mat(m)); return o


def gable_roof(x0, x1, y, z0, z1, h, m='slate'):
    """pitched roof as a triangular prism running along x"""
    zc = (z0 + z1) / 2
    bm = bmesh.new()
    L = [bm.verts.new(g2b(x0, y, z0)), bm.verts.new(g2b(x0, y, z1)), bm.verts.new(g2b(x0, y + h, zc))]
    R = [bm.verts.new(g2b(x1, y, z0)), bm.verts.new(g2b(x1, y, z1)), bm.verts.new(g2b(x1, y + h, zc))]
    bm.faces.new(L); bm.faces.new(list(reversed(R)))
    for i in range(3): bm.faces.new((L[i], L[(i + 1) % 3], R[(i + 1) % 3], R[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('roof'); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('roof', me); bpy.context.collection.objects.link(o); me.materials.append(mat(m)); return o


def clock_face(x, y, z, r, facing, rim='stoneDark'):
    """clock face on a wall: facing is the outward normal axis ('+z','-z','+x','-x')"""
    ax = 'z' if facing in ('+z', '-z') else 'x'
    sgn = 1 if facing[0] == '+' else -1
    off = (0, 0, sgn * .12) if ax == 'z' else (sgn * .12, 0, 0)
    cyl(r + .35, .3, (x + off[0], y, z + off[2]), rim, verts=40, axis=ax)
    cyl(r, .34, (x + off[0] * 1.6, y, z + off[2] * 1.6), 'clock', verts=40, axis=ax)
    for k in range(12):
        a = 2 * math.pi * k / 12; L = .5 if k % 3 else .9
        px, py = math.sin(a) * (r - L / 2 - .2), math.cos(a) * (r - L / 2 - .2)
        if ax == 'z': box((.16, L, .1), (x + px, y + py, z + sgn * .32), 'dark', 0, rot_z=-a)
        else: box((.1, L, .16), (x + sgn * .32, y + py, z + px * (-sgn)), 'dark', 0, rot_x=a)
    # hands showing ten to two
    for (a, L, w) in ((math.radians(-60), r * .55, .22), (math.radians(60), r * .8, .14)):
        if ax == 'z': box((w, L, .08), (x + math.sin(a) * L / 2, y + math.cos(a) * L / 2, z + sgn * .38), 'gold', 0, rot_z=-a)
        else: box((.08, L, w), (x + sgn * .38, y + math.cos(a) * L / 2, z - sgn * math.sin(a) * L / 2), 'gold', 0, rot_x=a)


def window_grid(x0, x1, y0, y1, z, nx, ny, ww, wh, m='glass', facing=1):
    for i in range(nx):
        for j in range(ny):
            x = x0 + (i + .5) * (x1 - x0) / nx; y = y0 + (j + .5) * (y1 - y0) / ny
            box((ww, wh, .2), (x, y, z + facing * .05), m, 0)


def window_grid_x(z0, z1, y0, y1, x, nz, ny, ww, wh, m='glass', facing=1):
    for i in range(nz):
        for j in range(ny):
            z = z0 + (i + .5) * (z1 - z0) / nz; y = y0 + (j + .5) * (y1 - y0) / ny
            box((.2, wh, ww), (x + facing * .05, y, z), m, 0)


def liver_bird(x, y, z, s=1.0):
    """stylised cormorant-like bird with raised wings (gilded)"""
    sphere(.9 * s, (x, y + 1.2 * s, z), 'gold', scale=(.6, 1.3, .7))
    sphere(.4 * s, (x, y + 2.7 * s, z + .2 * s), 'gold')
    cyl(.08 * s, .7 * s, (x, y + 2.75 * s, z + .65 * s), 'gold', verts=6, axis='z')
    for sd in (-1, 1):
        box((1.8 * s, .9 * s, .12 * s), (x + sd * 1.2 * s, y + 2.0 * s, z - .1 * s), 'gold', 0, rot_z=sd * .6)
    cyl(.5 * s, .3 * s, (x, y + .15 * s, z), 'gold', verts=12)


# --------------------------------------------------------------------------- Royal Liver Building (Liverpool)
def liver():
    """Early reinforced-concrete skyscraper on the Pier Head: a stone-clad block with corner turrets and two
    clock towers on its centre line, each crowned by a domed cupola and a gilded Liver Bird.
    River side faces -z, the approach (city) camera is assumed on +z or from the sides."""
    reset()
    W, D, H = 46.0, 38.0, 46.0
    box((W + 2, 1.2, D + 2), (0, .6, 0), 'stoneDark', .05)
    box((W, H, D), (0, 1.2 + H / 2, 0), 'stone', 0)
    for (zf, s) in ((D / 2, 1), (-D / 2, -1)):
        window_grid(-W / 2 + 2, W / 2 - 2, 7, H - 1, zf, 13, 11, 1.4, 2.2, facing=s)
        for i in range(8): box((1.0, H - 6, .7), (-W / 2 + 3 + i * (W - 6) / 7, 4 + H / 2, zf + s * .35), 'stone', 0)
        box((W + .4, 1.0, 1.2), (0, H + .6, zf), 'stoneDark', 0)
        # ground-floor arcade
        for i in range(7): box((3.2, 5.5, .4), (-W / 2 + 4 + i * (W - 8) / 6, 3.95, zf + s * .25), 'dark', 0)
    for (xf, s) in ((W / 2, 1), (-W / 2, -1)):
        window_grid_x(-D / 2 + 2, D / 2 - 2, 7, H - 1, xf, 11, 11, 1.4, 2.2, facing=s)
    # corner turrets
    for sx in (-1, 1):
        for sz in (-1, 1):
            x, z = sx * (W / 2 - 2.5), sz * (D / 2 - 2.5)
            cyl(3.4, 8, (x, 1.2 + H + 4, z), 'stone', verts=24)
            for yy in (H + 5, H + 8): cyl(3.7, .5, (x, 1.2 + yy, z), 'stoneDark', verts=24)
            sphere(3.2, (x, 1.2 + H + 8, z), 'lead', scale=(1, .8, 1), half=True)
    # two clock towers on the centre line
    for zc in (D / 2 - 8, -(D / 2 - 8)):
        y0 = 1.2 + H
        box((14, 6, 14), (0, y0 + 3, zc), 'stone', .1)
        box((12, 14, 12), (0, y0 + 13, zc), 'stone', .1)
        for (fx, fz, f) in ((0, zc + 6, '+z'), (0, zc - 6, '-z'), (6, zc, '+x'), (-6, zc, '-x')):
            clock_face(fx, y0 + 13, fz, 3.4, f)
        box((13, .8, 13), (0, y0 + 20.4, zc), 'stoneDark', .05)
        # colonnaded drum, dome, lantern, bird
        cyl(5.0, 1.0, (0, y0 + 21.3, zc), 'stone', verts=32)
        for k in range(12):
            a = 2 * math.pi * k / 12
            cyl(.35, 6.0, (math.cos(a) * 4.4, y0 + 24.8, zc + math.sin(a) * 4.4), 'stone', verts=10)
        cyl(4.0, 6.0, (0, y0 + 24.8, zc), 'stoneDark', verts=24)
        cyl(5.0, .9, (0, y0 + 28.2, zc), 'stone', verts=32)
        sphere(4.6, (0, y0 + 28.6, zc), 'lead', scale=(1, 1.15, 1), half=True)
        cyl(1.1, 3.0, (0, y0 + 35.2, zc), 'stone', verts=12)
        sphere(1.2, (0, y0 + 36.6, zc), 'lead', half=True)
        liver_bird(0, y0 + 37.6, zc, s=1.6)
    export('liver')


# --------------------------------------------------------------------------- Victoria Building (University of Liverpool)
def gothic_window(x, y, z, w, h, facing=1, m='glass'):
    o = pointed_prism(x, y, w, h, min(z, z + facing * .25), max(z, z + facing * .25)); o.data.materials.append(mat(m))
    arch_trim(x, y, w + .3, h + .25, z, m='stone', t=.15, d=.18 * facing) if facing > 0 else None


def victoria():
    """Red-brick Gothic Revival university building: a tall clock tower with a steep lead spire and pinnacles,
    a round turret with a conical slate cap, gabled wings with pointed windows and stone bands.
    Front faces +z."""
    reset()
    L, D, H = 70.0, 16.0, 17.0
    # long range with gables
    box((L, H, D), (0, H / 2, 0), 'brick', 0)
    for y in (4.2, 9.5, 14.5): box((L + .3, .45, D + .3), (0, y, 0), 'brickDark', 0)
    box((L + .4, .8, D + .4), (0, H + .4, 0), 'stone', .03)
    # roof: slate pitched roof + gables on the front
    gable_roof(-L / 2 - .2, L / 2 + .2, H + .8, -D / 2 - .4, D / 2 + .4, 7.5)
    for gx in (-27, -15, 9, 21, 31):
        box((7, 6, 1.2), (gx, H + 2.5, D / 2), 'brick', 0)
        bpy.ops.mesh.primitive_cone_add(vertices=3, radius1=4.1, radius2=0, depth=1.2, location=g2b(gx, H + 6.8, D / 2))
        g = bpy.context.object; g.rotation_euler = (math.pi / 2, 0, 0); g.scale = (1, 1.2, 1); g.data.materials.append(mat('brick'))
        gothic_window(gx, H + .5, D / 2 + .6, 2.2, 4.0)
    # pointed windows along the front, two storeys
    for i in range(16):
        x = -L / 2 + 3 + i * (L - 6) / 15
        if -10 < x < 2: continue
        for y0 in (1.2, 5.6, 10.6): gothic_window(x, y0, D / 2, 1.5, 3.0)
    # clock tower (left of centre) with entrance arch
    tx, tw, th = -4.0, 10.0, 38.0
    box((tw, th, tw), (tx, th / 2, D / 2 - 3), 'brick', 0)
    for y in (6, 12, 18, 24, th - 1): box((tw + .4, .5, tw + .4), (tx, y, D / 2 - 3), 'brickDark', 0)
    gothic_window(tx, 0, D / 2 + 2, 4.0, 6.5, m='wood')
    for y0 in (8.5, 14.5): gothic_window(tx, y0, D / 2 + 2, 2.0, 4.0)
    for (fx, fz, f) in ((tx, D / 2 + 2, '+z'), (tx + tw / 2, D / 2 - 3, '+x'), (tx - tw / 2, D / 2 - 3, '-x')):
        clock_face(fx, 27.5, fz, 2.6, f, rim='stone')
    box((tw + 1, 1.0, tw + 1), (tx, th + .5, D / 2 - 3), 'stone', .03)
    for sx in (-1, 1):
        for sz in (-1, 1):
            px, pz = tx + sx * (tw / 2 + .1), D / 2 - 3 + sz * (tw / 2 + .1)
            cyl(.7, 6, (px, th + 3, pz), 'brick', verts=8)
            bpy.ops.mesh.primitive_cone_add(vertices=8, radius1=.9, radius2=0, depth=5, location=g2b(px, th + 8.5, pz))
            bpy.context.object.data.materials.append(mat('lead'))
    bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=tw * .72, radius2=0, depth=17, location=g2b(tx, th + 9.5, D / 2 - 3))
    sp = bpy.context.object; sp.rotation_euler = (0, 0, math.pi / 4); sp.data.materials.append(mat('lead'))
    for (dx, dz) in ((0, tw * .45), (tw * .45, 0), (-tw * .45, 0)):   # dormers on the spire
        box((1.6, 2.2, 1.6), (tx + dx, th + 5, D / 2 - 3 + dz), 'lead', 0)
    cyl(.12, 3.5, (tx, th + 19.5, D / 2 - 3), 'gold', verts=6)
    # round turret with conical cap (right of the tower)
    rx = 14.0
    cyl(4.2, 26, (rx, 13, D / 2 - 1), 'brick', verts=28)
    for y in (6, 12, 18, 25.5): cyl(4.45, .5, (rx, y, D / 2 - 1), 'brickDark', verts=28)
    for k in range(5):
        a = -math.pi / 2 + (k - 2) * .45
        for y0 in (8, 14, 20): box((1.0, 3.0, .4), (rx + math.cos(a) * 4.2, y0, D / 2 - 1 - math.sin(a) * 4.2), 'dark', 0, rot_y=a + math.pi / 2)
    cyl(4.7, .9, (rx, 26.4, D / 2 - 1), 'stone', verts=28)
    bpy.ops.mesh.primitive_cone_add(vertices=28, radius1=4.6, radius2=0, depth=12, location=g2b(rx, 32.8, D / 2 - 1))
    bpy.context.object.data.materials.append(mat('slate'))
    cyl(.1, 3, (rx, 40, D / 2 - 1), 'gold', verts=6)
    export('victoria')


# --------------------------------------------------------------------------- Albert Dock warehouse module
def dock():
    """One 45 m module of the red-brick dock warehouses: five storeys over a colonnade of squat cast-iron
    Doric columns at the quayside (front +z). The game repeats it around the basin."""
    reset()
    L, D, H = 45.0, 18.0, 21.0
    box((L, H - 5, D), (0, 5 + (H - 5) / 2, -1.5), 'brick', 0)
    box((L, 5, D - 4), (0, 2.5, -3.5), 'brickDark', 0)          # recessed ground floor behind the columns
    box((L + .2, 1.0, 2.8), (0, 5.3, D / 2 - 2.6), 'stone', 0)   # architrave over the colonnade
    for i in range(10):
        x = -L / 2 + 2.25 + i * (L - 4.5) / 9
        cyl(.75, 4.6, (x, 2.3, D / 2 - 2.0), 'iron', verts=14)
        cyl(1.0, .4, (x, 4.65, D / 2 - 2.0), 'iron', verts=14)
        # shallow elliptical arches between columns
        if i < 9: box((3.4, .5, .5), (x + (L - 4.5) / 18, 4.7, D / 2 - 1.9), 'stone', 0)
    window_grid(-L / 2 + 1.5, L / 2 - 1.5, 6.5, H - .8, D / 2 - 1.5, 15, 5, 1.2, 1.8)
    for y in (6.0, H): box((L + .3, .4, D + .3), (0, y, -1.5), 'stone', 0)
    box((L + .6, .9, D + .6), (0, H + .45, -1.5), 'brickDark', 0)
    # loading bays (tall recessed bays every 15 m)
    for x in (-15, 0, 15): box((2.6, H - 7, .4), (x, 6 + (H - 7) / 2, D / 2 - 1.3), 'wood', 0)
    export('dock')


# --------------------------------------------------------------------------- Port of Liverpool Building + Cunard Building
def port():
    reset()
    W, D, H = 56.0, 40.0, 30.0
    box((W, H, D), (0, H / 2, 0), 'stone', 0)
    window_grid(-W / 2 + 2, W / 2 - 2, 3, H - 2, D / 2, 16, 7, 1.4, 2.4)
    window_grid(-W / 2 + 2, W / 2 - 2, 3, H - 2, -D / 2, 16, 7, 1.4, 2.4, facing=-1)
    box((W + 1, 1.2, D + 1), (0, H + .6, 0), 'stoneDark', .05)
    cyl(11, 10, (0, H + 6, 0), 'stone', verts=32)
    for k in range(16):
        a = 2 * math.pi * k / 16; cyl(.45, 8, (math.cos(a) * 11.3, H + 6, math.sin(a) * 11.3), 'stone', verts=10)
    sphere(11.5, (0, H + 11, 0), 'copper', scale=(1, 1.1, 1), half=True)
    cyl(1.6, 4, (0, H + 25, 0), 'stone', verts=12); sphere(1.7, (0, H + 27, 0), 'copper', half=True)
    for sx in (-1, 1):
        for sz in (-1, 1):
            x, z = sx * (W / 2 - 3), sz * (D / 2 - 3)
            cyl(3.5, 6, (x, H + 3, z), 'stone', verts=20); sphere(3.6, (x, H + 6, z), 'copper', half=True)
    export('port')


def cunard():
    reset()
    W, D, H = 50.0, 34.0, 30.0
    box((W, H, D), (0, H / 2, 0), 'stone', 0)
    for (zf, s) in ((D / 2, 1), (-D / 2, -1)): window_grid(-W / 2 + 2, W / 2 - 2, 3, H - 3, zf, 15, 7, 1.5, 2.2, facing=s)
    for (xf, s) in ((W / 2, 1), (-W / 2, -1)): window_grid_x(-D / 2 + 2, D / 2 - 2, 3, H - 3, xf, 10, 7, 1.5, 2.2, facing=s)
    box((W + 2, 1.6, D + 2), (0, H - .4, 0), 'stoneDark', .05)       # deep cornice
    box((W - 4, 3, D - 4), (0, H + 1.5, 0), 'stone', 0)
    for y in (4.5, 9): box((W + .4, .5, D + .4), (0, y, 0), 'stoneDark', 0)
    export('cunard')


# --------------------------------------------------------------------------- airliner (original, no airline livery)
def plane():
    reset()
    Lf, R = 38.0, 2.0
    bm = bmesh.new(); rings = []; N = 24
    prof = [(-19, .15), (-18, .55), (-16, 1.1), (-13, 1.65), (-10, 1.95), (-6, 2.0), (8, 2.0), (12, 1.95), (14.5, 1.75),
            (16.5, 1.35), (18, .85), (18.9, .35), (19.2, .05)]
    for (z, r) in prof:
        lift = 0 if z > -12 else (-12 - z) * .09          # tail sweeps up
        rings.append([bm.verts.new(g2b(r * math.cos(2 * math.pi * k / N), 2.5 + lift + r * 1.05 * math.sin(2 * math.pi * k / N), z)) for k in range(N)])
    for A, B in zip(rings, rings[1:]):
        for k in range(N): bm.faces.new((A[k], A[(k + 1) % N], B[(k + 1) % N], B[k]))
    for ring in (rings[0], rings[-1]): bm.faces.new(ring)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('fus'); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('fus', me); bpy.context.collection.objects.link(o); me.materials.append(mat('white'))
    bpy.context.view_layer.objects.active = o
    m = o.modifiers.new('sub', 'SUBSURF'); m.levels = 1; bpy.ops.object.modifier_apply(modifier=m.name)
    for p in o.data.polygons: p.use_smooth = True
    # cabin windows + cockpit
    for z in range(-13, 15):
        for sx in (-1, 1): box((.08, .38, .3), (sx * 1.99, 3.1, z * .95), 'glass', 0)
    for sx in (-1, 1): box((.9, .45, .9), (sx * .75, 3.55, 17.0), 'glass', 0, rot_y=sx * .6)
    # wings (swept, tapered, slight dihedral) + engines
    for sx in (-1, 1):
        slab([(sx * 1.6, 1.7, 4.8), (sx * 17.2, 2.7, -3.4), (sx * 17.2, 2.7, -5.2), (sx * 1.6, 1.7, -2.6)], 'y', .35, 'white')
        slab([(sx * 17.1, 2.7, -3.6), (sx * 17.5, 4.3, -5.4), (sx * 17.5, 4.3, -6.2), (sx * 17.1, 2.7, -5.2)], 'x', .12, 'cherry')
        cyl(1.15, 4.2, (sx * 6.0, .95, 2.4), 'white', verts=24, axis='z')
        cyl(.98, 4.3, (sx * 6.0, .95, 2.4), 'dark', verts=24, axis='z')
        box((.3, 1.2, 2.2), (sx * 6.0, 1.75, 1.6), 'white', 0)
    # tail: swept fin (cherry) + stabilisers
    slab([(0, 4.4, -12.5), (0, 13.2, -17.4), (0, 13.2, -19.6), (0, 4.4, -18.6)], 'x', .45, 'cherry')
    for sx in (-1, 1):
        slab([(sx * .9, 4.6, -14.6), (sx * 7.0, 5.2, -17.6), (sx * 7.0, 5.2, -18.8), (sx * .9, 4.6, -18.4)], 'y', .25, 'white')
    # cheat line + gear
    for sx in (-1, 1): box((.06, .35, 30), (sx * 2.02, 2.5, -1), 'cherry', 0)
    for (gx, gz) in ((0, 14.5), (-2.8, -.5), (2.8, -.5)):
        cyl(.08, 1.6, (gx, .95, gz), 'dark', verts=6); cyl(.55, .5, (gx, .55, gz), 'tire', verts=16, axis='x')
    export('plane')


def lerp(a, b, t): return a + (b - a) * t


ALL.update({'liver': liver, 'victoria': victoria, 'dock': dock, 'port': port, 'cunard': cunard, 'plane': plane})

if __name__ == '__main__':
    names = sys.argv[1:] or list(ALL)
    for n in names: ALL[n]()
