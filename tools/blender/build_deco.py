"""Art Deco frontage for The Necklace: a family of original buildings, built at real scale.

Run with Blender's Python (bpy 4.2):
    python tools/blender/build_deco.py          # writes public/models/world/deco_*.glb

Each variant is one mesh with a few materials. The game draws every copy of a variant as
instances and tints the 'wall' material per building (decoCols in src/main.js), so 60+
buildings cost only a handful of draw calls.

Conventions: GAME coordinates (x right, y up, z = the street side). Ground at y = 0, the
footprint centred on the origin, front face at z = +d/2. Ground floor 4.2 m, upper floors 3.4 m.
Materials: wall (white, tinted per building), trim, frame, glass, glassLit (glows at night),
brass, dark, rail.
"""
import bpy, math, os, random, sys
sys.path.insert(0, os.path.dirname(__file__))
from build_world import reset, mat, g2b, box, cyl, export  # noqa: E402

G0, FH = 4.2, 3.4


def apply_and_join(name):
    objs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    for o in objs:
        bpy.context.view_layer.objects.active = o
        for m in list(o.modifiers):
            bpy.ops.object.modifier_apply(modifier=m.name)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    print(name, 'verts', len(o.data.vertices))


def window(x, y, z, ww=1.7, wh=1.85, lit_p=.38, eyebrow=True, mull=True):
    """Framed window on a facade whose surface is at z, facing +z."""
    box((ww, wh, .06), (x, y, z + .02), 'glassLit' if random.random() < lit_p else 'glass', 0)
    t = .12
    box((ww + 2 * t, t, .16), (x, y + wh / 2 + t / 2, z + .06), 'frame', 0)
    box((ww + 2 * t + .14, t * 1.2, .26), (x, y - wh / 2 - t / 2, z + .1), 'frame', 0)   # sill
    for s in (-1, 1): box((t, wh, .16), (x + s * (ww / 2 + t / 2), y, z + .06), 'frame', 0)
    if mull: box((.07, wh, .1), (x, y, z + .05), 'frame', 0)
    if eyebrow: box((ww + .7, .09, .62), (x, y + wh / 2 + .42, z + .31), 'trim', 0)


def porthole(x, y, z, r=.42):
    cyl(r, .06, (x, y, z + .02), 'glassLit' if random.random() < .3 else 'glass', verts=20, axis='z')
    cyl(r + .1, .14, (x, y, z + .03), 'frame', verts=20, axis='z')


def balcony(x0, x1, y, z, rounded=True):
    """Streamline balcony: slab + solid parapet with curved ends, slim rail on top."""
    L = x1 - x0; cx = (x0 + x1) / 2; dep = 1.15
    box((L, .16, dep), (cx, y, z + dep / 2), 'trim', .03)
    box((L, .95, .12), (cx, y + .55, z + dep - .06), 'wall', .02)
    box((L, .05, .14), (cx, y + 1.05, z + dep - .06), 'rail', 0)
    for b in range(1, 3): box((L + .02, .05, .13), (cx, y + .2 + b * .22, z + dep - .0), 'trim', 0)  # speed lines
    if rounded:
        for s in (-1, 1):
            cyl(dep / 2, .16, (cx + s * L / 2, y, z + dep / 2), 'trim', verts=20)
            cyl(dep / 2, .95, (cx + s * L / 2, y + .55, z + dep / 2), 'wall', verts=20)


def crown_steps(w, d, top, steps=3, fin=True):
    ww, dd, y = w * .62, d * .5, top
    for i in range(steps):
        box((ww, 1.15, dd), (0, y + .575, -d * .05), 'wall', .04)
        box((ww + .2, .16, dd + .2), (0, y + 1.15, -d * .05), 'trim', 0)
        y += 1.15; ww *= .68; dd *= .8
    if fin:
        box((.75, 6.0, .85), (0, top + 3.0, d / 2 - .9), 'trim', .05)
        for k in (-.22, .22): box((.08, 5.2, .1), (k, top + 3.0, d / 2 - .44), 'dark', 0)
        box((1.2, .3, 1.2), (0, top + 6.1, d / 2 - .9), 'trim', .03)
    return y


def sunburst(cx, cy, z, r=1.4, rays=9):
    for i in range(rays):
        a = math.pi * (i + .5) / rays
        L = r * (.75 if i % 2 else 1.0)
        box((.13, L, .08), (cx + math.cos(a) * L / 2, cy + math.sin(a) * L / 2, z), 'brass', 0, rot_z=a - math.pi / 2)


