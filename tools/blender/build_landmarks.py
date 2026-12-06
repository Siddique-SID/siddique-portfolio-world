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

if __name__ == '__main__':
    names = sys.argv[1:] or list(ALL)
    for n in names: ALL[n]()
