"""Build the world's hero props in Blender and export them as GLB.

Run with Blender's Python (bpy 4.2):
    python tools/blender/build_world.py            # writes public/models/world/*.glb

Everything is authored in GAME coordinates (x right, y up, z = front of the prop),
then converted to Blender's Z-up space. Material names are palette keys; the game swaps
them for its own toon / glow materials (see WORLD_PALETTE in src/main.js).
"""
import bpy, math, os, sys

OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'models', 'world')
os.makedirs(OUT, exist_ok=True)


_mats = {}


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _mats.clear()

def mat(name):
    if name not in _mats:
        _mats[name] = bpy.data.materials.new(name)
    return _mats[name]


def g2b(x, y, z):
    """game (x, y-up, z-front) -> blender (x, -z, y); glTF export maps it back."""
    return (x, -z, y)


def bevel(o, w=0.04, seg=2):
    m = o.modifiers.new('bevel', 'BEVEL'); m.width = w; m.segments = seg; m.limit_method = 'ANGLE'
    return o


def box(size, pos, m, bev=0.04, rot_y=0.0, rot_x=0.0, rot_z=0.0):
    sx, sy, sz = size
    bpy.ops.mesh.primitive_cube_add(size=1, location=g2b(*pos))
    o = bpy.context.object
    o.scale = (sx, sz, sy)
    o.rotation_euler = (rot_x, rot_z, -rot_y)  # game Y-rot -> blender -Z-rot
    o.data.materials.append(mat(m))
    if bev: bevel(o, bev)
    return o


def cyl(r, h, pos, m, verts=24, axis='y', r2=None, bev=0.0):
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, vertices=verts, location=g2b(*pos))
    else:
        bpy.ops.mesh.primitive_cone_add(radius1=r, radius2=r2, depth=h, vertices=verts, location=g2b(*pos))
    o = bpy.context.object
    if axis == 'x': o.rotation_euler = (0, math.pi / 2, 0)
    if axis == 'z': o.rotation_euler = (math.pi / 2, 0, 0)
    o.data.materials.append(mat(m))
    if bev: bevel(o, bev)
    return o


def sphere(r, pos, m, scale=(1, 1, 1), half=False):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=g2b(*pos), segments=24, ring_count=12)
    o = bpy.context.object
    o.scale = (scale[0], scale[2], scale[1])
    if half:
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.mesh.bisect(plane_co=g2b(*pos), plane_no=(0, 0, 1), clear_inner=True)
        bpy.ops.object.mode_set(mode='OBJECT')
    o.data.materials.append(mat(m))
    return o


def arch(cx, cy, z, r, thick, depth, m, segs=14):
    """A semicircular arch made of short blocks (front face at +z)."""
    for i in range(segs):
        a0 = math.pi * i / segs; a1 = math.pi * (i + 1) / segs; a = (a0 + a1) / 2
        L = 2 * (r + thick / 2) * math.sin((a1 - a0) / 2) + 0.02
        box((L, thick, depth), (cx + math.cos(a) * (r + thick / 2), cy + math.sin(a) * (r + thick / 2), z), m,
            bev=0.0, rot_z=a - math.pi / 2)


def export(name):
    bpy.ops.object.select_all(action='SELECT')
    path = os.path.abspath(os.path.join(OUT, name + '.glb'))
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_apply=True, export_yup=True,
                              export_materials='EXPORT', export_normals=True)
    print('wrote', path, os.path.getsize(path), 'bytes')


# --------------------------------------------------------------------------- Departures
def departures():
    reset()
    # plinth with two shallow steps
    box((5.2, .18, 3.2), (0, .09, -.2), 'cream', .03)
    box((4.6, .14, 2.6), (0, .25, -.25), 'stone', .03)
    for sx in (-1, 1):
        x = sx * 1.95
        # stepped pillar: wide base, fluted shaft, capital
        box((.78, .55, .9), (x, .6, .3), 'burg', .05)
        box((.6, 3.1, .7), (x, 2.4, .3), 'burg', .04)
        for k in (-.16, 0, .16):  # flutes (glowing amber strips)
            box((.06, 2.7, .04), (x + k, 2.4, .67), 'glow', 0)
        box((.86, .22, .96), (x, 4.0, .3), 'cream', .04)
        box((.7, .14, .8), (x, 4.17, .3), 'brass', .02)
    # lintel and stepped Art Deco crown
    box((4.9, .9, .62), (0, 4.65, .32), 'burg', .05)
    box((5.1, .1, .7), (0, 4.18, .32), 'brass', .01)
    for i, (w, h) in enumerate([(3.6, .38), (2.6, .36), (1.6, .34), (.7, .5)]):
        y = 5.1 + sum(hh for _, hh in [(3.6, .38), (2.6, .36), (1.6, .34), (.7, .5)][:i]) + h / 2
        box((w, h, .56), (0, y, .3), 'cream' if i % 2 == 0 else 'burg', .03)
    # arch over the doors + sunburst fan
    arch(0, 3.27, .26, 1.35, .22, .5, 'cream')
    for i in range(9):
        a = math.pi * (i + .5) / 9
        box((.07, 1.0, .05), (math.cos(a) * .62, 3.27 + math.sin(a) * .62, .2), 'glow', 0, rot_z=a - math.pi / 2)
    # booth: back, sides, roof (doors / sign / board stay live in the game)
    box((3.5, 3.6, .25), (0, 1.95, -1.35), 'dark', .03)
    for sx in (-1, 1):
        box((.22, 3.6, 1.7), (sx * 1.75, 1.95, -.55), 'dark', .03)
    box((3.8, .22, 2.0), (0, 3.78, -.5), 'dark', .04)
    export('departures')