def building(name, w, d, floors, seed, corner=None, fin_bays=(), balconies=(), portholes=False, tank=True, crown=3):
    reset(); random.seed(seed)
    top = G0 + floors * FH; zf = d / 2
    # body + plinth + parapet
    box((w, top, d), (0, top / 2, 0), 'wall', .08)
    box((w + .3, .9, d + .3), (0, .45, 0), 'trim', .04)
    box((w + .25, .7, d + .25), (0, top + .35, 0), 'trim', .04)
    box((w + .45, .14, d + .45), (0, top + .72, 0), 'dark', 0)
    # ground floor: shop glazing, deco entrance with a sunburst
    box((w * .82, 2.7, .1), (0, 2.25, zf + .02), 'glassLit', 0)
    box((w * .82 + .3, .22, .3), (0, 3.7, zf + .12), 'frame', 0)
    for k in range(-2, 3): box((.12, 2.7, .18), (k * w * .82 / 5, 2.25, zf + .06), 'frame', 0)
    box((3.2, 4.6, .5), (0, 2.3, zf + .25), 'trim', .04)
    box((2.0, 3.0, .1), (0, 1.5, zf + .52), 'dark', 0)
    sunburst(0, 3.15, zf + .56, r=.9)
    box((w + .4, .3, .9), (0, G0 - .05, zf + .45), 'trim', .04)                 # canopy band
    # upper floors
    usable = w - 1.4
    nb = max(2, round(usable / 3.3)); pitch = usable / nb
    xs = [-usable / 2 + pitch * (i + .5) for i in range(nb)]
    cr = None
    if corner:
        cr = 3.0
        cx = (-1 if corner == 'L' else 1) * (w / 2 - cr + .2); cz = zf - cr + .2
        xs = [x for x in xs if abs(x - cx) > cr + .6]
    for f in range(floors):
        y0 = G0 + f * FH; wy = y0 + 1.75
        box((w + .2, .2, .28), (0, y0 + .02, zf + .12), 'trim', 0)                # streamline floor band
        for bi, x in enumerate(xs):
            if bi in fin_bays: continue
            if portholes and f == floors - 1 and bi % 2 == 1: porthole(x, wy, zf)
            else: window(x, wy, zf)
        for (b0, b1, fl) in balconies:
            if fl == f or fl == 'all':
                if b0 < len(xs) and b1 < len(xs): balcony(xs[b0] - pitch / 2 + .25, xs[b1] + pitch / 2 - .25, y0 + .06, zf)
    for bi in fin_bays:
        if bi < len(xs):
            x = xs[bi]
            box((1.1, top - G0 + 2.5, .7), (x, G0 + (top - G0 + 2.5) / 2, zf + .35), 'trim', .05)
            box((.5, top - G0 - 1, .12), (x, G0 + (top - G0) / 2, zf + .72), 'glassLit', 0)
    if corner:
        cyl(cr, top, (cx, top / 2, cz), 'wall', verts=40)
        for f in range(floors):
            y0 = G0 + f * FH
            cyl(cr + .04, 1.7, (cx, y0 + 1.75, cz), 'glassLit' if random.random() < .4 else 'glass', verts=40)
            cyl(cr + .22, .2, (cx, y0 + .02, cz), 'trim', verts=40)
            cyl(cr + .3, .1, (cx, y0 + 2.75, cz), 'trim', verts=40)
        cyl(cr + .25, .7, (cx, top + .35, cz), 'trim', verts=40)
        cyl(cr * .55, 2.6, (cx, top + 1.3, cz), 'wall', verts=32)
        cyl(cr * .6, .14, (cx, top + 2.65, cz), 'trim', verts=32)
        cyl(.06, 3.2, (cx, top + 4.2, cz), 'rail', verts=8)
    crown_steps(w, d, top + .7, steps=crown, fin=not fin_bays)
    if tank:
        cyl(1.1, 1.7, (w * .3, top + 1.55, -d * .25), 'dark', verts=18)
        for s in (-1, 1): box((.12, .8, .12), (w * .3 + s * .8, top + .7 + .4, -d * .25), 'rail', 0)
    apply_and_join(name)
    export(name)


VARIANTS = {
    # name: (w, d, floors, seed, kwargs)
    'deco_a': (16, 14, 3, 11, dict(corner='L', balconies=[(1, 2, 1)])),
    'deco_b': (20, 15, 4, 12, dict(fin_bays=(2,), balconies=[(0, 1, 'all'), (3, 4, 'all')], portholes=True)),
    'deco_c': (14, 13, 3, 13, dict(corner='R', crown=2)),
    'deco_d': (22, 16, 5, 14, dict(fin_bays=(1, 4), balconies=[(2, 3, 2), (2, 3, 4)])),
    'deco_e': (18, 14, 4, 15, dict(balconies=[(0, 4, 1), (0, 4, 3)], portholes=True)),
    'deco_f': (26, 16, 8, 16, dict(corner='L', fin_bays=(5,), balconies=[(2, 4, 'all')], crown=2)),
    'deco_g': (24, 16, 7, 17, dict(corner='R', balconies=[(0, 2, 2), (0, 2, 5)], portholes=True)),
}

if __name__ == '__main__':
    only = sys.argv[1:]
    for n, (w, d, fl, sd, kw) in VARIANTS.items():
        if only and n not in only: continue
        building(n, w, d, fl, sd, **kw)
