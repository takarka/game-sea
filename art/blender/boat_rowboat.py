"""Boat 1: Dәulet's wooden rowboat (шлюпка). Bow points +X, waterline at z=0.

Run:  blender -b -P art/blender/boat_rowboat.py -- [--render]
"""
import math
import os
import sys
import bmesh
import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(__file__))
import common as C  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
RENDER = '--render' in sys.argv

L = 3.2          # length
WL = 0.17        # waterline height above keel bottom (shifted to z=0)
STATIONS, SECT = 26, 19


def clamp(x, a, b):
    return max(a, min(b, x))


def hull_params(t):
    """t: 0 = transom (stern), 1 = stem (bow). Returns half-beam, keel z, sheer z."""
    if t < 0.42:
        u = (0.42 - t) / 0.42
        beam = 0.74 - 0.2 * u ** 2
        keel = 0.07 * u ** 2
        sheer = 0.46 + 0.07 * u ** 2
    else:
        s = (t - 0.42) / 0.58
        beam = max(0.74 * max(1 - s ** 2.3, 0.0) ** 0.62, 0.012)
        keel = 0.3 * s ** 2.6
        sheer = 0.46 + 0.2 * s ** 2.2
    return beam, keel - WL, sheer - WL


def section_point(t, v):
    """v in [-1, 1]: -1 port gunwale, 0 keel, 1 starboard gunwale."""
    beam, keel, sheer = hull_params(t)
    th = v * math.pi / 2
    y = beam * math.sin(th) * (1.0 + 0.06 * math.cos(th))
    z = keel + (sheer - keel) * (1 - math.cos(th)) ** 0.62
    x = -L / 2 + t * L
    return Vector((x, y, z))


def build_hull():
    bm = bmesh.new()
    grid = []
    for i in range(STATIONS):
        t = i / (STATIONS - 1)
        row = [bm.verts.new(section_point(t, -1 + 2 * j / (SECT - 1))) for j in range(SECT)]
        grid.append(row)
    for i in range(STATIONS - 1):
        for j in range(SECT - 1):
            bm.faces.new((grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]))
    bm.faces.new(list(reversed(grid[0])))  # transom
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.004)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    hull = C.mesh_from_bmesh('Hull', bm, smooth=True)
    C.add_modifier(hull, 'SOLIDIFY', thickness=0.045, offset=-1.0, use_even_offset=True)
    C.apply_all(hull)
    # paint: outside coral, below waterline teal, inside wood, transom white
    paint = C.material('hull_paint', '#e0553c', rough=0.6)
    bottom = C.material('hull_bottom', '#2f8a8f', rough=0.7)
    wood = C.material('wood_light', '#d6a46a', rough=0.85)
    trans = C.material('transom', '#f6efe3', rough=0.6)
    for m in (paint, bottom, wood, trans):
        hull.data.materials.append(m)
    mw = hull.matrix_world
    for p in hull.data.polygons:
        c = p.center
        n = p.normal
        outward = (n.y * c.y > 0.0) or (abs(c.y) < 0.06 and n.z < -0.2)
        if c.x < -L / 2 + 0.06 and n.x < -0.5:
            p.material_index = 3
        elif not outward or (n.z > 0.6 and c.z > 0.1):
            p.material_index = 2
        elif c.z < 0.02:
            p.material_index = 1
        else:
            p.material_index = 0
    for p in hull.data.polygons:
        p.use_smooth = True
    return hull


def inner_halfwidth(t, z):
    best = 0.0
    for k in range(200):
        v = k / 199
        p = section_point(t, v)
        if p.z <= z:
            best = p.y
    return best - 0.05


