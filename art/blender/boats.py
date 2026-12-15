"""Boats 2-5: sailboat, motorboat, paddle steamer, big ship. Bow +X, waterline z=0.

Run:  blender -b -P art/blender/boats.py -- [sail|motor|steamer|ship|all] [--render]
"""
import math
import os
import sys
import bmesh
import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(__file__))
import common as C  # noqa: E402
from hull import Hull, railing, window, porthole  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
M = C.material

# shared palette (matches the game's art direction)
NAVY = '#23304d'
CREAM = '#fbf6ec'
WOOD = '#d6a46a'
WOOD_D = '#8a5a35'
TEAL = '#2f8a8f'


def glass():
    return M('glass', '#3d6f96', rough=0.15)


def glow_glass():
    return M('window_glow', '#ffd27a', rough=0.3, emit='#ffbf5e', emit_strength=0.0)


def empty(name, parent=None, loc=(0, 0, 0)):
    o = bpy.data.objects.new(name, None)
    C.link(o, parent)
    o.location = loc
    return o


def flag(name, loc, color, root, size=(0.5, 0.32)):
    bm = bmesh.new()
    w, h = size
    cols, rows = 6, 3
    vs = [[bm.verts.new((-w * i / cols, 0.03 * math.sin(i / cols * math.pi * 1.5), h * j / rows)) for j in range(rows + 1)] for i in range(cols + 1)]
    for i in range(cols):
        for j in range(rows):
            bm.faces.new((vs[i][j], vs[i + 1][j], vs[i + 1][j + 1], vs[i][j + 1]))
    o = C.mesh_from_bmesh(name, bm, M('flag_' + color, color, rough=0.8), smooth=True)
    C.add_modifier(o, 'SOLIDIFY', thickness=0.015)
    o.location = loc
    o.parent = root
    return o


def sail(name, tack, head, clew, billow, mats, root, stripes=((0.32, 0.4),), n=10):
    """Triangular sail between tack (bottom of mast), head (top) and clew (boom end)."""
    bm = bmesh.new()
    rows = []
    for j in range(n + 1):
        v = j / n
        a = tack.lerp(head, v)
        b = clew.lerp(head, v)
        row = []
        for i in range(n + 1 - j if False else n + 1):
            u = i / n
            p = a.lerp(b, u)
            p = p + Vector((0, billow * math.sin(math.pi * u) * (1 - v) ** 0.7, 0))
            row.append(bm.verts.new(p))
        rows.append(row)
    for j in range(n):
        for i in range(n):
            f = bm.faces.new((rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i]))
            v = (j + 0.5) / n
            f.material_index = 1 if any(a <= v < b for a, b in stripes) else 0
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.002)
    o = C.mesh_from_bmesh(name, bm, mats[0], smooth=True)
    o.data.materials.append(mats[1])
    C.add_modifier(o, 'SOLIDIFY', thickness=0.02)
    o.parent = root
    return o


def lantern(name, loc, root, s=1.0):
    C.box(name + 'Cage', (0.14 * s, 0.14 * s, 0.18 * s), loc, M('navy', NAVY), bevel=0.01).parent = root
    C.box(name + 'Glass', (0.1 * s, 0.15 * s, 0.13 * s), loc, M('lantern_glass', '#ffd27a', rough=0.3, emit='#ffbf5e', emit_strength=4.0)).parent = root
    C.cylinder(name + 'Cap', 0.11 * s, 0.0, 0.08 * s, (loc[0], loc[1], loc[2] + 0.13 * s), M('navy', NAVY), segs=4, smooth=False).parent = root


def lifebuoy(name, loc, root, r=0.16, rot=(math.pi / 2, 0, 0)):
    C.torus(name, r, r * 0.32, loc, M('buoy_white', CREAM), rot=rot, major=24, minor=8, alt=M('buoy_red', '#d8403a')).parent = root


