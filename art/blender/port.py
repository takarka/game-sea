"""Port kit + workshop. Ground at z=0 (buildings), water at z=0 (pier deck top at z=1.0).

Run:  blender -b -P art/blender/port.py -- [--render]
Writes one GLB per piece into art/models/port/ and preview renders into art/renders/.
"""
import math
import os
import random
import sys
import bmesh
import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(__file__))
import common as C  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
OUT = os.path.join(ROOT, 'models', 'port')
M = C.material
NAVY, CREAM, WOOD, WOOD_D = '#23304d', '#fbf6ec', '#d6a46a', '#8a5a35'
rnd = random.Random(7)


def E(name, parent=None, loc=(0, 0, 0)):
    o = bpy.data.objects.new(name, None)
    C.link(o, parent)
    o.location = loc
    return o


def P(o, parent):
    o.parent = parent
    return o


def prism(name, pts, depth, loc, mat, parent, rot=(0, 0, 0)):
    """Extrude a closed XZ profile along Y (centred)."""
    bm = bmesh.new()
    a = [bm.verts.new((x, -depth / 2, z)) for x, z in pts]
    b = [bm.verts.new((x, depth / 2, z)) for x, z in pts]
    n = len(pts)
    for i in range(n):
        bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    bm.faces.new(list(reversed(a)))
    bm.faces.new(b)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = C.mesh_from_bmesh(name, bm, mat)
    o.location = loc
    o.rotation_euler = rot
    return P(o, parent)


def woods():
    return [M('plank_a', '#c9935a', rough=0.9), M('plank_b', '#b98450', rough=0.9), M('plank_c', '#d6a46a', rough=0.9)]


# ------------------------------------------------------------------ small props
def barrel(name, loc, parent, s=1.0, color='#9c6b3e'):
    g = E(name, parent, loc)
    C.cylinder(name + 'Body', 0.28 * s, 0.28 * s, 0.7 * s, (0, 0, 0.35 * s), M('barrel_' + color, color, rough=0.85), segs=12).parent = g
    C.cylinder(name + 'Bulge', 0.31 * s, 0.31 * s, 0.36 * s, (0, 0, 0.35 * s), M('barrel_' + color, color), segs=12).parent = g
    for z in (0.1, 0.6):
        C.cylinder(name + f'Hoop{z}', 0.295 * s, 0.295 * s, 0.05 * s, (0, 0, z * s), M('hoop', '#3d3f46', rough=0.5, metal=0.4), segs=12).parent = g
    return g


def crate(name, loc, parent, s=0.6, color='#c99a5c', rot=0.0):
    g = E(name, parent, loc)
    g.rotation_euler = (0, 0, rot)
    C.box(name + 'Body', (s, s, s), (0, 0, s / 2), M('crate_' + color, color, rough=0.85), bevel=0.02).parent = g
    edge = M('crate_edge', '#8a5a35', rough=0.85)
    for k in (-1, 1):
        C.box(name + f'BandX{k}', (s + 0.02, 0.06, s + 0.02), (0, k * s * 0.32, s / 2), edge).parent = g
    C.box(name + 'Diag', (s * 1.2, 0.05, 0.06), (0, -s / 2 - 0.005, s / 2), edge, rot=(0, math.radians(42), 0)).parent = g
    return g


def rope_coil(name, loc, parent, r=0.22):
    g = E(name, parent, loc)
    rope = M('rope', '#f2e2b8', rough=0.95)
    for k in range(3):
        C.torus(name + f'Loop{k}', r - k * 0.045, 0.035, (0, 0, 0.035 + k * 0.055), rope, major=16, minor=6).parent = g
    return g


def bollard(name, loc, parent):
    g = E(name, parent, loc)
    navy = M('navy', NAVY)
    C.cylinder(name + 'Post', 0.11, 0.13, 0.32, (0, 0, 0.16), navy, segs=10).parent = g
    C.cylinder(name + 'Cap', 0.16, 0.16, 0.06, (0, 0, 0.34), navy, segs=10).parent = g
    return g


def lantern_post(name, loc, parent, h=2.0):
    g = E(name, parent, loc)
    post = M('post_dark', '#5d4030', rough=0.85)
    navy = M('navy', NAVY)
    C.cylinder(name + 'Post', 0.07, 0.09, h, (0, 0, h / 2), post, segs=8).parent = g
    C.box(name + 'Arm', (0.45, 0.06, 0.06), (0.2, 0, h - 0.1), post).parent = g
    C.tube_along(name + 'Hook', [Vector((0.4, 0, h - 0.1)), Vector((0.4, 0, h - 0.22))], 0.012, navy).parent = g
    lz = h - 0.42
    C.box(name + 'Cage', (0.22, 0.22, 0.28), (0.4, 0, lz), navy, bevel=0.015).parent = g
    C.box(name + 'Glass', (0.16, 0.23, 0.2), (0.4, 0, lz), M('lantern_glass', '#ffd27a', rough=0.3, emit='#ffbf5e', emit_strength=4.0)).parent = g
    C.box(name + 'Glass2', (0.23, 0.16, 0.2), (0.4, 0, lz), M('lantern_glass', '#ffd27a')).parent = g
    C.cylinder(name + 'Cap', 0.18, 0.0, 0.14, (0.4, 0, lz + 0.21), navy, segs=4, smooth=False, rot=(0, 0, math.pi / 4)).parent = g
    return g


def flower_box(name, loc, parent, w=0.7, rot=0.0):
    g = E(name, parent, loc)
    g.rotation_euler = (0, 0, rot)
    C.box(name + 'Box', (w, 0.2, 0.16), (0, 0, 0), M('flowerbox', '#7a5233'), bevel=0.02).parent = g
    cols = ['#ff6b8a', '#ffd23f', '#ffffff', '#ff8a3d']
    for k in range(5):
        x = -w / 2 + 0.1 + k * (w - 0.2) / 4
        C.cylinder(name + f'Leaf{k}', 0.07, 0.07, 0.08, (x, 0, 0.11), M('leaf', '#5ca84a'), segs=6).parent = g
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.06)
        f = C.mesh_from_bmesh(name + f'Flower{k}', bm, M('flower' + cols[k % 4], cols[k % 4], rough=0.7))
        f.location = (x, 0.01, 0.18)
        f.parent = g
    return g