# --------------------------------------------------------------------------- Bench
def bench():
    reset()
    box((1.95, .09, .48), (0, .44, 0), 'stone', .03)               # seat
    for sx in (-1, 1):                                              # cast-iron ends
        x = sx * .82
        box((.08, .4, .08), (x, .2, .17), 'iron', .015)
        box((.08, .4, .08), (x, .2, -.17), 'iron', .015)
        box((.08, .06, .44), (x, .06, 0), 'iron', .015)
        box((.07, .62, .07), (x, .78, -.23), 'iron', .015, rot_x=-.12)
        box((.09, .05, .5), (x, .64, -.01), 'iron', .015)          # armrest
        cyl(.05, .09, (x, .64, .24), 'brass', 12, axis='x')
    for i in range(3):                                              # backrest slats
        box((1.9, .1, .045), (0, .66 + i * .14, -.25 - i * .018), 'wood', .02, rot_x=-.12)
    export('bench')


# --------------------------------------------------------------------------- Gatehouse Station
def station():
    reset()
    # front faces -z in the game (towards the sea), so build it facing -z
    F = -1
    box((24, 14, 11), (0, 7, 0), 'stone', .1)                       # central hall
    for sx in (-1, 1):                                              # wings
        box((11, 10, 10), (sx * 17.5, 5, .5), 'stone', .08)
        box((11.4, .5, 10.4), (sx * 17.5, 10.2, .5), 'cream', .05)
        for k in range(3):                                          # wing windows (glow)
            box((1.6, 3.2, .1), (sx * (13.5 + k * 3.6), 5.6, F * 4.56), 'glowwarm', 0)
    # three great arches on the hall front
    for k in (-1, 0, 1):
        x = k * 7.2
        box((5.0, 6.5, .12), (x, 3.25, F * 5.56), 'glowwarm', 0)
        arch(x, 6.5, F * 5.5, 2.5, .5, .6, 'cream', 16)
        box((.6, 6.5, .7), (x - 2.75, 3.25, F * 5.6), 'cream', .04)
        box((.6, 6.5, .7), (x + 2.75, 3.25, F * 5.6), 'cream', .04)
    box((24.6, .6, 11.6), (0, 14.2, 0), 'cream', .06)              # cornice
    # clock tower with stepped Art Deco top
    box((6.5, 10, 6.5), (0, 19.5, 0), 'stone', .08)
    for i, w in enumerate([5.4, 4.2, 3.0]):
        box((w, 1.4, w), (0, 25.2 + i * 1.4, 0), 'cream' if i % 2 == 0 else 'stone', .05)
    cyl(.35, 3.0, (0, 30.7, 0), 'brass', 12)
    cyl(1.8, .25, (0, 21.5, F * 3.3), 'glowwarm', 32, axis='z')     # clock face
    cyl(2.05, .2, (0, 21.5, F * 3.27), 'brass', 32, axis='z')
    # canopy over the entrance on slim columns
    box((26, .4, 3.6), (0, 6.6, F * 7.4), 'burg', .06)
    for k in range(-3, 4):
        cyl(.14, 6.4, (k * 4.0, 3.2, F * 9.0), 'iron', 10)
    export('station')


# --------------------------------------------------------------------------- The Workbench
def workbench():
    reset()
    F = -1  # front faces -z (towards the river)
    box((18, 1.2, 14), (0, .6, 0), 'brick', .05)                    # brick plinth
    for sx in (-1, 1):
        box((1.2, 9, 14), (sx * 8.4, 4.5, 0), 'brick', .06)         # brick end walls
    box((18, 1.0, 1.0), (0, 8.6, F * 6.6), 'steel', .04)            # front beam
    for k in range(-3, 4):                                          # steel mullions
        box((.3, 7.6, .4), (k * 2.3, 4.6, F * 7.15), 'steel', .03)
    box((17, .3, .5), (0, 1.25, F * 7.1), 'steel', .03)
    # saw-tooth factory roof with glazed north lights
    for i in range(4):
        z = -5.25 + i * 3.5
        box((17.6, .25, 3.9), (0, 10.3, z), 'steel', .03, rot_x=.42)
        box((17.4, 1.5, .12), (0, 10.7, z + 1.75), 'glowwarm', 0)
    box((18.4, .6, 14.4), (0, 9.2, 0), 'steel', .05)
    cyl(.5, 4.0, (6.5, 12.5, 3.5), 'brick', 16)                      # chimney
    export('workbench')


# --------------------------------------------------------------------------- Lamp
def lamp():
    reset()
    cyl(.26, .3, (0, .15, 0), 'iron', 16, bev=.02)                   # base
    cyl(.2, .5, (0, .55, 0), 'iron', 16, r2=.11)
    cyl(.085, 6.2, (0, 3.9, 0), 'iron', 12)                          # pole
    for y in (1.2, 3.0, 5.2):
        cyl(.13, .12, (0, y, 0), 'iron', 12)                         # collars
    # swan-neck arm reaching over the promenade (+z)
    pts = [(0, 6.95), (.35, 7.12), (.75, 7.16), (1.1, 7.08), (1.45, 6.95)]
    for (z0, y0), (z1, y1) in zip(pts, pts[1:]):
        L = math.hypot(z1 - z0, y1 - y0); a = math.atan2(y1 - y0, z1 - z0)
        box((.08, .08, L + .03), (0, (y0 + y1) / 2, (z0 + z1) / 2), 'iron', 0, rot_x=-a)
    box((.06, .5, .06), (0, 6.7, .5), 'iron', 0, rot_x=.6)
    cyl(.24, .26, (0, 6.9, 1.45), 'iron', 16, r2=.08)                # lantern hood
    export('lamp')


if __name__ == '__main__':
    for fn in (departures, bench, station, workbench, lamp):
        fn()