# ---------------------------------------------------------------- sailboat
def build_sail(root):
    h = Hull(length=4.3, beam=0.85, depth=0.62, draft=0.22, peak=0.45, stern_beam=0.8, bow_rise=0.28, keel_rise=0.6)
    hull = h.build('SailHull', M('sail_hull', CREAM, rough=0.5), M('sail_bottom', '#2f6fa8', rough=0.6),
                   M('sail_stripe', '#e0553c', rough=0.5), M('deck_wood', WOOD, rough=0.85), M('transom_blue', '#2f6fa8'))
    hull.parent = root
    h.gunwale('SailRail', M('wood_dark', WOOD_D, rough=0.8), 0.035, root, lift=0.02)
    for side in (-1, 1):
        pts = [h.point(i / 40, side * 0.8) + Vector((0, side * 0.01, 0)) for i in range(3, 38)]
        C.tube_along(f'SailBlueLine_{side}', pts, 0.02, M('sail_bottom', '#2f6fa8')).parent = root
    dz = h.deck_z(0.5)
    # cockpit: recessed well with benches, cabin top at front
    C.box('Cockpit', (1.5, 1.1, 0.1), (-1.0, 0, dz + 0.02), M('cockpit', '#b9844f', rough=0.9), bevel=0.02).parent = root
    C.box('Coaming', (1.6, 1.2, 0.12), (-1.0, 0, dz + 0.07), M('wood_dark', WOOD_D), bevel=0.02).parent = root
    C.box('CockpitInner', (1.45, 1.05, 0.14), (-1.0, 0, dz + 0.08), M('cockpit', '#b9844f'), bevel=0.01).parent = root
    for y in (-0.42, 0.42):
        C.box(f'Bench{y}', (1.3, 0.22, 0.08), (-1.0, y, dz + 0.2), M('deck_wood', WOOD), bevel=0.015).parent = root
    C.box('Cabin', (1.1, 1.05, 0.38), (0.35, 0, dz + 0.2), M('sail_hull', CREAM), bevel=0.06).parent = root
    C.box('CabinRoof', (1.2, 1.12, 0.06), (0.35, 0, dz + 0.41), M('deck_wood', WOOD), bevel=0.02).parent = root
    for y in (-0.53, 0.53):
        porthole(f'CabinPort{y}a', (0.15, y, dz + 0.22), 0.07, glow_glass(), M('brass', '#d9a441', rough=0.4, metal=0.6), root)
        porthole(f'CabinPort{y}b', (0.55, y, dz + 0.22), 0.07, glow_glass(), M('brass', '#d9a441', rough=0.4, metal=0.6), root)
    # rig
    mast_x, mast_h = 0.55, 4.0
    base = Vector((mast_x, 0, dz + 0.44))
    C.cylinder('Mast', 0.045, 0.035, mast_h, (mast_x, 0, base.z + mast_h / 2), M('wood_dark', WOOD_D), segs=8).parent = root
    boom_len = 1.9
    C.cylinder('Boom', 0.035, 0.035, boom_len, (mast_x - boom_len / 2, 0.0, base.z + 0.35), M('wood_dark', WOOD_D), segs=8, rot=(0, math.pi / 2, 0)).parent = root
    sail_mats = (M('sailcloth', '#fff4df', rough=0.9), M('sail_band', '#f08a3c', rough=0.9))
    sail('Mainsail', base + Vector((-0.05, 0, 0.4)), base + Vector((-0.05, 0, mast_h - 0.15)), Vector((mast_x - boom_len + 0.08, 0, base.z + 0.4)), 0.22, sail_mats, root,
         stripes=((0.28, 0.36), (0.44, 0.5)))
    bow = h.point(0.985, 0)
    sail('Jib', Vector((bow.x - 0.15, 0, h.deck_z(0.96) + 0.1)), base + Vector((0.04, 0, mast_h * 0.78)), Vector((mast_x + 0.25, 0, dz + 0.55)), 0.15,
         (M('sailcloth', '#fff4df'), M('sail_band', '#f08a3c')), root, stripes=())
    C.tube_along('Forestay', [Vector((bow.x - 0.12, 0, h.deck_z(0.96) + 0.08)), base + Vector((0.03, 0, mast_h * 0.8))], 0.008, M('navy', NAVY)).parent = root
    C.tube_along('Backstay', [Vector((h.x(0) + 0.08, 0, h.deck_z(0.0) + 0.05)), base + Vector((0, 0, mast_h - 0.05))], 0.008, M('navy', NAVY)).parent = root
    flag('Pennant', (mast_x, 0, base.z + mast_h + 0.02), '#ffc23d', root, size=(0.45, 0.22))
    # rudder and tiller
    sx = h.x(0)
    C.box('Rudder', (0.32, 0.05, 0.7), (sx - 0.12, 0, -0.05), M('wood_dark', WOOD_D), bevel=0.02).parent = root
    C.cylinder('Tiller', 0.025, 0.025, 0.85, (sx + 0.3, 0, h.deck_z(0.0) + 0.18), M('deck_wood', WOOD), segs=8, rot=(0, math.radians(80), 0)).parent = root
    lifebuoy('SailBuoy', (-1.55, 0.62, dz + 0.3), root, r=0.14)
    lantern('SailLantern', (mast_x + 0.12, 0, base.z + 1.2), root, s=0.8)
    C.box('SailParcel', (0.3, 0.28, 0.22), (1.25, 0.12, h.deck_z(0.75) + 0.12), M('parcel', '#e9883f', rough=0.8), bevel=0.02).parent = root
    C.box('SailParcelBand', (0.31, 0.05, 0.23), (1.25, 0.12, h.deck_z(0.75) + 0.12), M('rope', '#f2e2b8')).parent = root
    return root