# ------------------------------------------------------------------ pier
def pier_straight(root, length=4.0, width=2.4):
    woodm = woods()
    post = M('post_dark', '#5d4030', rough=0.85)
    wet = M('post_wet', '#3f5a4a', rough=0.9)
    n = int(length / 0.28)
    for i in range(n):
        x = -length / 2 + (i + 0.5) * length / n
        C.box(f'Plank{i}', (length / n - 0.03, width + rnd.uniform(-0.06, 0.06), 0.08), (x, rnd.uniform(-0.03, 0.03), 0.96),
              woodm[rnd.randrange(3)], bevel=0.012, rot=(0, 0, rnd.uniform(-0.015, 0.015))).parent = root
    for y in (-width / 2 + 0.25, width / 2 - 0.25):
        C.box(f'Stringer{y}', (length, 0.14, 0.16), (0, y, 0.84), post).parent = root
    for x in (-length / 2 + 0.2, length / 2 - 0.2):
        for y in (-width / 2 + 0.1, width / 2 - 0.1):
            C.cylinder(f'Post{x}{y}', 0.13, 0.14, 1.5, (x, y, 0.45), post, segs=8).parent = root
            C.cylinder(f'PostWet{x}{y}', 0.145, 0.15, 1.6, (x, y, -1.0), wet, segs=8).parent = root
            C.cylinder(f'PostTop{x}{y}', 0.15, 0.13, 0.08, (x, y, 1.22), post, segs=8).parent = root
    return root


def pier_end(root, size=4.2):
    woodm = woods()
    post = M('post_dark', '#5d4030', rough=0.85)
    wet = M('post_wet', '#3f5a4a', rough=0.9)
    n = 15
    for i in range(n):
        y = -size / 2 + (i + 0.5) * size / n
        C.box(f'EndPlank{i}', (size + rnd.uniform(-0.05, 0.05), size / n - 0.03, 0.08), (rnd.uniform(-0.03, 0.03), y, 0.96),
              woodm[rnd.randrange(3)], bevel=0.012).parent = root
    for x in (-size / 2 + 0.15, 0, size / 2 - 0.15):
        for y in (-size / 2 + 0.15, size / 2 - 0.15):
            C.cylinder(f'EndPost{x}{y}', 0.14, 0.15, 1.6, (x, y, 0.5), post, segs=8).parent = root
            C.cylinder(f'EndWet{x}{y}', 0.155, 0.16, 1.6, (x, y, -1.0), wet, segs=8).parent = root
    for k, (x, y) in enumerate(((size / 2 - 0.3, -size / 2 + 0.3), (size / 2 - 0.3, size / 2 - 0.3), (0.2, size / 2 - 0.3), (0.2, -size / 2 + 0.3))):
        bollard(f'EndBollard{k}', (x, y, 1.0), root)
    # ladder down to the water and a bumper tyre
    lx = size / 2 + 0.05
    for y in (-0.25, 0.25):
        C.box(f'LadderRail{y}', (0.06, 0.06, 1.4), (lx, y, 0.35), M('navy', NAVY)).parent = root
    for k in range(4):
        C.cylinder(f'LadderStep{k}', 0.025, 0.025, 0.5, (lx, 0, -0.15 + k * 0.3), M('navy', NAVY), segs=6, rot=(math.pi / 2, 0, 0)).parent = root
    for y in (-1.2, 1.2):
        C.torus(f'Tyre{y}', 0.24, 0.09, (lx + 0.06, y, 0.55), M('tyre', '#2e3138', rough=0.7), rot=(0, math.pi / 2, 0), major=14, minor=8).parent = root
    lantern_post('EndLamp', (-size / 2 + 0.3, -size / 2 + 0.3, 1.0), root)
    rope_coil('EndRope', (size / 2 - 0.9, -size / 2 + 0.5, 1.0), root)
    return root


# ------------------------------------------------------------------ buildings
def gable_roof(name, w, d, h, over, mat, ridge_mat, parent, z):
    """Ridge along Y. Tiled with rows of shingles for texture."""
    hw = w / 2 + over
    slope = math.atan2(h, hw)
    sl = math.hypot(hw, h)
    for side in (-1, 1):
        rows = 5
        for r in range(rows):
            t = (r + 0.5) / rows
            x = side * hw * (1 - t)
            zz = z + h * t
            C.box(f'{name}Tiles{side}{r}', (sl / rows + 0.06, d + 2 * over, 0.07), (x, 0, zz + 0.03), mat, bevel=0.015,
                  rot=(0, side * slope, 0)).parent = parent
    C.box(name + 'Ridge', (0.18, d + 2 * over + 0.04, 0.12), (0, 0, z + h + 0.04), ridge_mat, bevel=0.03).parent = parent
    prism(name + 'Gable', [(-w / 2, 0), (w / 2, 0), (0, h * w / (2 * hw))], d, (0, 0, z), M('gable_' + name, '#f6efe3'), parent)


def siding_walls(name, w, d, h, color, parent, z0=0.0):
    """Clapboard walls: stacked boards with a slight overlap."""
    mat = M('wall_' + color, color, rough=0.8)
    shade = M('wall_shade_' + color, color, rough=0.9)
    C.box(name + 'Core', (w, d, h), (0, 0, z0 + h / 2), mat).parent = parent
    rows = max(3, int(h / 0.22))
    for r in range(rows):
        zz = z0 + (r + 0.5) * h / rows
        C.box(f'{name}Board{r}', (w + 0.04, d + 0.04, 0.05), (0, 0, zz - h / rows / 2 + 0.03), shade).parent = parent
    trim = M('trim_white', CREAM, rough=0.6)
    for x in (-w / 2, w / 2):
        for y in (-d / 2, d / 2):
            C.box(f'{name}Corner{x}{y}', (0.1, 0.1, h), (x, y, z0 + h / 2), trim).parent = parent