def build(root):
    hull = build_hull()
    hull.parent = root
    white = C.material('trim_white', '#fbf6ec', rough=0.55)
    wood = C.material('wood_light', '#d6a46a')
    dark = C.material('wood_dark', '#8a5a35', rough=0.85)
    navy = C.material('navy', '#23304d', rough=0.6)

    # gunwale rail and two rub strakes follow the sheer
    for side in (-1, 1):
        rail = [section_point(i / 40, side) + Vector((0, -side * 0.01, 0.01)) for i in range(41)]
        C.tube_along(f'Gunwale_{side}', rail, 0.04, white).parent = root
        for vv, nm in ((0.72, 'Strake'), (0.45, 'Strake2')):
            pts = [section_point(i / 40, side * vv) + Vector((0, side * 0.012, 0)) for i in range(2, 39)]
            C.tube_along(f'{nm}_{side}', pts, 0.014 if nm == 'Strake' else 0.011, dark if nm == 'Strake' else white).parent = root
    tb = [section_point(0, -1 + 2 * j / 20) + Vector((-0.01, 0, 0.01)) for j in range(21)]
    C.tube_along('TransomRail', tb, 0.04, white).parent = root
    stem = [section_point(1.0 - 0.18 * (1 - k / 10), 0) + Vector((0.03, 0, 0)) for k in range(11)]
    stem.append(section_point(1.0, 0) + Vector((0.05, 0, 0.12)))
    C.tube_along('Stem', stem, 0.035, white).parent = root

    # thwarts (seats) and floorboards
    for t, h, nm in ((0.22, 0.27, 'SeatStern'), (0.52, 0.28, 'SeatMid'), (0.78, 0.3, 'SeatBow')):
        _, keel, sheer = hull_params(t)
        z = sheer - 0.17
        w = inner_halfwidth(t, z) * 2
        s = C.box(nm, (0.26 if nm != 'SeatBow' else 0.2, w, 0.05), (-L / 2 + t * L, 0, z), wood, bevel=0.012)
        s.parent = root
        C.box(nm + 'Knee', (0.18, 0.04, 0.12), (-L / 2 + t * L, 0, z - 0.08), dark, bevel=0.008).parent = root
    zs = 0.05
    ts = [0.012 + 0.95 * k / 30 for k in range(31)]
    port = [Vector((-L / 2 + t * L, -max(inner_halfwidth(t, zs) + 0.03, 0.02), zs)) for t in ts]
    star = [Vector((v.x, -v.y, zs)) for v in reversed(port)]
    bm = bmesh.new()
    vs = [bm.verts.new(v) for v in port + star]
    f = bm.faces.new(vs)
    ext = bmesh.ops.extrude_face_region(bm, geom=[f])
    for v in [g for g in ext['geom'] if isinstance(g, bmesh.types.BMVert)]:
        v.co.z -= 0.05
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    C.mesh_from_bmesh('FloorSole', bm, C.material('wood_sole', '#b9844f', rough=0.9)).parent = root
    for k, y in enumerate((-0.3, -0.15, 0.0, 0.15, 0.3)):
        C.box(f'Floor{k}', (2.0, 0.1, 0.02), (-0.15, y, zs + 0.01), dark, bevel=0.005).parent = root

    # oars in oarlocks, resting at a rowing angle
    oars = bpy.data.objects.new('Oars', None)
    C.link(oars, root)
    tl = 0.5
    for side in (-1, 1):
        lock = section_point(tl, side) + Vector((0, 0, 0.06))
        C.torus(f'Oarlock_{side}', 0.045, 0.012, lock, navy, rot=(math.pi / 2, 0, 0), major=12, minor=6).parent = root
        oar = bpy.data.objects.new(f'Oar_{side}', None)
        C.link(oar, oars)
        oar.location = lock
        shaft = C.cylinder(f'OarShaft_{side}', 0.026, 0.026, 2.1, (0, 0, 0), wood, segs=8, rot=(math.pi / 2, 0, 0))
        shaft.parent = oar
        shaft.location = (0, side * 0.55, 0)
        blade = C.box(f'OarBlade_{side}', (0.17, 0.5, 0.03), (0, side * 1.45, 0), C.material('oar_blade', '#f4c43d', rough=0.6), bevel=0.02)
        blade.parent = oar
        grip = C.cylinder(f'OarGrip_{side}', 0.034, 0.034, 0.18, (0, -side * 0.42, 0), dark, segs=8, rot=(math.pi / 2, 0, 0))
        grip.parent = oar
        oar.rotation_euler = (side * math.radians(-13), 0, side * math.radians(-14))

    # cargo: a parcel tied with rope, a lifebuoy, a stern lantern, a bow ring
    C.box('Parcel', (0.36, 0.34, 0.26), (0.75, 0.0, 0.08 + 0.13 - WL + 0.17), C.material('parcel', '#e9883f', rough=0.8), bevel=0.02).parent = root
    C.box('ParcelBand', (0.37, 0.05, 0.27), (0.75, 0.0, 0.08 + 0.13 - WL + 0.17), C.material('rope', '#f2e2b8', rough=0.9)).parent = root
    p = section_point(0.36, 1)
    buoy = C.torus('Lifebuoy', 0.16, 0.05, p + Vector((0, 0.07, -0.13)), C.material('buoy_white', '#fbf6ec'), rot=(math.pi / 2, 0, 0), major=24, minor=8, alt=C.material('buoy_red', '#d8403a'))
    buoy.parent = root
    sp = section_point(0.04, 0) + Vector((0.08, 0, 0.0))
    _, _, sh0 = hull_params(0.04)
    C.cylinder('LanternPole', 0.026, 0.026, 0.6, (sp.x, 0.0, sh0 + 0.26), dark, segs=8).parent = root
    C.box('LanternCage', (0.14, 0.14, 0.18), (sp.x, 0.0, sh0 + 0.63), navy, bevel=0.01).parent = root
    C.box('LanternGlass', (0.1, 0.15, 0.13), (sp.x, 0.0, sh0 + 0.63), C.material('lantern_glass', '#ffd27a', rough=0.3, emit='#ffbf5e', emit_strength=4.0)).parent = root
    C.cylinder('LanternCap', 0.11, 0.0, 0.08, (sp.x, 0.0, sh0 + 0.76), navy, segs=4, smooth=False).parent = root
    bow = section_point(0.985, 0)
    C.torus('BowRing', 0.05, 0.012, bow + Vector((0.04, 0, -0.05)), navy, rot=(0, math.pi / 2, 0), major=12, minor=6).parent = root
    rope = [bow + Vector((0.04, 0, -0.05))] + [bow + Vector((-0.15 - 0.05 * k, 0.12 * math.sin(k), -0.18 - 0.01 * k)) for k in range(1, 5)]
    C.tube_along('BowRope', rope, 0.014, C.material('rope', '#f2e2b8')).parent = root
    coil = C.torus('RopeCoil', 0.12, 0.025, (0.95 + 0.42, 0.0, hull_params(0.78)[2] - 0.17 + 0.05), C.material('rope', '#f2e2b8'), major=14, minor=6)
    coil.parent = root


def main():
    C.reset_scene()
    root = bpy.data.objects.new('Rowboat', None)
    C.link(root)
    build(root)
    for o in root.children_recursive:
        if o.type == 'MESH':
            for m in o.modifiers:
                pass
    out = os.path.join(ROOT, 'models', 'boat_rowboat.glb')
    C.export_glb(out, root)
    print('exported', out)
    if RENDER:
        C.studio()
        rd = os.path.join(ROOT, 'renders')
        C.render_view(os.path.join(rd, 'rowboat_34.png'), (4.2, -4.6, 2.6), (0.15, 0, 0.2), lens=45)
        C.render_view(os.path.join(rd, 'rowboat_top.png'), (-3.6, -2.8, 4.2), (0.2, 0, 0.0), lens=40)


if __name__ == '__main__':
    main()