# ---------------------------------------------------------------- motorboat
def build_motor(root):
    h = Hull(length=5.0, beam=1.0, depth=0.66, draft=0.22, peak=0.4, stern_beam=0.92, bow_rise=0.3, keel_rise=0.75,
             round_bottom=0.95, boxy=0.85, bow_pow=2.0)
    hull = h.build('MotorHull', M('motor_hull', '#e0553c', rough=0.45), M('motor_bottom', NAVY, rough=0.6),
                   M('motor_stripe', CREAM, rough=0.45), M('motor_deck', '#f3ead8', rough=0.7), M('motor_transom', CREAM))
    hull.parent = root
    h.gunwale('MotorRub', M('navy', NAVY), 0.04, root, lift=-0.04)
    for side in (-1, 1):
        pts = [h.point(i / 40, side * 0.7) + Vector((0, side * 0.012, 0)) for i in range(2, 37)]
        C.tube_along(f'MotorWhiteLine_{side}', pts, 0.022, M('motor_stripe', CREAM)).parent = root
    dz = h.deck_z(0.5)
    # open cockpit aft, console + windscreen mid, foredeck sunpad
    C.box('MotorCockpit', (2.2, 1.6, 0.08), (-1.15, 0, dz + 0.01), M('teak', '#c48c55', rough=0.85), bevel=0.02).parent = root
    for k in range(9):
        C.box(f'TeakLine{k}', (2.15, 0.012, 0.01), (-1.15, -0.72 + k * 0.18, dz + 0.055), M('wood_dark', WOOD_D)).parent = root
    for y in (-0.62, 0.62):
        C.box(f'SideSeat{y}', (1.3, 0.3, 0.32), (-1.35, y, dz + 0.2), M('seat', '#f6efe3', rough=0.7), bevel=0.06).parent = root
    C.box('RearSeat', (0.34, 1.5, 0.32), (-2.15, 0, dz + 0.2), M('seat', '#f6efe3'), bevel=0.06).parent = root
    C.box('RearSeatBack', (0.12, 1.5, 0.3), (-2.3, 0, dz + 0.46), M('seat_accent', '#2f7fa8', rough=0.7), bevel=0.05).parent = root
    C.box('Console', (0.55, 0.62, 0.7), (0.0, 0.22, dz + 0.37), M('motor_deck', '#f3ead8'), bevel=0.06).parent = root
    C.box('ConsoleTop', (0.4, 0.58, 0.06), (0.12, 0.22, dz + 0.74), M('navy', NAVY), bevel=0.02, rot=(0, math.radians(-25), 0)).parent = root
    wheel = C.torus('SteeringWheel', 0.17, 0.025, (-0.32, 0.22, dz + 0.8), M('navy', NAVY), rot=(0, math.radians(65), 0), major=16, minor=6)
    wheel.parent = root
    C.cylinder('WheelHub', 0.04, 0.04, 0.12, (-0.27, 0.22, dz + 0.78), M('chrome', '#c9d3dc', rough=0.25, metal=0.8), rot=(0, math.radians(65), 0)).parent = root
    C.box('DriverSeat', (0.45, 0.48, 0.3), (-0.75, 0.22, dz + 0.22), M('seat_accent', '#2f7fa8'), bevel=0.07).parent = root
    # windscreen: angled glass with chrome frame wrapping the console
    tilt = math.radians(-28)
    wc = Vector((0.33, 0.22, dz + 0.9))
    C.box('Windscreen', (0.03, 0.72, 0.3), wc, M('windscreen', '#9fd3ea', rough=0.05), rot=(0, tilt, 0)).parent = root
    top = wc + Vector((math.sin(tilt) * 0.16, 0, math.cos(tilt) * 0.16))
    C.box('WindscreenFrame', (0.05, 0.76, 0.04), top, M('chrome', '#c9d3dc', rough=0.25, metal=0.8), rot=(0, tilt, 0)).parent = root
    C.box('Sunpad', (1.0, 0.95, 0.14), (1.05, 0, h.deck_z(0.7) + 0.06), M('seat', '#f6efe3'), bevel=0.06).parent = root
    # outboard motor on the transom
    tx = h.x(0)
    om = empty('Outboard', root, (tx - 0.22, 0, 0.0))
    C.box('OutboardCowl', (0.5, 0.42, 0.55), (0, 0, dz + 0.32), M('motor_cowl', '#2b2f3a', rough=0.4), bevel=0.12).parent = om
    C.box('OutboardStripe', (0.51, 0.43, 0.08), (0, 0, dz + 0.3), M('motor_orange', '#f08a3c', rough=0.5), bevel=0.04).parent = om
    C.box('OutboardLeg', (0.16, 0.12, 0.9), (-0.05, 0, dz - 0.25), M('motor_cowl', '#2b2f3a'), bevel=0.04).parent = om
    prop = empty('Propeller', om, (-0.05, 0, dz - 0.68))
    for k in range(3):
        C.box(f'Blade{k}', (0.04, 0.2, 0.08), (0, 0, 0), M('chrome', '#c9d3dc', rough=0.25, metal=0.8), bevel=0.02, rot=(k * 2 * math.pi / 3, 0.4, 0)).parent = prop
    # extras: fuel can, nav lights, flag, fenders
    C.box('FuelCan', (0.26, 0.16, 0.32), (-1.9, 0.55, dz + 0.42), M('fuel_yellow', '#ffc23d', rough=0.5), bevel=0.03).parent = root
    C.cylinder('FuelCap', 0.035, 0.035, 0.06, (-1.85, 0.55, dz + 0.61), M('motor_cowl', '#2b2f3a')).parent = root
    for side, col in ((-1, '#e2483a'), (1, '#5cc46a')):
        p = h.point(0.62, side)
        C.box(f'NavLight{side}', (0.12, 0.06, 0.08), (p.x, p.y + side * 0.02, p.z + 0.04), M(f'nav_{col}', col, emit=col, emit_strength=2.0)).parent = root
    C.cylinder('FlagPole', 0.018, 0.018, 0.9, (tx + 0.12, -0.55, dz + 0.45), M('chrome', '#c9d3dc', rough=0.25, metal=0.8), segs=6).parent = root
    flag('MotorFlag', (tx + 0.12, -0.55, dz + 0.68), '#00afca', root, size=(0.42, 0.26))
    lifebuoy('MotorBuoy', (-0.75, -0.66, dz + 0.42), root, r=0.15, rot=(0, 0, 0))
    return root