def window_shutters(name, loc, parent, w=0.55, h=0.6, shutter='#3f7fa3', axis='y', night_glow=True):
    g = E(name, parent, loc)
    if axis == 'x':
        g.rotation_euler = (0, 0, math.pi / 2)
    trim = M('trim_white', CREAM)
    C.box(name + 'Frame', (w + 0.1, 0.06, h + 0.1), (0, 0, 0), trim, bevel=0.01).parent = g
    C.box(name + 'Glass', (w, 0.08, h), (0, 0, 0), M('window_glow', '#ffd27a', rough=0.3, emit='#ffbf5e', emit_strength=0.0)).parent = g
    C.box(name + 'Mullion', (0.04, 0.09, h), (0, 0, 0), trim).parent = g
    C.box(name + 'Transom', (w, 0.09, 0.04), (0, 0, 0), trim).parent = g
    sh = M('shutter_' + shutter, shutter, rough=0.7)
    for s in (-1, 1):
        C.box(name + f'Shutter{s}', (w * 0.5, 0.05, h + 0.06), (s * (w * 0.75 + 0.06), 0.02, 0), sh, bevel=0.01).parent = g
    C.box(name + 'Sill', (w + 0.2, 0.14, 0.05), (0, 0.04, -h / 2 - 0.06), trim).parent = g
    return g


def house(root, w=2.6, d=2.2, h=1.8, wall='#f4c95d', roof='#c5523f', shutter='#3f7fa3', door='#7a4a2e', flowers=True):
    C.box('Foundation', (w + 0.2, d + 0.2, 0.25), (0, 0, 0.125), M('stone', '#a39a8c', rough=0.95), bevel=0.04).parent = root
    siding_walls('Walls', w, d, h, wall, root, z0=0.25)
    gable_roof('Roof', w, d, h * 0.55, 0.25, M('roof_' + roof, roof, rough=0.75), M('ridge', '#6b4a3a'), root, 0.25 + h)
    fy = d / 2 + 0.03
    C.box('Door', (0.6, 0.08, 1.1), (-w * 0.22, fy, 0.25 + 0.55), M('door_' + door, door, rough=0.75), bevel=0.02).parent = root
    C.box('DoorFrame', (0.72, 0.06, 1.18), (-w * 0.22, fy - 0.02, 0.25 + 0.58), M('trim_white', CREAM)).parent = root
    C.cylinder('DoorKnob', 0.03, 0.03, 0.05, (-w * 0.22 + 0.2, fy + 0.05, 0.85), M('brass', '#d9a441', rough=0.4, metal=0.6), rot=(math.pi / 2, 0, 0)).parent = root
    C.box('Step', (0.9, 0.4, 0.12), (-w * 0.22, fy + 0.2, 0.06), M('stone', '#a39a8c'), bevel=0.02).parent = root
    window_shutters('WinFront', (w * 0.22, fy + 0.01, 0.25 + h * 0.58), root, shutter=shutter)
    window_shutters('WinSide', (w / 2 + 0.03, 0, 0.25 + h * 0.58), root, shutter=shutter, axis='x')
    window_shutters('WinBack', (0, -fy - 0.01, 0.25 + h * 0.58), root, shutter=shutter)
    C.box('Chimney', (0.35, 0.35, 0.9), (w * 0.25, -d * 0.2, 0.25 + h + 0.5), M('brick', '#b5634b', rough=0.9), bevel=0.02).parent = root
    C.box('ChimneyTop', (0.45, 0.45, 0.08), (w * 0.25, -d * 0.2, 0.25 + h + 0.98), M('stone', '#a39a8c')).parent = root
    if flowers:
        flower_box('Flowers', (w * 0.22, fy + 0.12, 0.25 + h * 0.58 - 0.42), root, w=0.75)
    return root