# ---------------------------------------------------------------- paddle steamer
def paddle_wheel(name, loc, root, r=0.95, width=0.55, side=1):
    w = empty(name, root, loc)
    red = M('wheel_red', '#c8433a', rough=0.6)
    wood = M('paddle_wood', '#8a5a35', rough=0.85)
    for y in (-width / 2, width / 2):
        C.torus(f'{name}Rim{y}', r, 0.035, (0, y, 0), red, rot=(math.pi / 2, 0, 0), major=24, minor=6).parent = w
        C.torus(f'{name}Inner{y}', r * 0.45, 0.03, (0, y, 0), red, rot=(math.pi / 2, 0, 0), major=16, minor=6).parent = w
    C.cylinder(f'{name}Hub', 0.12, 0.12, width + 0.15, (0, 0, 0), M('navy', NAVY), segs=12, rot=(math.pi / 2, 0, 0)).parent = w
    for k in range(10):
        a = k * 2 * math.pi / 10
        C.box(f'{name}Paddle{k}', (0.3, width, 0.05), (math.cos(a) * r * 0.82, 0, math.sin(a) * r * 0.82), wood, bevel=0.01, rot=(0, -a + math.pi / 2, 0)).parent = w
        for y in (-width / 2, width / 2):
            C.box(f'{name}Spoke{k}{y}', (r, 0.03, 0.03), (math.cos(a) * r / 2, y, math.sin(a) * r / 2), red, rot=(0, -a, 0)).parent = w
    return w