def shop(root):
    house(root, w=3.0, d=2.4, h=1.9, wall='#9fd3c7', roof='#3f7fa3', shutter='#e0553c', flowers=False)
    fy = 1.2 + 0.03
    # striped awning over the counter
    n = 8
    for k in range(n):
        col = '#e0553c' if k % 2 == 0 else CREAM
        C.box(f'Awning{k}', (3.2 / n, 0.9, 0.05), (-1.6 + (k + 0.5) * 3.2 / n, fy + 0.4, 1.95), M('awning_' + col, col, rough=0.8),
              rot=(math.radians(-22), 0, 0)).parent = root
    for k in range(n):
        col = '#e0553c' if k % 2 == 0 else CREAM
        prism(f'AwningFlap{k}', [(-0.2, 0), (0.2, 0), (0, -0.16)], 0.04, (-1.6 + (k + 0.5) * 3.2 / n, fy + 0.82, 1.79), M('awning_' + col, col), root)
    C.box('Counter', (1.6, 0.5, 0.75), (0.55, fy + 0.3, 0.6), M('counter', '#b98450', rough=0.85), bevel=0.03).parent = root
    fruit = [('#ff8a3d', 'orange'), ('#e2483a', 'apple'), ('#ffd23f', 'lemon')]
    for k, (col, nm) in enumerate(fruit):
        x = 0.05 + k * 0.5
        C.box(f'FruitCrate{k}', (0.42, 0.36, 0.16), (x, fy + 0.3, 1.05), M('crate_#c99a5c', '#c99a5c'), bevel=0.02).parent = root
        for j in range(5):
            bm = bmesh.new()
            bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.07)
            f = C.mesh_from_bmesh(f'Fruit{k}{j}', bm, M('fruit_' + nm, col, rough=0.6))
            f.location = (x - 0.12 + (j % 3) * 0.12, fy + 0.24 + (j // 3) * 0.12, 1.16)
            f.parent = root
    # sign with a basket icon
    C.box('SignBoard', (1.3, 0.08, 0.5), (0, fy + 0.05, 2.55), M('sign', '#fbf6ec'), bevel=0.03).parent = root
    C.box('SignBorder', (1.4, 0.06, 0.6), (0, fy + 0.02, 2.55), M('navy', NAVY), bevel=0.03).parent = root
    C.box('BasketBody', (0.4, 0.06, 0.2), (0, fy + 0.11, 2.5), M('basket', '#c98a4b')).parent = root
    C.torus('BasketHandle', 0.16, 0.025, (0, fy + 0.11, 2.6), M('basket', '#c98a4b'), rot=(math.pi / 2, 0, 0), major=12, minor=5).parent = root
    for k in range(3):
        crate(f'ShopCrate{k}', (1.75 + 0.02 * k, 0.6 - k * 0.62, 0), root, s=0.55, color=['#c99a5c', '#e9883f', '#4aa3d8'][k], rot=0.2 * k)
    barrel('ShopBarrel', (1.8, -1.3, 0), root)
    return root


def task_board(root):
    post = M('post_dark', '#5d4030', rough=0.85)
    for x in (-0.85, 0.85):
        C.box(f'BoardPost{x}', (0.14, 0.14, 2.2), (x, 0, 1.1), post, bevel=0.02).parent = root
    C.box('Board', (1.9, 0.1, 1.2), (0, 0, 1.4), M('board_cork', '#c48c55', rough=0.95), bevel=0.03).parent = root
    C.box('BoardFrame', (2.0, 0.08, 1.3), (0, -0.02, 1.4), M('wood_dark', WOOD_D)).parent = root
    prism('BoardRoof', [(-1.25, 0), (1.25, 0), (0, 0.4)], 0.6, (0, 0, 2.05), M('roof_#c5523f', '#c5523f', rough=0.75), root)
    paper = M('paper', '#fff7e6', rough=0.9)
    icons = [('#ff8a3d', 'box'), ('#7fd7a0', 'sphere'), ('#4aa3d8', 'box')]
    for k, (col, kind) in enumerate(icons):
        x = -0.6 + k * 0.6
        rot = (0, rnd.uniform(-0.1, 0.1), 0)
        C.box(f'Card{k}', (0.48, 0.03, 0.62), (x, 0.07, 1.4), paper, rot=rot).parent = root
        C.cylinder(f'Pin{k}', 0.03, 0.03, 0.04, (x, 0.1, 1.67), M('pin_red', '#e2483a'), rot=(math.pi / 2, 0, 0)).parent = root
        if kind == 'box':
            C.box(f'CardIcon{k}', (0.2, 0.03, 0.18), (x, 0.09, 1.38), M('icon_' + col, col)).parent = root
        else:
            C.cylinder(f'CardIcon{k}', 0.1, 0.1, 0.03, (x, 0.09, 1.38), M('icon_' + col, col), rot=(math.pi / 2, 0, 0)).parent = root
        for j in range(3):
            C.box(f'CardStar{k}{j}', (0.06, 0.03, 0.06), (x - 0.1 + j * 0.1, 0.09, 1.18), M('star', '#ffc23d', emit='#ffc23d', emit_strength=0.3)).parent = root
    C.cylinder('Bell', 0.1, 0.16, 0.18, (1.0, 0.25, 1.85), M('brass', '#d9a441', rough=0.4, metal=0.6), segs=12).parent = root
    return root


# ------------------------------------------------------------------ workshop exterior (boathouse)
def wrench_icon(name, loc, parent, s=1.0, mat=None, axis='y'):
    g = E(name, parent, loc)
    mat = mat or M('icon_metal', '#c9d3dc', rough=0.3, metal=0.7)
    C.box(name + 'Handle', (0.08 * s, 0.04, 0.5 * s), (0, 0, -0.1 * s), mat, bevel=0.01).parent = g
    C.torus(name + 'Head', 0.1 * s, 0.035 * s, (0, 0, 0.2 * s), mat, rot=(math.pi / 2, 0, 0), major=12, minor=6).parent = g
    return g


def workshop_exterior(root):
    w, d, h = 6.0, 5.0, 2.6   # door side faces +X (towards the water)
    C.box('WsFoundation', (w + 0.3, d + 0.3, 0.3), (0, 0, 0.15), M('stone', '#a39a8c', rough=0.95), bevel=0.05).parent = root
    wall = M('ws_wall', '#b8483a', rough=0.85)
    trim = M('trim_white', CREAM)
    # vertical board-and-batten walls, with a big door opening on +X
    for side in (-1, 1):
        C.box(f'WsSide{side}', (w, 0.18, h), (0, side * d / 2, 0.3 + h / 2), wall).parent = root
        for k in range(int(w / 0.4)):
            C.box(f'WsBatten{side}{k}', (0.05, 0.06, h), (-w / 2 + 0.2 + k * 0.4, side * (d / 2 + 0.1), 0.3 + h / 2), M('ws_batten', '#9e3a30')).parent = root
    C.box('WsBack', (0.18, d, h), (-w / 2, 0, 0.3 + h / 2), wall).parent = root
    for y in (-d / 2 + 0.6, d / 2 - 0.6):
        C.box(f'WsFrontPier{y}', (0.18, 1.2, h), (w / 2, y, 0.3 + h / 2), wall).parent = root
    C.box('WsFrontHeader', (0.16, d - 2.38, 0.6), (w / 2, 0, 0.3 + h - 0.3), wall).parent = root
    for y in (-d / 2 + 0.03, d / 2 - 0.03):
        C.box(f'WsCorner{y}', (0.12, 0.12, h), (w / 2 + 0.05, y, 0.3 + h / 2), trim).parent = root
    # opened barn doors (swung out)
    for s in (-1, 1):
        dg = E(f'WsDoor{s}', root, (w / 2 + 0.05, s * (d / 2 - 1.2), 0.3))
        dg.rotation_euler = (0, 0, s * math.radians(100))
        C.box(f'WsDoorLeaf{s}', (0.08, 1.3, h - 0.65), (0, -s * 0.65, (h - 0.65) / 2), M('ws_door', '#e9b04f', rough=0.8), bevel=0.02).parent = dg
        C.box(f'WsDoorX{s}', (0.1, 1.6, 0.1), (0.02, -s * 0.65, (h - 0.65) / 2), trim, rot=(s * math.atan2(h - 0.65, 1.3), 0, 0)).parent = dg
    gable_roof('WsRoof', w, d, 1.7, 0.35, M('ws_roof', '#3f5e7a', rough=0.75), M('ridge', '#6b4a3a'), root, 0.3 + h)
    # sign: board with crossed wrench + hammer
    sz = 0.3 + h + 0.55
    C.box('WsSign', (0.1, 1.9, 0.75), (w / 2 + 0.3, 0, sz), M('sign', '#fbf6ec'), bevel=0.04).parent = root
    C.box('WsSignBorder', (0.08, 2.0, 0.85), (w / 2 + 0.26, 0, sz), M('navy', NAVY), bevel=0.04).parent = root
    wg = wrench_icon('WsWrench', (w / 2 + 0.37, -0.25, sz), root, s=1.0, mat=M('navy', NAVY))
    wg.rotation_euler = (math.radians(40), 0, math.pi / 2)
    hg = E('WsHammer', root, (w / 2 + 0.37, 0.25, sz))
    hg.rotation_euler = (math.radians(-40), 0, 0)
    C.box('WsHammerHandle', (0.04, 0.08, 0.55), (0, 0, -0.05), M('wood_dark', WOOD_D)).parent = hg
    C.box('WsHammerHead', (0.06, 0.3, 0.12), (0, 0, 0.24), M('navy', NAVY), bevel=0.02).parent = hg
    # slipway rails down into the water, cradle inside
    rail = M('rail', '#5d4030', rough=0.85)
    a, L, x0, z0 = math.radians(10), 10.0, -2.6, 0.36
    cx, cz = x0 + L / 2 * math.cos(a), z0 - L / 2 * math.sin(a)
    for y in (-0.7, 0.7):
        C.box(f'SlipRail{y}', (L, 0.2, 0.16), (cx, y, cz), rail, rot=(0, a, 0)).parent = root
    for k in range(10):
        t = 0.4 + k * 1.0
        C.box(f'SlipSleeper{k}', (0.22, 2.0, 0.12), (x0 + t * math.cos(a), 0, z0 - t * math.sin(a) - 0.12), M('post_wet', '#3f5a4a'), rot=(0, a, 0)).parent = root
    C.box('WsFloor', (w - 0.3, d - 0.3, 0.06), (0, 0, 0.32), M('ws_floor', '#b98450', rough=0.9)).parent = root
    # side window, lamp, smoke-stack, side lean-to with lumber
    window_shutters('WsWindow', (0.0, -d / 2 - 0.1, 0.3 + h * 0.6), root, w=0.9, h=0.6, shutter='#3f7fa3')
    root.children[-1].rotation_euler = (0, 0, math.pi)
    C.cylinder('WsStack', 0.16, 0.16, 1.6, (-1.6, d / 2 - 0.8, 0.3 + h + 1.4), M('stack', '#3d3f46', rough=0.6, metal=0.3), segs=10).parent = root
    C.cylinder('WsStackCap', 0.25, 0.0, 0.18, (-1.6, d / 2 - 0.8, 0.3 + h + 2.28), M('stack', '#3d3f46'), segs=10).parent = root
    lantern_post('WsLamp', (w / 2 + 0.5, -d / 2 - 0.3, 0), root, h=2.3)
    lean = E('WsLeanTo', root, (0, d / 2 + 0.75, 0))
    C.box('LeanRoof', (3.2, 1.3, 0.08), (0, 0, 2.0), M('ws_roof', '#3f5e7a'), rot=(math.radians(-14), 0, 0)).parent = lean
    for x in (-1.5, 1.5):
        C.box(f'LeanPost{x}', (0.1, 0.1, 1.9), (x, 0.55, 0.95), M('post_dark', '#5d4030')).parent = lean
    for k in range(6):
        C.box(f'Lumber{k}', (2.6, 0.18, 0.08), (0, -0.3 + (k % 3) * 0.2, 0.06 + (k // 3) * 0.09), woods()[k % 3], bevel=0.01).parent = lean
    barrel('WsBarrel', (-w / 2 + 0.2, d / 2 + 0.6, 0), root, color='#2f7fa8')
    crate('WsCrate', (w / 2 - 0.6, d / 2 + 0.5, 0), root, s=0.55)
    anchor = E('WsAnchor', root, (-w / 2 - 0.1, -1.4, 1.4))
    anchor.rotation_euler = (0, 0, math.pi / 2)
    C.box('AnchorShank', (0.08, 0.08, 1.0), (0, 0, 0), M('navy', NAVY)).parent = anchor
    C.torus('AnchorArms', 0.35, 0.05, (0, 0, -0.3), M('navy', NAVY), rot=(math.pi / 2, 0, 0), major=16, minor=6).parent = anchor
    C.box('AnchorStock', (0.06, 0.06, 0.6), (0, 0, 0.42), M('navy', NAVY), rot=(math.pi / 2, 0, 0)).parent = anchor
    return root


# ------------------------------------------------------------------ workshop interior
def tool_silhouette(name, kind, loc, parent):
    g = E(name, parent, loc)
    metal = M('tool_metal', '#c9d3dc', rough=0.3, metal=0.7)
    handle = M('tool_handle', '#e0553c', rough=0.6)
    wood = M('wood_dark', WOOD_D)
    if kind == 'hammer':
        C.box(name + 'H', (0.06, 0.05, 0.45), (0, 0, 0), wood).parent = g
        C.box(name + 'Head', (0.24, 0.07, 0.1), (0, 0, 0.24), metal, bevel=0.02).parent = g
    elif kind == 'saw':
        prism(name + 'Blade', [(-0.05, -0.32), (0.18, -0.32), (0.05, 0.22), (-0.05, 0.22)], 0.02, (0, 0, 0), metal, g)
        C.box(name + 'Grip', (0.12, 0.05, 0.2), (0, 0, 0.3), handle, bevel=0.03).parent = g
    elif kind == 'wrench':
        wrench_icon(name + 'W', (0, 0, 0), g, s=0.9, mat=metal)
    elif kind == 'screwdriver':
        C.cylinder(name + 'Shaft', 0.015, 0.015, 0.25, (0, 0, -0.08), metal, segs=6).parent = g
        C.cylinder(name + 'Grip', 0.04, 0.035, 0.16, (0, 0, 0.12), handle, segs=8).parent = g
    elif kind == 'pliers':
        for s in (-1, 1):
            C.box(name + f'Arm{s}', (0.035, 0.04, 0.3), (s * 0.04, 0, -0.05), handle, rot=(0, s * 0.18, 0)).parent = g
        C.box(name + 'Jaw', (0.06, 0.04, 0.12), (0, 0, 0.16), metal).parent = g
    return g


def paint_can(name, loc, color, parent):
    g = E(name, parent, loc)
    C.cylinder(name + 'Can', 0.12, 0.12, 0.2, (0, 0, 0.1), M('can_metal', '#c9d3dc', rough=0.35, metal=0.6), segs=12).parent = g
    C.cylinder(name + 'Label', 0.123, 0.123, 0.11, (0, 0, 0.1), M('paint_' + color, color, rough=0.5), segs=12).parent = g
    C.cylinder(name + 'Drip', 0.124, 0.124, 0.03, (0, 0, 0.19), M('paint_' + color, color), segs=12).parent = g
    return g


def workshop_interior(root, boat_builder=None):
    W, D, H = 9.0, 7.0, 3.6   # room; camera looks from +Y (open side)
    floor = woods()
    nf = math.ceil((W + 0.3) / 0.35)
    for k in range(nf):
        C.box(f'IntFloor{k}', (0.33, D + 0.2, 0.08), (-W / 2 - 0.15 + 0.175 + k * 0.35, 0.1, -0.04), floor[k % 3]).parent = root
    wall = M('int_wall', '#e9c79a', rough=0.9)
    wall2 = M('int_wall2', '#d9b383', rough=0.9)
    for k in range(int(W / 0.5)):
        C.box(f'BackBoard{k}', (0.48, 0.12, H), (-W / 2 + 0.25 + k * 0.5, -D / 2, H / 2), wall if k % 2 else wall2).parent = root
    for k in range(int(D / 0.5)):
        for s in (-1, 1):
            C.box(f'SideBoard{s}{k}', (0.12, 0.48, H), (s * W / 2, -D / 2 + 0.25 + k * 0.5, H / 2), wall if k % 2 else wall2).parent = root
    beam = M('beam', '#7a5233', rough=0.85)
    for x in (-3, 0, 3):
        C.box(f'Beam{x}', (0.22, D, 0.25), (x, 0, H - 0.1), beam).parent = root
        C.box(f'Column{x}', (0.2, 0.2, H), (x, -D / 2 + 0.2, H / 2), beam).parent = root
    # big window in the back wall showing the sea
    C.box('IntWindowSea', (2.4, 0.05, 1.3), (2.6, -D / 2 + 0.08, 2.0), M('sea_view', '#7fd0e6', rough=0.2, emit='#bfe9f5', emit_strength=0.6)).parent = root
    C.box('IntWindowFrame', (2.6, 0.08, 1.5), (2.6, -D / 2 + 0.05, 2.0), M('trim_white', CREAM)).parent = root
    C.box('IntWindowCross', (0.06, 0.1, 1.3), (2.6, -D / 2 + 0.1, 2.0), M('trim_white', CREAM)).parent = root
    C.box('IntWindowCross2', (2.4, 0.1, 0.06), (2.6, -D / 2 + 0.1, 2.0), M('trim_white', CREAM)).parent = root
    # slipway cradle (stapel) in the middle, where the player's boat sits
    cradle = E('Cradle', root, (0, 0.2, 0))
    rail = M('rail', '#5d4030', rough=0.85)
    for y in (-0.7, 0.7):
        C.box(f'CradleRail{y}', (6.0, 0.18, 0.14), (0, y, 0.07), rail).parent = cradle
    for x in (-1.6, 0.0, 1.6):
        prism(f'CradleChock{x}', [(-0.9, 0), (0.9, 0), (0.55, 0.45), (0.3, 0.3), (-0.3, 0.3), (-0.55, 0.45)], 0.3, (x, 0, 0.14), M('chock', '#c48c55'), cradle,
              rot=(0, 0, math.pi / 2))
    E('BoatAnchor', cradle, (0, 0, 0.55))  # game places the boat here
    # tool wall (pegboard with silhouettes) + workbench with vise
    C.box('Pegboard', (2.8, 0.05, 1.4), (-2.6, -D / 2 + 0.1, 1.9), M('pegboard', '#f3e2c0', rough=0.95)).parent = root
    for k, kind in enumerate(('hammer', 'saw', 'wrench', 'screwdriver', 'pliers', 'hammer')):
        tool_silhouette(f'Tool{k}', kind, (-3.6 + k * 0.42, -D / 2 + 0.16, 1.95), root)
    C.box('Bench', (3.0, 0.9, 0.1), (-2.6, -D / 2 + 0.6, 0.95), M('bench_top', '#c99a5c'), bevel=0.02).parent = root
    for x in (-3.95, -1.25):
        for y in (-D / 2 + 0.25, -D / 2 + 0.95):
            C.box(f'BenchLeg{x}{y}', (0.1, 0.1, 0.92), (x, y, 0.46), beam).parent = root
    C.box('BenchShelf', (2.8, 0.75, 0.05), (-2.6, -D / 2 + 0.6, 0.3), beam).parent = root
    vise = E('Vise', root, (-1.4, -D / 2 + 0.95, 1.0))
    C.box('ViseBody', (0.3, 0.22, 0.2), (0, 0, 0.1), M('vise', '#3f7fa3', rough=0.5, metal=0.4), bevel=0.03).parent = vise
    C.cylinder('ViseScrew', 0.025, 0.025, 0.4, (0, 0.2, 0.1), M('tool_metal', '#c9d3dc'), rot=(math.pi / 2, 0, 0)).parent = vise
    for k in range(4):
        C.box(f'Shaving{k}', (0.12, 0.04, 0.02), (-3.2 + k * 0.15, -D / 2 + 0.5 + 0.05 * k, 1.01), M('shaving', '#f0d29a'), rot=(0, 0, k)).parent = root
    # paint shelf: the colours the child can paint the boat
    C.box('PaintShelf', (2.2, 0.4, 0.06), (W / 2 - 1.4, -D / 2 + 0.3, 1.2), beam).parent = root
    C.box('PaintShelf2', (2.2, 0.4, 0.06), (W / 2 - 1.4, -D / 2 + 0.3, 0.6), beam).parent = root
    colors = ['#e0553c', '#ffc23d', '#5cc46a', '#2f7fa8', '#9b6bd1', '#ff8fb1', '#ffffff', '#23304d']
    for k, c in enumerate(colors):
        paint_can(f'Paint{k}', (W / 2 - 2.3 + (k % 4) * 0.55, -D / 2 + 0.3, 1.23 if k < 4 else 0.63), c, root)
    C.cylinder('Brush', 0.02, 0.02, 0.35, (W / 2 - 0.6, -D / 2 + 0.35, 1.45), M('wood_dark', WOOD_D), rot=(0.4, 0, 0)).parent = root
    # upgrades table: outboard engine on a stand, propeller, rolled sail, ship wheel
    C.box('UpgradeTable', (2.0, 1.0, 0.08), (W / 2 - 1.3, 1.6, 0.8), M('bench_top', '#c99a5c'), bevel=0.02).parent = root
    for x in (W / 2 - 2.2, W / 2 - 0.4):
        for y in (1.2, 2.0):
            C.box(f'TableLeg{x}{y}', (0.08, 0.08, 0.8), (x, y, 0.4), beam).parent = root
    eng = E('UpgradeEngine', root, (W / 2 - 1.8, 1.6, 0.84))
    C.box('EngCowl', (0.45, 0.4, 0.5), (0, 0, 0.32), M('motor_cowl', '#2b2f3a', rough=0.4), bevel=0.12).parent = eng
    C.box('EngStripe', (0.46, 0.41, 0.07), (0, 0, 0.3), M('motor_orange', '#f08a3c'), bevel=0.03).parent = eng
    C.box('EngStand', (0.3, 0.3, 0.08), (0, 0, 0.04), beam).parent = eng
    prop = E('UpgradePropeller', root, (W / 2 - 0.9, 1.5, 0.95))
    C.cylinder('PropHub', 0.06, 0.06, 0.1, (0, 0, 0), M('brass', '#d9a441', rough=0.4, metal=0.6)).parent = prop
    for k in range(3):
        C.box(f'PropBlade{k}', (0.06, 0.32, 0.12), (0, 0, 0), M('brass', '#d9a441'), bevel=0.03, rot=(k * 2 * math.pi / 3, 0.4, 0)).parent = prop
    C.cylinder('SailRoll', 0.12, 0.12, 1.6, (W / 2 - 1.3, 2.4, 0.95), M('sailcloth', '#fff4df', rough=0.9), segs=10, rot=(0, math.pi / 2, 0)).parent = root
    C.torus('SailRollTie', 0.125, 0.02, (W / 2 - 1.6, 2.4, 0.95), M('sail_band', '#f08a3c'), rot=(0, math.pi / 2, 0), major=12, minor=5).parent = root
    wheel = E('ShipWheel', root, (W / 2 - 0.15, 0.2, 1.7))
    wheel.rotation_euler = (0, math.pi / 2, 0)
    C.torus('WheelRim', 0.4, 0.04, (0, 0, 0), M('wood_dark', WOOD_D), major=20, minor=6).parent = wheel
    for k in range(8):
        a = k * math.pi / 4
        C.box(f'WheelSpoke{k}', (0.62, 0.04, 0.04), (math.cos(a) * 0.3, math.sin(a) * 0.3, 0), M('wood_dark', WOOD_D), rot=(0, 0, a)).parent = wheel
    # chain hoist hanging from the middle beam, hanging lamps
    C.box('HoistTrolley', (0.3, 0.3, 0.2), (0, 0.2, H - 0.35), M('vise', '#3f7fa3'), bevel=0.03).parent = root
    links = [Vector((0, 0.2, H - 0.5 - k * 0.12)) for k in range(10)]
    C.tube_along('HoistChain', links, 0.02, M('tool_metal', '#c9d3dc')).parent = root
    C.torus('HoistHook', 0.08, 0.02, (0, 0.2, H - 1.75), M('navy', NAVY), rot=(math.pi / 2, 0, 0), major=10, minor=5).parent = root
    for x in (-3, 3):
        C.tube_along(f'LampWire{x}', [Vector((x, 0.8, H - 0.2)), Vector((x, 0.8, H - 0.9))], 0.012, M('navy', NAVY)).parent = root
        C.cylinder(f'LampShade{x}', 0.08, 0.32, 0.25, (x, 0.8, H - 1.0), M('lampshade', '#2f7f6f', rough=0.5), segs=12).parent = root
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=2, radius=0.1)
        b = C.mesh_from_bmesh(f'LampBulb{x}', bm, M('bulb', '#fff1c4', emit='#ffd27a', emit_strength=8.0))
        b.location = (x, 0.8, H - 1.12)
        b.parent = root
    # clutter
    barrel('IntBarrel', (-W / 2 + 0.5, 2.2, 0), root, color='#2f7fa8')
    barrel('IntBarrel2', (-W / 2 + 0.6, 1.5, 0), root)
    crate('IntCrate', (-W / 2 + 0.7, 0.6, 0), root, s=0.6)
    crate('IntCrate2', (-W / 2 + 0.7, 0.6, 0.6), root, s=0.45, color='#e9883f', rot=0.3)
    rope_coil('IntRope', (-1.0, 2.6, 0), root, r=0.3)
    for k in range(5):
        C.box(f'IntLumber{k}', (3.0, 0.2, 0.08), (-0.5, -D / 2 + 1.6 + (k % 2) * 0.05, 0.04 + k * 0.09), woods()[k % 3], bevel=0.01).parent = root
    stool = E('Stool', root, (-2.0, -1.2, 0))
    C.cylinder('StoolSeat', 0.25, 0.25, 0.06, (0, 0, 0.6), M('bench_top', '#c99a5c'), segs=12).parent = stool
    for k in range(3):
        a = k * 2 * math.pi / 3
        C.box(f'StoolLeg{k}', (0.05, 0.05, 0.6), (math.cos(a) * 0.17, math.sin(a) * 0.17, 0.3), beam, rot=(math.sin(a) * 0.12, -math.cos(a) * 0.12, 0)).parent = stool
    if boat_builder:
        b = E('PreviewBoat', root, (0, 0.2, 0.6))
        boat_builder(b)
    return root


# ------------------------------------------------------------------ build + export
PIECES = {
    'pier_straight': pier_straight, 'pier_end': pier_end, 'house_yellow': lambda r: house(r),
    'house_blue': lambda r: house(r, w=2.2, d=2.0, h=1.6, wall='#7fb7d6', roof='#f6efe3', shutter='#e0553c', door='#2f5f8f'),
    'house_white': lambda r: house(r, w=2.8, d=2.3, h=2.0, wall='#f6efe3', roof='#3f7fa3', shutter='#5cc46a', door='#c5523f'),
    'shop': shop, 'task_board': task_board, 'workshop': workshop_exterior,
    'lamp_post': lambda r: lantern_post('Lamp', (0, 0, 0), r), 'barrel': lambda r: barrel('Barrel', (0, 0, 0), r),
    'crate': lambda r: crate('Crate', (0, 0, 0), r), 'rope_coil': lambda r: rope_coil('Rope', (0, 0, 0), r),
    'bollard': lambda r: bollard('Bollard', (0, 0, 0), r),
}


def export_all():
    os.makedirs(OUT, exist_ok=True)
    for name, fn in PIECES.items():
        C.reset_scene()
        C._MATS.clear()
        root = E(name)
        fn(root)
        C.export_glb(os.path.join(OUT, name + '.glb'), root)
        print('exported', name)
    C.reset_scene()
    C._MATS.clear()
    root = E('workshop_interior')
    workshop_interior(root)
    C.export_glb(os.path.join(OUT, 'workshop_interior.glb'), root)
    print('exported workshop_interior')


def island_base(parent):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=28, radius1=16, radius2=14.5, depth=1.2)
    s = C.mesh_from_bmesh('Sand', bm, M('sand', '#f3d995', rough=1.0))
    s.location = (-5, 0, 0.4)
    s.parent = parent
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=24, radius1=13, radius2=12, depth=0.4)
    g = C.mesh_from_bmesh('Grass', bm, M('grass', '#7fbf5a', rough=1.0))
    g.location = (-7.5, 0, 1.1)
    g.parent = parent


def render_previews():
    sys.path.insert(0, os.path.dirname(__file__))
    import boat_rowboat
    rd = os.path.join(ROOT, 'renders')
    # assembled port
    C.reset_scene()
    C._MATS.clear()
    scene_root = E('PortPreview')
    island_base(scene_root)
    pier = E('Pier', scene_root, (11.5, 0, 0))
    pier_straight(pier, length=4.0)
    pier2 = E('Pier2', scene_root, (15.5, 0, 0))
    pier_straight(pier2, length=4.0)
    pe = E('PierEnd', scene_root, (19.6, 0, 0))
    pier_end(pe)
    for name, loc, rot in (('house_yellow', (-6, 5.5, 1.3), -0.2), ('house_blue', (-10, 2.5, 1.3), 0.1), ('house_white', (-9.5, -5.5, 1.3), 0.15),
                           ('shop', (-2.5, 5.0, 1.3), -0.05), ('task_board', (3.2, 2.6, 1.3), -0.6)):
        g = E(name, scene_root, loc)
        g.rotation_euler = (0, 0, rot + math.pi / 2 - math.pi / 2)
        PIECES[name](g)
    ws = E('Workshop', scene_root, (3.2, -5.6, 1.3))
    workshop_exterior(ws)
    for k, loc in enumerate(((7.5, 1.6, 1.3), (7.5, -1.6, 1.3))):
        lantern_post(f'ShoreLamp{k}', loc, scene_root)
    for k, loc in enumerate(((5.5, 1.5, 1.3), (6.1, 2.2, 1.3))):
        barrel(f'PBarrel{k}', loc, scene_root, color=['#9c6b3e', '#2f7fa8'][k])
    crate('PCrate', (14.0, 0.7, 1.0), scene_root, s=0.6)
    crate('PCrate2', (14.0, 0.7, 1.6), scene_root, s=0.45, color='#e9883f', rot=0.4)
    rb = E('Boat', scene_root, (16.5, 3.3, 0))
    rb.rotation_euler = (0, 0, math.pi)
    boat_rowboat.build(rb)
    C.studio(water_color='#3fb7c4', bg='#bfe3f0')
    sc = bpy.context.scene
    sc.render.resolution_x, sc.render.resolution_y = 1600, 900
    C.render_view(os.path.join(rd, 'port_preview.png'), (27, 22, 19), (1.0, -1.0, 1.0), lens=30)
    C.render_view(os.path.join(rd, 'workshop_exterior.png'), (17.0, -15.5, 6.5), (4.5, -5.2, 1.8), lens=36)
    # interior
    C.reset_scene()
    C._MATS.clear()
    inner = E('Interior')
    workshop_interior(inner, boat_builder=boat_rowboat.build)
    C.studio(water=False, bg='#2a3350')
    bpy.data.objects['Sun'].data.energy = 1.2
    for x in (-3, 3):
        L = bpy.data.objects.new(f'Lamp{x}', bpy.data.lights.new(f'Lamp{x}', 'POINT'))
        L.data.energy = 220
        L.data.color = C.hex_rgba('#ffd9a0')[:3]
        L.location = (x, 0.8, 2.3)
        C.link(L)
    fill = bpy.data.objects.new('Fill', bpy.data.lights.new('Fill', 'AREA'))
    fill.data.energy = 900
    fill.data.size = 6
    fill.location = (0, 8, 5)
    fill.rotation_euler = (math.radians(-55), 0, 0)
    C.link(fill)
    sc = bpy.context.scene
    sc.render.resolution_x, sc.render.resolution_y = 1600, 900
    C.render_view(os.path.join(rd, 'workshop_interior.png'), (0.5, 8.6, 3.9), (0, -0.6, 1.0), lens=24)


if __name__ == '__main__':
    export_all()
    if '--render' in sys.argv:
        render_previews()