def wheel_box(name, loc, r, width, root):
    """Half-drum housing over a paddle wheel, with painted sun rays."""
    bm = bmesh.new()
    n = 16
    front, back = [], []
    for k in range(n + 1):
        a = math.pi * k / n
        front.append(bm.verts.new((math.cos(a) * r, -width / 2, math.sin(a) * r)))
        back.append(bm.verts.new((math.cos(a) * r, width / 2, math.sin(a) * r)))
    for k in range(n):
        bm.faces.new((front[k], front[k + 1], back[k + 1], back[k]))
    bm.faces.new(list(reversed(front)))
    bm.faces.new(back)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = C.mesh_from_bmesh(name, bm, M('steam_white', CREAM, rough=0.55), smooth=False)
    o.location = loc
    o.parent = root
    for k in range(5):
        a = math.pi * (k + 0.5) / 5
        for s in (-1, 1):
            C.box(f'{name}Ray{k}{s}', (r * 0.55, 0.02, 0.09), (loc[0] + math.cos(a) * r * 0.55, loc[1] + s * (width / 2 + 0.01), loc[2] + math.sin(a) * r * 0.55),
                  M('wheel_red', '#c8433a'), rot=(0, -a, 0)).parent = root
    return o


def build_steamer(root):
    h = Hull(length=8.6, beam=1.55, depth=0.95, draft=0.35, peak=0.45, stern_beam=0.88, bow_rise=0.22, keel_rise=0.5,
             round_bottom=0.45, boxy=0.7, bow_pow=2.6, camber=0.02)
    hull = h.build('SteamHull', M('steam_hull', '#2a5d8f', rough=0.5), M('steam_bottom', '#c8433a', rough=0.6),
                   M('steam_stripe', CREAM, rough=0.5), M('deck_wood', WOOD, rough=0.85), M('steam_hull', '#2a5d8f'), stripe_h=0.12)
    hull.parent = root
    h.gunwale('SteamRub', M('steam_white', CREAM), 0.05, root, lift=0.0)
    dz = h.deck_z(0.5)
    white, red, navy = M('steam_white', CREAM), M('wheel_red', '#c8433a'), M('navy', NAVY)
    # main deckhouse (passenger saloon)
    C.box('Saloon', (4.2, 2.1, 1.1), (-0.6, 0, dz + 0.55), white, bevel=0.06).parent = root
    C.box('SaloonRoof', (4.6, 2.5, 0.1), (-0.6, 0, dz + 1.15), M('steam_roof', '#3f7fa3', rough=0.6), bevel=0.03).parent = root
    for k in range(6):
        x = -2.4 + k * 0.72
        for y in (-1.06, 1.06):
            window(f'SaloonWin{k}{y}', (x, y, dz + 0.65), (0.42, 0.45), glow_glass(), white, root)
    C.box('SaloonDoor', (0.05, 0.55, 0.85), (1.52, 0, dz + 0.45), M('door', '#8a5a35'), bevel=0.02).parent = root
    # upper deck with railing, wheelhouse, funnel
    top = dz + 1.2
    rail_pts = [Vector((-2.85, -1.2, top)), Vector((1.6, -1.2, top)), Vector((1.6, 1.2, top)), Vector((-2.85, 1.2, top)), Vector((-2.85, -1.2, top))]
    railing('UpperRail', rail_pts, 0.38, white, root, spacing=0.5, r=0.022)
    C.box('Wheelhouse', (1.1, 1.2, 0.85), (0.8, 0, top + 0.45), white, bevel=0.05).parent = root
    C.box('WheelhouseRoof', (1.3, 1.4, 0.08), (0.8, 0, top + 0.92), red, bevel=0.03).parent = root
    window('WheelFront', (1.36, 0, top + 0.55), (0.9, 0.38), glow_glass(), white, root, normal_axis='x')
    for y in (-0.61, 0.61):
        window(f'WheelSide{y}', (0.8, y, top + 0.55), (0.65, 0.35), glow_glass(), white, root)
    C.cylinder('Funnel', 0.36, 0.42, 2.2, (-0.6, 0, top + 1.1), red, segs=16).parent = root
    C.cylinder('FunnelTop', 0.39, 0.37, 0.35, (-0.6, 0, top + 2.3), navy, segs=16).parent = root
    C.torus('FunnelBand', 0.385, 0.05, (-0.6, 0, top + 1.6), white, major=20, minor=6).parent = root
    smoke = empty('Smoke', root, (-0.6, 0, top + 2.6))
    for k, (dx, dzs, s) in enumerate(((-0.1, 0.25, 0.32), (-0.5, 0.65, 0.42), (-1.05, 1.0, 0.5), (-1.7, 1.25, 0.42))):
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=1, radius=s)
        o = C.mesh_from_bmesh(f'Puff{k}', bm, M('smoke', '#eef0f2', rough=1.0))
        o.location = (dx, 0.05 * k, dzs)
        o.parent = smoke
    C.cylinder('Whistle', 0.05, 0.07, 0.3, (-0.15, 0, top + 1.0), M('brass', '#d9a441', rough=0.4, metal=0.6)).parent = root
    # paddle wheels + housings amidships
    wx = -0.4
    for side in (-1, 1):
        y = side * (h.params(0.47)[0] + 0.32)
        paddle_wheel(f'PaddleWheel_{side}', (wx, y, 0.45), root, r=0.95, width=0.55, side=side)
        wheel_box(f'WheelBox_{side}', (wx, y, 0.45), 1.12, 0.7, root)
        C.box(f'Sponson_{side}', (2.6, 0.45, 0.1), (wx, side * (h.params(0.47)[0] + 0.2), dz - 0.02), M('deck_wood', WOOD), bevel=0.02).parent = root
    # bow and stern deck details
    bx = h.x(0.85)
    C.cylinder('Capstan', 0.16, 0.2, 0.3, (bx, 0, h.deck_z(0.85) + 0.15), navy, segs=10).parent = root
    C.torus('Rope', 0.22, 0.04, (bx - 0.6, 0.45, h.deck_z(0.78) + 0.04), M('rope', '#f2e2b8'), major=14, minor=6).parent = root
    railing('BowRail', [h.point(t, -1) + Vector((0, 0.06, 0)) for t in (0.7, 0.8, 0.9, 0.97)] + [h.point(t, 1) + Vector((0, -0.06, 0)) for t in (0.97, 0.9, 0.8, 0.7)], 0.35, white, root, spacing=0.45, r=0.02)
    railing('SternRail', [h.point(t, 1) + Vector((0, -0.06, 0)) for t in (0.22, 0.1, 0.0)] + [h.point(t, -1) + Vector((0, 0.06, 0)) for t in (0.0, 0.1, 0.22)], 0.35, white, root, spacing=0.45, r=0.02)
    C.cylinder('SternFlagPole', 0.025, 0.025, 1.3, (h.x(0) + 0.2, 0, h.deck_z(0) + 0.65), WOOD and M('wood_dark', WOOD_D), segs=6).parent = root
    flag('SteamFlag', (h.x(0) + 0.2, 0, h.deck_z(0) + 1.0), '#00afca', root, size=(0.6, 0.38))
    for k, x in enumerate((-2.2, 1.0)):
        for side in (-1, 1):
            lifebuoy(f'SteamBuoy{k}{side}', (x, side * 1.07, dz + 0.3), root, r=0.17)
    lantern('MastLight', (1.0, 0, top + 1.05), root, s=0.9)
    for k in range(4):
        C.box(f'Crate{k}', (0.38, 0.38, 0.34), (h.x(0.12) + 0.45 * (k % 2), -0.3 + 0.5 * (k // 2), h.deck_z(0.12) + 0.17 + 0.0),
              M(['parcel', 'crate_blue', 'parcel', 'crate_green'][k], ['#e9883f', '#4aa3d8', '#e9883f', '#6cbf5a'][k], rough=0.8), bevel=0.02).parent = root
    return root


# ---------------------------------------------------------------- big ship
def build_ship(root):
    h = Hull(length=13.5, beam=2.3, depth=1.55, draft=0.6, peak=0.5, stern_beam=0.86, bow_rise=0.25, keel_rise=0.55,
             round_bottom=0.4, boxy=0.6, bow_pow=2.4, camber=0.02)
    hull = h.build('ShipHull', M('ship_hull', '#24457a', rough=0.5), M('ship_bottom', '#c8433a', rough=0.6),
                   M('ship_stripe', CREAM, rough=0.5), M('ship_deck', '#9aa59f', rough=0.8), M('ship_hull', '#24457a'), stripe_h=0.2)
    hull.parent = root
    white, red, navy = M('steam_white', CREAM), M('wheel_red', '#c8433a'), M('navy', NAVY)
    h.gunwale('ShipBulwark', white, 0.07, root, lift=0.02)
    for side in (-1, 1):
        pts = [h.point(i / 50, side * 0.72) + Vector((0, side * 0.015, 0)) for i in range(3, 46)]
        C.tube_along(f'ShipYellowLine_{side}', pts, 0.045, M('ship_yellow', '#ffc23d', rough=0.5)).parent = root
        for k in range(9):
            t = 0.2 + k * 0.07
            p = h.point(t, side * 0.86)
            porthole(f'HullPort{k}{side}', (p.x, p.y + side * 0.03, p.z), 0.1, glow_glass(), white, root)
    dz = h.deck_z(0.5)
    # superstructure aft: two decks + bridge
    sx = -3.2
    C.box('Deck1', (4.2, 3.6, 1.1), (sx, 0, dz + 0.55), white, bevel=0.08).parent = root
    C.box('Deck2', (3.4, 3.2, 1.0), (sx + 0.3, 0, dz + 1.6), white, bevel=0.08).parent = root
    C.box('Bridge', (1.6, 3.9, 0.95), (sx + 1.0, 0, dz + 2.55), white, bevel=0.08).parent = root
    C.box('BridgeRoof', (1.8, 4.1, 0.1), (sx + 1.0, 0, dz + 3.08), navy, bevel=0.03).parent = root
    window('BridgeFront', (sx + 1.82, 0, dz + 2.65), (3.3, 0.45), glow_glass(), navy, root, normal_axis='x')
    for k in range(5):
        for y in (-1.81, 1.81):
            window(f'D1Win{k}{y}', (sx - 1.6 + k * 0.8, y, dz + 0.62), (0.5, 0.42), glow_glass(), navy, root)
        for y in (-1.61, 1.61):
            window(f'D2Win{k}{y}', (sx - 1.0 + k * 0.65, y, dz + 1.68), (0.4, 0.38), glow_glass(), navy, root)
    for y in (-1.96, 1.96):
        window(f'BridgeSide{y}', (sx + 1.0, y, dz + 2.65), (1.0, 0.4), glow_glass(), navy, root)
    railing('D2Rail', [Vector((sx - 1.95, -1.8, dz + 1.1)), Vector((sx + 2.1, -1.8, dz + 1.1)), Vector((sx + 2.1, 1.8, dz + 1.1)), Vector((sx - 1.95, 1.8, dz + 1.1))], 0.4, white, root, spacing=0.55)
    # funnel and mast with radar
    C.box('ShipFunnel', (1.2, 0.9, 1.7), (sx - 0.9, 0, dz + 2.9), M('ship_yellow', '#ffc23d'), bevel=0.25).parent = root
    C.box('ShipFunnelTop', (1.24, 0.94, 0.3), (sx - 0.9, 0, dz + 3.75), navy, bevel=0.1).parent = root
    C.box('ShipFunnelBand', (1.23, 0.93, 0.18), (sx - 0.9, 0, dz + 3.2), red, bevel=0.1).parent = root
    C.cylinder('RadarMast', 0.06, 0.05, 1.6, (sx + 1.0, 0, dz + 3.9), navy, segs=8).parent = root
    radar = empty('Radar', root, (sx + 1.0, 0, dz + 4.6))
    C.box('RadarBar', (0.12, 1.2, 0.1), (0, 0, 0), white, bevel=0.03).parent = radar
    lantern('ShipMastLight', (sx + 1.0, 0, dz + 4.85), root, s=1.0)
    flag('ShipFlag', (sx + 1.0, 0.0, dz + 4.0), '#00afca', root, size=(0.7, 0.45))
    # lifeboats on davits (little covered boats in safety orange)
    for side in (-1, 1):
        lb = Hull(length=2.0, beam=0.42, depth=0.45, draft=0.0, peak=0.5, stern_beam=0.5, bow_rise=0.1, keel_rise=0.4, round_bottom=0.6, bow_pow=2.0, camber=0.12)
        o = lb.build(f'Lifeboat_{side}', M('lifeboat', '#f08a3c', rough=0.5), M('lifeboat', '#f08a3c'), M('lifeboat_white', CREAM), M('lifeboat_white', CREAM), stations=16, sect=11, deck_cols=7, stripe_h=0.12)
        o.location = (sx + 0.3, side * 2.05, dz + 1.25)
        o.parent = root
        for x in (-0.7, 0.7):
            C.cylinder(f'Davit{x}{side}', 0.04, 0.04, 0.9, (sx + 0.3 + x, side * 1.75, dz + 1.35), navy, segs=6).parent = root
    # cargo hold forward: colourful containers + crane
    cols = ['#d8403a', '#2f7fa8', '#ffc23d', '#5cb85c', '#f08a3c', '#7a5bbf']
    k = 0
    for i, x in enumerate((0.7, 2.0, 3.3)):
        for j, y in enumerate((-0.62, 0.62)):
            for lvl in range(2 if (i + j) % 2 == 0 else 1):
                c = cols[k % len(cols)]
                k += 1
                cz = dz + 0.32 + lvl * 0.62
                C.box(f'Container{k}', (1.2, 1.15, 0.6), (x, y, cz), M('cont_' + c, c, rough=0.6), bevel=0.02).parent = root
                for r in range(5):
                    C.box(f'Container{k}Rib{r}', (0.04, 1.17, 0.5), (x - 0.48 + r * 0.24, y, cz), M('cont_' + c, c), bevel=0.0).parent = root
    crane = empty('Crane', root, (-0.4, 0, dz))
    C.cylinder('CraneBase', 0.3, 0.35, 1.6, (0, 0, 0.8), M('ship_yellow', '#ffc23d'), segs=12).parent = crane
    C.box('CraneArm', (3.2, 0.22, 0.22), (1.4, 0, 1.75), M('ship_yellow', '#ffc23d'), bevel=0.04, rot=(0, math.radians(-18), 0)).parent = crane
    C.tube_along('CraneCable', [Vector((2.9, 0, 2.25)), Vector((2.9, 0, 1.2))], 0.015, navy).parent = crane
    C.box('CraneHook', (0.12, 0.12, 0.16), (2.9, 0, 1.15), navy, bevel=0.03).parent = crane
    # bow: anchor, bollards, bow railing
    bow = h.point(0.93, 1)
    a = empty('Anchor', root, (bow.x, bow.y + 0.04, bow.z - 0.45))
    C.box('AnchorShank', (0.06, 0.06, 0.5), (0, 0, 0), navy).parent = a
    C.torus('AnchorRing', 0.06, 0.015, (0, 0, 0.28), navy, rot=(math.pi / 2, 0, 0), major=10, minor=5).parent = a
    C.torus('AnchorArms', 0.2, 0.035, (0, 0, -0.05), navy, rot=(math.pi / 2, 0, 0), major=16, minor=6).parent = a
    a.rotation_euler = (math.radians(-90), 0, 0)
    for x in (h.x(0.88), h.x(0.1)):
        for y in (-0.7, 0.7):
            C.cylinder(f'Bollard{x}{y}', 0.1, 0.1, 0.25, (x, y, h.deck_z(0.5) + 0.12), navy, segs=10).parent = root
    railing('ShipBowRail', [h.point(t, -1) + Vector((0, 0.1, 0.05)) for t in (0.8, 0.88, 0.95, 0.99)] + [h.point(t, 1) + Vector((0, -0.1, 0.05)) for t in (0.99, 0.95, 0.88, 0.8)], 0.45, white, root, spacing=0.5)
    railing('ShipSternRail', [h.point(t, 1) + Vector((0, -0.1, 0.05)) for t in (0.15, 0.05, 0.0)] + [h.point(t, -1) + Vector((0, 0.1, 0.05)) for t in (0.0, 0.05, 0.15)], 0.45, white, root, spacing=0.5)
    for k, x in enumerate((-5.6, -1.2, 1.4)):
        for side in (-1, 1):
            lifebuoy(f'ShipBuoy{k}{side}', (x, side * (h.params(h.peak)[0] + 0.02 if abs(x) < 5 else h.params(0.08)[0] + 0.02), dz + 0.35), root, r=0.18)
    return root


BUILDERS = {'sail': ('Sailboat', build_sail, 'boat_sailboat'), 'motor': ('Motorboat', build_motor, 'boat_motorboat'),
            'steamer': ('Steamer', build_steamer, 'boat_steamer'), 'ship': ('Ship', build_ship, 'boat_ship')}

VIEWS = {  # camera position / target per boat for preview renders
    'sail': ((7.6, -7.8, 4.2), (-0.1, 0, 1.9), 40), 'motor': ((6.0, -6.4, 3.2), (-0.2, 0, 0.4), 42),
    'steamer': ((10.5, -10.5, 6.0), (-0.3, 0, 1.1), 40), 'ship': ((15.5, -16, 8.5), (-0.5, 0, 1.6), 40),
}


def build_one(key, offset=(0, 0, 0)):
    name, fn, _ = BUILDERS[key]
    root = bpy.data.objects.new(name, None)
    C.link(root)
    root.location = offset
    fn(root)
    return root


def main():
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    render = '--render' in args
    keys = [a for a in args if a in BUILDERS] or (list(BUILDERS) if 'all' in args or not args or args == ['--render'] else [])
    for key in keys:
        C.reset_scene()
        C._MATS.clear()
        root = build_one(key)
        out = os.path.join(ROOT, 'models', BUILDERS[key][2] + '.glb')
        C.export_glb(out, root)
        print('exported', out)
        if render:
            C.studio()
            cam, tgt, lens = VIEWS[key]
            C.render_view(os.path.join(ROOT, 'renders', BUILDERS[key][2].replace('boat_', '') + '_34.png'), cam, tgt, lens)


if __name__ == '__main__':
    main()
