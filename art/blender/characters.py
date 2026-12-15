"""Characters of «Капитан Дәулет»: chibi clay-style figures with a skeleton and animations.

Run:  blender -b -P art/blender/characters.py -- [--only daulet,alem] [--render]
Writes art/models/characters/<id>.glb and preview renders into art/renders/characters/.

Conventions (Blender, Z up): the character stands on z=0 and faces -Y (glTF: +Z forward, Y up).
Skeleton bones (same names for everyone, Mixamo-style):
  Hips > Spine > Neck > Head,  Spine > LeftArm > LeftForeArm > LeftHand (and Right*),
  Hips > LeftUpLeg > LeftLeg > LeftFoot (and Right*), optional EarL/EarR (Head) and Tail1>Tail2>Tail3 (Hips).
Each mesh part follows one bone rigidly (clay toy look, no stretching).
Animations (glTF clips): Idle, Wave, Cheer, Walk, Talk, Sit; Daulet: Row; Alem: Point, Look.
Sit only moves legs and hips, so the game can play Sit together with Row/Point/Talk.
"""
import math
import os
import sys
import bmesh
import bpy
from mathutils import Euler, Matrix, Quaternion, Vector

sys.path.insert(0, os.path.dirname(__file__))
import common as C  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
OUT = os.path.join(ROOT, 'models', 'characters')
RENDERS = os.path.join(ROOT, 'renders', 'characters')
FPS = 30
SKIN, SKIN_D = '#f6cba8', '#eab08e'
BLUSH, DARK, WHITE, MOUTH, TONGUE = '#ff9a9a', '#1d1d26', '#ffffff', '#8c2f3a', '#ff7f86'


def M(color, rough=0.55, metal=0.0, name=None):
    return C.material(name or f'm_{color}_{rough}_{metal}', color, rough=rough, metal=metal)


# ------------------------------------------------------------------ geometry helpers
def lathe(name, prof, mat, segs=28, sy=1.0, arc=None, loc=(0, 0, 0), band=None):
    """Surface of revolution around Z from a (radius, z) profile, bottom to top.
    sy squashes depth (front-back). arc=(a0, a1) in degrees leaves the rest open (0° = front, -Y).
    band(z) -> material index lets stripes follow the profile."""
    bm = bmesh.new()
    full = arc is None
    a0, a1 = (0, 360) if full else arc
    n = segs if full else max(3, int(segs * (a1 - a0) / 360)) + 1
    rings = []
    for r, z in prof:
        ring = []
        for i in range(n):
            a = math.radians(a0 + (a1 - a0) * i / (segs if full else n - 1))
            ring.append(bm.verts.new((r * math.sin(a), -r * math.cos(a) * sy, z)))
        rings.append(ring)
    for k in range(len(rings) - 1):
        for i in range(n if full else n - 1):
            j = (i + 1) % n
            f = bm.faces.new((rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i]))
            if band:
                f.material_index = band((prof[k][1] + prof[k + 1][1]) / 2)
    if full:
        for ring, z, top in ((rings[0], prof[0][1], False), (rings[-1], prof[-1][1], True)):
            if ring[0].co.xy.length > 1e-5:
                c = bm.verts.new((0, 0, z))
                for i in range(n):
                    j = (i + 1) % n
                    f = bm.faces.new((ring[i], ring[j], c) if top else (ring[j], ring[i], c))
                    if band:
                        f.material_index = band(z)
    bm.verts.ensure_lookup_table()
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = C.mesh_from_bmesh(name, bm, mat[0] if isinstance(mat, list) else mat, smooth=True)
    if isinstance(mat, list):
        for m in mat[1:]:
            o.data.materials.append(m)
    o.location = loc
    return o


def dome_prof(r, h, z0=0.0, n=10, r_bottom=None):
    """Half-ellipse profile: from (r_bottom or r, z0) up to the pole."""
    return [((r_bottom if (r_bottom and i == 0) else r) * math.cos(math.pi / 2 * i / n), z0 + h * math.sin(math.pi / 2 * i / n)) for i in range(n + 1)]


def ball(name, size, loc, mat, rot=(0, 0, 0), segs=20, rings=14):
    if max(size) < 0.03:
        segs, rings = 10, 7
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=1.0)
    for v in bm.verts:
        v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    o = C.mesh_from_bmesh(name, bm, mat, smooth=True)
    o.location = loc
    o.rotation_euler = rot
    return o


def half_ball(name, size, loc, mat, rot=(0, 0, 0), keep_below=True):
    o = ball(name, size, (0, 0, 0), mat)
    bm = bmesh.new()
    bm.from_mesh(o.data)
    geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
    bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(0, 0, 0), plane_no=(0, 0, 1), clear_outer=keep_below, clear_inner=not keep_below)
    edges = [e for e in bm.edges if e.is_boundary]
    bmesh.ops.edgeloop_fill(bm, edges=edges)
    bm.to_mesh(o.data)
    bm.free()
    o.location = loc
    o.rotation_euler = rot
    return o


def limb(name, p0, p1, r0, r1, mat, segs=16):
    """Rounded capsule from p0 to p1 with end radii r0, r1."""
    p0, p1 = Vector(p0), Vector(p1)
    L = (p1 - p0).length
    prof = [(r0 * math.sin(math.pi / 2 * i / 5), -r0 * math.cos(math.pi / 2 * i / 5)) for i in range(6)]
    prof += [(r1 * math.cos(math.pi / 2 * i / 5), L + r1 * math.sin(math.pi / 2 * i / 5)) for i in range(6)]
    o = lathe(name, prof, mat, segs=segs)
    q = Vector((0, 0, 1)).rotation_difference((p1 - p0).normalized())
    o.rotation_mode = 'QUATERNION'
    o.rotation_quaternion = q
    o.location = p0
    return o


def tube(name, pts, r, mat):
    bpy.ops.object.select_all(action='DESELECT')  # convert() would also bake modifiers of any selected mesh
    return C.tube_along(name, pts, r, mat)


def ring(name, R, r, loc, mat, rot=(0, 0, 0)):
    return C.torus(name, R, r, loc, mat, rot=rot, major=20, minor=8)


def onface(o, n):
    """Turn a feature modelled facing -Y (width X, depth Y, height Z) to sit on a surface with normal n."""
    n = Vector(n).normalized()
    o.rotation_mode = 'XYZ'
    o.rotation_euler = (-math.atan2(n.z, math.hypot(n.x, n.y)), 0, math.atan2(n.x, -n.y))
    return o


def aim(o, normal):
    """Rotate an object so its local +Z points along normal."""
    o.rotation_mode = 'QUATERNION'
    o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(Vector(normal).normalized())
    return o


class Head:
    """Ellipsoid head; places face features on its surface by azimuth/elevation (0,0 = front centre)."""

    def __init__(self, c, rx, ry, rz):
        self.c, self.r = Vector(c), Vector((rx, ry, rz))

    def at(self, az, el, out=0.0):
        a, e = math.radians(az), math.radians(el)
        d = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
        k = 1 / math.sqrt(sum((d[i] / self.r[i]) ** 2 for i in range(3)))
        p = d * k
        n = Vector((p.x / self.r.x ** 2, p.y / self.r.y ** 2, p.z / self.r.z ** 2)).normalized()
        return self.c + p + n * out, n


# ------------------------------------------------------------------ character assembly
class Char:
    def __init__(self, cid):
        self.id = cid
        self.parts = []          # (object, bone)
        self.bones = {}          # name -> (head, tail, parent)

    def add(self, o, bone):
        self.parts.append((o, bone))
        return o

    def bone(self, name, head, tail, parent=None):
        self.bones[name] = (Vector(head), Vector(tail), parent)

    def build(self):
        """Join parts into one skinned mesh under an armature."""
        arm_data = bpy.data.armatures.new(self.id + '_rig')
        rig = bpy.data.objects.new(self.id, arm_data)
        C.link(rig)
        bpy.context.view_layer.objects.active = rig
        bpy.ops.object.mode_set(mode='EDIT')
        for name, (h, t, parent) in self.bones.items():
            eb = arm_data.edit_bones.new(name)
            eb.head, eb.tail = h, t
            eb.roll = 0
        for name, (h, t, parent) in self.bones.items():
            if parent:
                arm_data.edit_bones[name].parent = arm_data.edit_bones[parent]
        bpy.ops.object.mode_set(mode='OBJECT')

        objs = []
        for o, b in self.parts:
            if o.modifiers:
                C.apply_all(o)
            bpy.context.view_layer.update()
            o.data = o.data.copy() if o.data.users > 1 else o.data
            o.data.transform(o.matrix_world)
            o.parent = None
            o.matrix_world = Matrix.Identity(4)
            vg = o.vertex_groups.new(name=b)
            vg.add(list(range(len(o.data.vertices))), 1.0, 'REPLACE')
            objs.append(o)
        bpy.ops.object.select_all(action='DESELECT')
        for o in objs:
            o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]
        bpy.ops.object.join()
        body = bpy.context.view_layer.objects.active
        body.name = self.id + '_body'
        body.data.name = self.id + '_body'
        body.parent = rig
        mod = body.modifiers.new('Armature', 'ARMATURE')
        mod.object = rig
        self.rig, self.body = rig, body
        return rig


# ------------------------------------------------------------------ shared body parts
def human_skeleton(ch, s, hip_z, shoulder_z, neck_z, head_top, arm_out, hand_z, leg_x, knee_z, ankle_z):
    ch.bone('Hips', (0, 0, hip_z), (0, 0, hip_z + 0.08 * s))
    ch.bone('Spine', (0, 0, hip_z + 0.08 * s), (0, 0, neck_z), 'Hips')
    ch.bone('Neck', (0, 0, neck_z), (0, 0, neck_z + 0.04 * s), 'Spine')
    ch.bone('Head', (0, 0, neck_z + 0.04 * s), (0, 0, head_top), 'Neck')
    for side, k in (('Left', 1), ('Right', -1)):
        sh = Vector((k * arm_out[0], 0, shoulder_z))
        el = Vector((k * arm_out[1], 0, (shoulder_z + hand_z) / 2 + 0.01 * s))
        wr = Vector((k * arm_out[2], 0, hand_z))
        ch.bone(f'{side}Arm', sh, el, 'Spine')
        ch.bone(f'{side}ForeArm', el, wr, f'{side}Arm')
        ch.bone(f'{side}Hand', wr, wr + (wr - el).normalized() * 0.07 * s, f'{side}ForeArm')
        ch.bone(f'{side}UpLeg', (k * leg_x, 0, hip_z), (k * leg_x, 0, knee_z), 'Hips')
        ch.bone(f'{side}Leg', (k * leg_x, 0, knee_z), (k * leg_x, 0, ankle_z), f'{side}UpLeg')
        ch.bone(f'{side}Foot', (k * leg_x, 0, ankle_z), (k * leg_x, -0.08 * s, 0.01), f'{side}Leg')


def arms(ch, sleeve, hand_mat, s, shoulder_z, hand_z, arm_out, r_up=0.07, r_low=0.06, r_hand=0.06, cuff=None, sleeve_low=None):
    for side, k in (('Left', 1), ('Right', -1)):
        sh = Vector((k * arm_out[0], 0, shoulder_z))
        el = Vector((k * arm_out[1], 0, (shoulder_z + hand_z) / 2 + 0.01 * s))
        wr = Vector((k * arm_out[2], 0, hand_z))
        ch.add(limb(f'{side}Up', sh, el, r_up * s, r_low * s * 1.05, sleeve), f'{side}Arm')
        ch.add(limb(f'{side}Low', el, wr, r_low * s, r_low * s * 0.95, sleeve_low or sleeve), f'{side}ForeArm')
        if cuff:
            ch.add(ring(f'{side}Cuff', r_low * s * 0.95, 0.014 * s, wr - (wr - el).normalized() * 0.01 * s, cuff,
                        rot=Vector((0, 0, 1)).rotation_difference((wr - el).normalized()).to_euler()), f'{side}ForeArm')
        d = (wr - el).normalized()
        hc = wr + d * r_hand * s * 0.9
        h = ch.add(ball(f'{side}Hand', (r_hand * s * 0.95, r_hand * s * 0.75, r_hand * s * 1.1), hc, hand_mat), f'{side}Hand')
        h.rotation_euler = Vector((0, 0, 1)).rotation_difference(d).to_euler()
        th = ch.add(ball(f'{side}Thumb', (r_hand * s * 0.35,) * 3, hc + Vector((-k * 0.004, -r_hand * s * 0.7, 0.01 * s)), hand_mat), f'{side}Hand')


def legs(ch, s, leg_x, hip_z, knee_z, ankle_z, leg_mat, boot_mat, r=0.06, boot=(0.085, 0.12, 0.07), sole=None, cuff=None, bare=False):
    for side, k in (('Left', 1), ('Right', -1)):
        x = k * leg_x
        ch.add(limb(f'{side}Thigh', (x, 0, hip_z - 0.02 * s), (x, 0, knee_z), r * s, r * s * 0.95, leg_mat), f'{side}UpLeg')
        ch.add(limb(f'{side}Shin', (x, 0, knee_z), (x, 0, ankle_z + 0.03 * s), r * s * 0.95, r * s * 0.9, leg_mat), f'{side}Leg')
        bx, by, bz = boot
        if bare:
            ch.add(ball(f'{side}Foot', (bx * s, by * s, bz * s), (x, -0.03 * s, bz * s * 0.85), boot_mat), f'{side}Foot')
            continue
        top = ankle_z + 0.05 * s
        prof = [(bx * s * 0.95, 0.0), (bx * s, 0.02 * s), (bx * s * 0.92, top * 0.7), (bx * s * 1.0, top)]
        ch.add(lathe(f'{side}BootShaft', prof + [(bx * s * 0.75, top), (0.0, top)], boot_mat, segs=20, loc=(x, 0, 0)), f'{side}Foot')
        ch.add(half_ball(f'{side}Toe', (bx * s * 0.98, by * s, bz * s * 1.1), (x, -0.025 * s, 0.0), boot_mat, keep_below=False), f'{side}Foot')
        if sole:
            ch.add(C.cylinder(f'{side}Sole', bx * s * 1.04, bx * s * 1.04, 0.022 * s, (x, -0.04 * s, 0.011 * s), sole, segs=20), f'{side}Foot')
            ch.parts[-1][0].scale = (1, 1.55, 1)
        if cuff:
            ch.add(ring(f'{side}BootCuff', bx * s * 1.0, 0.016 * s, (x, 0, top), cuff), f'{side}Foot')


def kid_face(ch, hd, s, mouth_open=True, brows=DARK, eye_scale=1.0, lashes=False, cheeks=True, eye_sep=24, eye_el=-2):
    dark, white = M(DARK, 0.15), M(WHITE, 0.2)
    for k in (1, -1):
        p, n = hd.at(k * eye_sep, eye_el, -0.012 * s)
        ch.add(onface(ball('Eye', (0.052 * s * eye_scale, 0.03 * s, 0.062 * s * eye_scale), p, dark), n), 'Head')
        p2, n2 = hd.at(k * eye_sep - 5, eye_el + 4, 0.008 * s)
        ch.add(ball('EyeHi', (0.016 * s * eye_scale,) * 3, p2, white), 'Head')
        p3, _ = hd.at(k * eye_sep + 4, eye_el - 5, 0.006 * s)
        ch.add(ball('EyeHi2', (0.007 * s * eye_scale,) * 3, p3, white), 'Head')
        if brows:
            pts = [hd.at(k * (eye_sep + d), eye_el + 21 + (2 - abs(d) * 0.18), 0.002 * s)[0] for d in (-9, -3, 3, 9)]
            ch.add(tube('Brow', pts, 0.009 * s, M(brows, 0.6)), 'Head')
        if lashes:
            for j in (0, 1):
                p4, n4 = hd.at(k * (eye_sep + 14 + j * 3), eye_el + 9 + j * 5, 0.0)
                ch.add(aim(ball('Lash', (0.006 * s, 0.006 * s, 0.022 * s), p4, dark), n4), 'Head')
        if cheeks:
            pc, nc = hd.at(k * 40, -16, -0.012 * s)
            ch.add(aim(ball('Cheek', (0.05 * s, 0.05 * s, 0.018 * s), pc, M(BLUSH, 0.7)), nc), 'Head')
    if mouth_open is None:
        return
    if mouth_open:
        pm, nm = hd.at(0, -17, -0.014 * s)
        ch.add(onface(half_ball('Mouth', (0.05 * s, 0.025 * s, 0.042 * s), pm, M(MOUTH, 0.5)), nm), 'Head')
        pt, _ = hd.at(0, -26, -0.004 * s)
        ch.add(ball('Tongue', (0.026 * s, 0.012 * s, 0.014 * s), pt, M(TONGUE, 0.5)), 'Head')
    else:
        pts = [hd.at(d, -20 - (6 - abs(d)) * 0.5 * (1 if abs(d) < 6 else 0), 0.002 * s)[0] for d in (-10, -5, 0, 5, 10)]
        ch.add(tube('Smile', pts, 0.008 * s, M(MOUTH, 0.5)), 'Head')


def human_head(ch, s, hc, R, skin=SKIN):
    hd = Head(hc, R * 1.04, R * 0.95, R)
    ch.add(ball('Head', tuple(hd.r), hd.c, M(skin, 0.6)), 'Head')
    for k in (1, -1):
        p, n = hd.at(k * 88, -4, -0.01 * s)
        ch.add(ball('Ear', (0.03 * s, 0.05 * s, 0.065 * s), p, M(skin, 0.6)), 'Head')
    pn, nn = hd.at(0, -8, -0.004 * s)
    ch.add(ball('Nose', (0.022 * s, 0.018 * s, 0.017 * s), pn, M(SKIN_D, 0.6)), 'Head')
    return hd


# ------------------------------------------------------------------ the cast
def daulet():
    ch, s = Char('daulet'), 1.0
    hip, sh, neck, hand = 0.36, 0.60, 0.66, 0.40
    arm_out = (0.17, 0.25, 0.30)
    human_skeleton(ch, s, hip, sh, neck, 1.2, arm_out, hand, 0.075, 0.2, 0.08)
    coat, navy = M('#ffd84a', 0.45), M('#2b3f86', 0.5)
    red = M('#f2553b', 0.35)
    legs(ch, s, 0.075, hip, 0.2, 0.08, M(SKIN, 0.6), red, r=0.05, boot=(0.075, 0.12, 0.07), cuff=M('#e2432c', 0.4))
    ch.add(lathe('Shorts', [(0.155, hip - 0.1), (0.165, hip - 0.02), (0.16, hip + 0.05), (0.0, hip + 0.05)], navy, sy=0.8), 'Hips')
    for k in (1, -1):
        ch.add(C.cylinder('ShortLeg', 0.068, 0.072, 0.09, (k * 0.075, 0, hip - 0.12), navy, segs=16), 'Hips')
    ch.add(lathe('Coat', [(0.19, hip - 0.06), (0.2, hip - 0.03), (0.18, hip + 0.1), (0.15, sh - 0.02), (0.11, neck - 0.01), (0.0, neck)], coat, sy=0.82), 'Spine')
    for k in (1, -1):
        c = ch.add(ball('Collar', (0.085, 0.05, 0.03), (k * 0.06, -0.075, neck - 0.025), coat, rot=(0, k * 0.35, k * 0.5)), 'Spine')
    for z in (0.5, 0.42):
        ch.add(aim(ball('Button', (0.02, 0.02, 0.01), (0, -0.152 if z > 0.45 else -0.162, z), navy), (0, -1, 0)), 'Spine')
    arms(ch, coat, M(SKIN, 0.6), s, sh - 0.03, hand, arm_out, r_up=0.058, r_low=0.054, r_hand=0.05, cuff=coat)
    hd = human_head(ch, s, (0, 0, 0.9), 0.24)
    ch.add(ball('Hair', (0.25, 0.235, 0.2), (0, 0.025, 0.95), M('#2a211e', 0.7)), 'Head')
    for a in (-30, -12, 8, 26):
        p, n = hd.at(a, 30, -0.01)
        ch.add(aim(ball('Fringe', (0.06, 0.04, 0.025), p, M('#2a211e', 0.7)), n), 'Head')
    kid_face(ch, hd, s)
    # captain cap
    white = M('#f3f1ea', 0.6)
    ch.add(C.cylinder('CapBand', 0.235, 0.24, 0.075, (0, 0.01, 1.07), navy, segs=28), 'Head')
    ch.add(lathe('CapTop', [(0.26, 1.1), (0.3, 1.14), (0.29, 1.18), (0.2, 1.205), (0.0, 1.21)], white, sy=0.95, loc=(0, 0.02, 0)), 'Head')
    v = ch.add(half_ball('Visor', (0.19, 0.15, 0.02), (0, -0.19, 1.045), M('#1d2236', 0.3), rot=(math.radians(-12), 0, 0)), 'Head')
    gold = M('#f2bb32', 0.3, 0.6)
    y = -0.245
    ch.add(C.box('AnchorShaft', (0.012, 0.01, 0.06), (0, y, 1.09), gold), 'Head')
    ch.add(C.box('AnchorBar', (0.04, 0.01, 0.01), (0, y, 1.11), gold), 'Head')
    ch.add(ring('AnchorRing', 0.01, 0.004, (0, y, 1.127), gold, rot=(math.pi / 2, 0, 0)), 'Head')
    ch.add(tube('AnchorArc', [(-0.03, y, 1.08), (-0.018, y, 1.064), (0, y, 1.06), (0.018, y, 1.064), (0.03, y, 1.08)], 0.005, gold), 'Head')
    return ch


def alem():
    ch, s = Char('alem'), 0.86
    hip, sh, neck, hand = 0.30, 0.52, 0.57, 0.35
    arm_out = (0.15, 0.22, 0.26)
    human_skeleton(ch, s, hip, sh, neck, 1.05, arm_out, hand, 0.065, 0.17, 0.07)
    yellow = M('#ffd23f', 0.4)
    legs(ch, s, 0.065, hip, 0.17, 0.07, M(SKIN, 0.6), yellow, r=0.05, boot=(0.075, 0.12, 0.07), sole=M('#6b4a2e', 0.8), cuff=yellow)
    shorts = M('#58a7e6', 0.55)
    ch.add(lathe('Shorts', [(0.135, hip - 0.09), (0.145, hip - 0.02), (0.14, hip + 0.05), (0.0, hip + 0.05)], shorts, sy=0.82), 'Hips')
    for k in (1, -1):
        ch.add(C.cylinder('ShortLeg', 0.06, 0.064, 0.08, (k * 0.065, 0, hip - 0.1), shorts, segs=16), 'Hips')
    w, nv = M('#fbfbf6', 0.6), M('#26407a', 0.55)
    stripe = lambda z: int(((z - hip) / 0.035)) % 2  # noqa: E731
    prof = [(0.16, hip - 0.04), (0.165, hip + 0.02), (0.15, hip + 0.1), (0.13, sh - 0.02), (0.1, neck - 0.01), (0.0, neck)]
    fine = []
    for (r0, z0), (r1, z1) in zip(prof, prof[1:]):
        n = max(1, int(abs(z1 - z0) / 0.017))
        fine += [(r0 + (r1 - r0) * i / n, z0 + (z1 - z0) * i / n) for i in range(n)]
    fine.append(prof[-1])
    ch.add(lathe('Shirt', fine, [w, nv], sy=0.85, band=stripe), 'Spine')
    vest = M('#ff7a1f', 0.45)
    vprof = [(0.18, hip - 0.0), (0.185, hip + 0.05), (0.175, hip + 0.13), (0.15, sh - 0.01), (0.12, neck - 0.02)]
    ch.add(lathe('Vest', vprof, vest, sy=0.88, arc=(28, 332), segs=32), 'Spine')
    for k in (1, -1):
        ch.add(C.box('VestStrap', (0.012, 0.03, 0.025), (k * 0.07, -0.16, hip + 0.1), M('#3a3a44', 0.6)), 'Spine')
        ch.add(C.box('VestPocket', (0.06, 0.012, 0.05), (k * 0.11, -0.155, hip + 0.06), M('#f06d15', 0.5), bevel=0.006, rot=(0, 0, -k * 0.35)), 'Spine')
    # binoculars on a cord
    blk = M('#2c2f38', 0.35)
    for k in (1, -1):
        ch.add(C.cylinder('Bino', 0.022, 0.026, 0.07, (k * 0.026, -0.17, hip + 0.12), blk, segs=14, rot=(math.pi / 2, 0, 0)), 'Spine')
        ch.add(C.cylinder('BinoLens', 0.017, 0.017, 0.01, (k * 0.026, -0.206, hip + 0.12), M('#8fd0ff', 0.1), segs=14, rot=(math.pi / 2, 0, 0)), 'Spine')
    ch.add(tube('Cord', [(-0.05, -0.15, hip + 0.13), (-0.07, -0.12, sh - 0.02), (0, -0.09, neck), (0.07, -0.12, sh - 0.02), (0.05, -0.15, hip + 0.13)], 0.005, blk), 'Spine')
    arms(ch, w, M(SKIN, 0.6), s, sh - 0.03, hand, arm_out, r_up=0.06, r_low=0.052, r_hand=0.05, sleeve_low=M(SKIN, 0.6))
    for side, k in (('Left', 1), ('Right', -1)):
        ch.add(ring('SleeveStripe', 0.052, 0.008, (k * (arm_out[0] + arm_out[1]) / 2, 0, (sh + hand) / 2 + 0.02), nv,
                    rot=(0, -k * math.atan2(arm_out[1] - arm_out[0], sh - (sh + hand) / 2), 0)), f'{side}Arm')
    hd = human_head(ch, s, (0, 0, 0.78), 0.225)
    ch.add(ball('Hair', (0.23, 0.22, 0.19), (0, 0.02, 0.83), M('#2a211e', 0.7)), 'Head')
    ch.add(tube('Curl', [(0.0, -0.17, 0.95), (0.04, -0.2, 0.93), (0.05, -0.21, 0.9), (0.02, -0.215, 0.89)], 0.014, M('#2a211e', 0.7)), 'Head')
    kid_face(ch, hd, s * 0.95)
    # helmet-panama with goggles
    ch.add(lathe('Helmet', dome_prof(0.255, 0.2, z0=0.9, n=10), yellow, sy=0.97), 'Head')
    ch.add(lathe('Brim', [(0.25, 0.905), (0.33, 0.875), (0.335, 0.865), (0.25, 0.89)], [M('#2f6fb8', 0.5)], segs=32), 'Head')
    ch.add(ring('BrimEdge', 0.333, 0.009, (0, 0, 0.868), yellow), 'Head')
    gog = M('#bfe8ff', 0.05)
    frame = M('#f4f4f4', 0.4)
    for k in (1, -1):
        p = Vector((k * 0.075, -0.19, 1.0))
        ch.add(aim(ball('Goggle', (0.06, 0.05, 0.035), p, gog), (0, -1, 0.45)), 'Head')
        ch.add(aim(ring('GoggleRim', 0.058, 0.012, p + Vector((0, 0.005, 0)), frame), (0, -1, 0.45)), 'Head')
    ch.add(tube('GoggleStrap', [(-0.24, -0.02, 0.98), (-0.2, -0.13, 1.0), (-0.13, -0.18, 1.0)], 0.012, M('#3b8ad9', 0.5)), 'Head')
    ch.add(tube('GoggleStrap2', [(0.24, -0.02, 0.98), (0.2, -0.13, 1.0), (0.13, -0.18, 1.0)], 0.012, M('#3b8ad9', 0.5)), 'Head')
    return ch


def sheber():
    ch, s = Char('sheber'), 1.08
    hip, sh, neck, hand = 0.40, 0.68, 0.74, 0.44
    arm_out = (0.2, 0.28, 0.33)
    human_skeleton(ch, s, hip, sh, neck, 1.32, arm_out, hand, 0.085, 0.22, 0.09)
    brown = M('#7a4b2a', 0.7)
    legs(ch, s, 0.085, hip, 0.22, 0.09, M('#8a6a4a', 0.75), M('#6b3f22', 0.55), r=0.06, boot=(0.08, 0.13, 0.07), sole=M('#3d2617', 0.8))
    ch.add(lathe('Trousers', [(0.17, hip - 0.12), (0.19, hip - 0.02), (0.2, hip + 0.06), (0.0, hip + 0.06)], M('#8a6a4a', 0.75), sy=0.85), 'Hips')
    shirt = M('#bfe0f2', 0.6)
    ch.add(lathe('Shirt', [(0.2, hip - 0.04), (0.22, hip + 0.06), (0.22, hip + 0.16), (0.18, sh - 0.02), (0.12, neck - 0.01), (0.0, neck)], shirt, sy=0.9), 'Spine')
    apron = M('#5b79b8', 0.6)
    ch.add(lathe('Apron', [(0.205, hip - 0.13), (0.225, hip + 0.02), (0.232, hip + 0.14), (0.205, sh - 0.06)], apron, sy=0.92, arc=(-62, 62), segs=36), 'Spine')
    for k in (1, -1):
        ch.add(tube('ApronStrap', [(k * 0.09, -0.19, sh - 0.06), (k * 0.1, -0.13, sh + 0.0), (k * 0.1, 0.0, neck - 0.01), (k * 0.1, 0.13, sh - 0.02), (k * 0.1, 0.19, sh - 0.1)], 0.012, apron), 'Spine')
        ch.add(aim(C.cylinder('ApronButton', 0.014, 0.014, 0.008, (k * 0.09, -0.198, sh - 0.065), M('#d9d9df', 0.3, 0.7), segs=12), (0, -1, 0)), 'Spine')
    ch.add(C.box('ApronPocket', (0.15, 0.015, 0.1), (0, -0.218, hip + 0.06), M('#4e6aa6', 0.6), bevel=0.008), 'Spine')
    steel = M('#c9ced6', 0.25, 0.8)
    ch.add(C.box('WrenchHandle', (0.022, 0.012, 0.13), (0.045, -0.23, hip + 0.13), steel, rot=(0, 0.35, 0)), 'Spine')
    ch.add(ring('WrenchHead', 0.025, 0.01, (0.07, -0.23, hip + 0.2), steel, rot=(math.pi / 2, 0, 0)), 'Spine')
    arms(ch, shirt, M(SKIN, 0.6), s, sh - 0.03, hand, arm_out, r_up=0.062, r_low=0.058, r_hand=0.055, cuff=M('#a9cfe4', 0.6))
    hd = human_head(ch, s, (0, 0, 0.99), 0.235)
    beard = M('#f6f4ef', 0.8)
    kid_face(ch, hd, s * 0.82, mouth_open=False, brows=None, cheeks=True, eye_sep=22, eye_el=2)
    for k in (1, -1):
        pts = [hd.at(k * (22 + d), 24 - abs(d) * 0.15, 0.006)[0] for d in (-12, -4, 4, 12)]
        ch.add(tube('Brow', pts, 0.02, beard), 'Head')
    p, n = hd.at(0, -44, 0.0)
    ch.add(ball('Beard', (0.18, 0.12, 0.16), p + Vector((0, 0.02, -0.03)), beard), 'Head')
    for k in (1, -1):
        pm, _ = hd.at(k * 14, -20, 0.012)
        ch.add(ball('Moustache', (0.085, 0.045, 0.04), pm, beard, rot=(0, k * 0.35, 0)), 'Head')
    for k in (1, -1):
        ps, _ = hd.at(k * 60, -10, 0.0)
        ch.add(ball('Sideburn', (0.06, 0.07, 0.12), ps, beard), 'Head')
    # round glasses
    rim = M('#8a6a3e', 0.35, 0.6)
    for k in (1, -1):
        pe, ne = hd.at(k * 22, 2, 0.03)
        ch.add(aim(ring('Glass', 0.045, 0.005, pe, rim), ne), 'Head')
    ch.add(tube('Bridge', [hd.at(-12, 4, 0.035)[0], hd.at(0, 6, 0.04)[0], hd.at(12, 4, 0.035)[0]], 0.004, rim), 'Head')
    # taqiya with ornament band
    cap = M('#fbf6ea', 0.7)
    ch.add(lathe('Taqiya', [(0.25, 1.06)] + dome_prof(0.25, 0.14, z0=1.12, n=8), cap, sy=0.96), 'Head')
    cols = ['#e8443a', '#2e9e6a', '#f2b632', '#3b6fd6']
    for i in range(16):
        a = 360 * i / 16
        r = 0.251
        x, y = r * math.sin(math.radians(a)), -r * math.cos(math.radians(a)) * 0.96
        d = ch.add(aim(C.box('Orn', (0.035, 0.035, 0.008), (x, y, 1.1), M(cols[i % 4], 0.5)), (x, y, 0)), 'Head')
        d.rotation_quaternion = d.rotation_quaternion @ Quaternion((0, 0, 1), math.pi / 4)
    for z in (1.07, 1.13):
        ch.add(ring('OrnLine', 0.252, 0.006, (0, 0, z), M('#2b3f86', 0.5)), 'Head').scale = (1, 0.96, 1)
    return ch


def akzhan():
    ch, s = Char('akzhan'), 0.95
    hip, sh, neck, hand = 0.30, 0.52, 0.57, 0.35
    arm_out = (0.15, 0.22, 0.27)
    human_skeleton(ch, s, hip, sh, neck, 1.05, arm_out, hand, 0.07, 0.17, 0.07)
    fur, pink = M('#fbf8f5', 0.85), M('#ffb3c1', 0.6)
    legs(ch, s, 0.07, hip, 0.17, 0.07, fur, fur, r=0.055, boot=(0.07, 0.11, 0.06), bare=True)
    red = M('#e3403a', 0.5)
    dots = M('#ffffff', 0.5)
    dprof = [(0.22, hip - 0.1), (0.21, hip - 0.06), (0.17, hip + 0.06), (0.13, sh - 0.03), (0.1, neck - 0.01), (0.0, neck)]
    ch.add(lathe('Dress', dprof, red, sy=0.9), 'Spine')
    ch.add(ring('Hem', 0.215, 0.012, (0, 0, hip - 0.095), M('#c9332f', 0.5)), 'Spine').scale = (1, 0.9, 1)
    import random
    rnd = random.Random(3)
    for i in range(26):
        a = rnd.uniform(0, 360)
        t = rnd.uniform(0.05, 0.85)
        z = (hip - 0.08) + t * (sh - 0.05 - (hip - 0.08))
        # radius along the profile
        rr = 0.21 - (0.21 - 0.13) * t
        x, y = rr * math.sin(math.radians(a)), -rr * math.cos(math.radians(a)) * 0.9
        ch.add(aim(ball('Dot', (0.018, 0.018, 0.006), (x, y, z), dots), (x, y / 0.81, 0.25)), 'Spine')
    for k in (1, -1):
        ch.add(ball('Collar', (0.07, 0.05, 0.022), (k * 0.05, -0.08, neck - 0.025), M('#ffffff', 0.6), rot=(0.5, k * 0.3, k * 0.5)), 'Spine')
    arms(ch, red, fur, s, sh - 0.03, hand, arm_out, r_up=0.058, r_low=0.046, r_hand=0.05, sleeve_low=fur)
    hd = Head((0, 0, 0.77), 0.21, 0.19, 0.19)
    ch.add(ball('Head', tuple(hd.r), hd.c, fur), 'Head')
    kid_face(ch, hd, s, brows=None, lashes=True)
    pn, nn = hd.at(0, -8, -0.004)
    ch.add(aim(ball('Nose', (0.022, 0.016, 0.014), pn, M('#ff7f96', 0.4)), nn), 'Head')
    pt, nt = hd.at(0, -30, 0.0)
    ch.add(aim(C.box('Teeth', (0.034, 0.03, 0.01), pt, M('#ffffff', 0.3), bevel=0.004), nt), 'Head')
    for side, k in (('L', 1), ('R', -1)):
        base = Vector((k * 0.07, 0.01, 0.93))
        tip = Vector((k * 0.11, 0.02, 1.25))
        ch.bone(f'Ear{side}', base, tip, 'Head')
        ch.add(limb(f'Ear{side}', base, tip, 0.045, 0.05, fur), f'Ear{side}')
        ch.add(limb(f'EarIn{side}', base + Vector((0, -0.03, 0.04)), tip + Vector((0, -0.03, -0.02)), 0.022, 0.028, pink), f'Ear{side}')
    # basket with carrots in the right hand
    wr = Vector((-arm_out[2], 0, hand))
    bc = wr + Vector((-0.02, -0.04, -0.12))
    wick = M('#c79257', 0.85)
    ch.add(lathe('Basket', [(0.06, bc.z - 0.05), (0.075, bc.z - 0.045), (0.085, bc.z + 0.03), (0.08, bc.z + 0.032), (0.07, bc.z + 0.0), (0.0, bc.z + 0.0)], wick, loc=(bc.x, bc.y, 0)), 'RightHand')
    ch.add(ring('BasketRim', 0.083, 0.01, (bc.x, bc.y, bc.z + 0.03), M('#a8743d', 0.85)), 'RightHand')
    ch.add(tube('BasketHandle', [(bc.x - 0.07, bc.y, bc.z + 0.03), (bc.x - 0.05, bc.y, bc.z + 0.1), (bc.x, bc.y, bc.z + 0.13), (bc.x + 0.05, bc.y, bc.z + 0.1), (bc.x + 0.07, bc.y, bc.z + 0.03)], 0.008, M('#a8743d', 0.85)), 'RightHand')
    for i, (dx, dy) in enumerate(((-0.03, 0.0), (0.02, -0.02), (0.025, 0.025))):
        p0 = Vector((bc.x + dx, bc.y + dy, bc.z - 0.01))
        p1 = p0 + Vector((dx * 0.6, dy * 0.6, 0.09))
        ch.add(limb('Carrot', p0, p1, 0.006, 0.02, M('#ff8a1f', 0.5)), 'RightHand')
        for a in (-0.4, 0.4):
            ch.add(limb('CarrotTop', p1, p1 + Vector((a * 0.05, 0, 0.05)), 0.008, 0.006, M('#4caf50', 0.6)), 'RightHand')
    return ch


def maksat():
    ch, s = Char('maksat'), 0.95
    hip, sh, neck, hand = 0.30, 0.50, 0.55, 0.32
    arm_out = (0.14, 0.22, 0.28)
    human_skeleton(ch, s, hip, sh, neck, 1.0, arm_out, hand, 0.07, 0.17, 0.07)
    fur, face_c = M('#8b5a33', 0.8), M('#f3d2ad', 0.7)
    legs(ch, s, 0.07, hip, 0.17, 0.07, fur, face_c, r=0.05, boot=(0.07, 0.12, 0.055), bare=True)
    shorts = M('#3b78c4', 0.55)
    ch.add(lathe('Shorts', [(0.13, hip - 0.08), (0.145, hip - 0.02), (0.14, hip + 0.05), (0.0, hip + 0.05)], shorts, sy=0.85), 'Hips')
    for k in (1, -1):
        ch.add(C.cylinder('ShortLeg', 0.058, 0.062, 0.08, (k * 0.07, 0, hip - 0.1), shorts, segs=16), 'Hips')
    shirt = M('#ffe066', 0.6)
    ch.add(lathe('Shirt', [(0.155, hip - 0.03), (0.16, hip + 0.03), (0.145, hip + 0.1), (0.12, sh - 0.02), (0.09, neck - 0.01), (0.0, neck)], shirt, sy=0.88), 'Spine')
    banana = M('#f0b81a', 0.55)
    import random
    rnd = random.Random(5)
    for i in range(12):
        a = rnd.uniform(-170, 170)
        z = rnd.uniform(hip + 0.0, sh - 0.04)
        t = (z - hip) / (sh - hip)
        rr = 0.158 - 0.04 * t
        c = Vector((rr * math.sin(math.radians(a)), -rr * math.cos(math.radians(a)) * 0.88, z))
        n = Vector((c.x, c.y / 0.77, 0)).normalized()
        tang = n.cross(Vector((0, 0, 1)))
        rot = rnd.uniform(-0.6, 0.6)
        pts = [c + tang * (u * 0.02) + Vector((0, 0, (u * u) * 0.006 + rot * u * 0.01)) for u in (-1, -0.5, 0, 0.5, 1)]
        ch.add(tube('Banana', pts, 0.006, banana), 'Spine')
    arms(ch, shirt, face_c, s, sh - 0.03, hand, arm_out, r_up=0.05, r_low=0.04, r_hand=0.048, sleeve_low=fur)
    hd = Head((0, 0, 0.75), 0.2, 0.19, 0.19)
    ch.add(ball('Head', tuple(hd.r), hd.c, fur), 'Head')
    pf, nf = hd.at(0, -5, -0.075)
    ch.add(ball('FaceMask', (0.165, 0.11, 0.15), pf + Vector((0, -0.0, -0.01)), face_c), 'Head')
    fm = Head(pf + Vector((0, 0, -0.01)), 0.165, 0.11, 0.15)
    kid_face(ch, fm, s * 0.95, brows='#6b4024', eye_sep=30, eye_el=12)
    pn, nn = fm.at(0, -2, -0.004)
    for k in (1, -1):
        ch.add(ball('Nostril', (0.008, 0.006, 0.006), pn + Vector((k * 0.012, 0, 0)), M('#b7845e', 0.6)), 'Head')
    for side, k in (('L', 1), ('R', -1)):
        pe = Vector((k * 0.22, 0.01, 0.78))
        ch.add(aim(C.cylinder('Ear', 0.085, 0.085, 0.035, pe, fur, segs=24), (k, 0, 0)), 'Head')
        ch.add(aim(C.cylinder('EarIn', 0.058, 0.058, 0.02, pe + Vector((k * 0.012, -0.0, 0)), face_c, segs=24), (k, 0, 0)), 'Head')
    tail = [Vector(p) for p in ((0, 0.12, hip - 0.02), (0, 0.24, hip + 0.02), (0, 0.32, hip + 0.16), (0, 0.27, hip + 0.29), (0, 0.19, hip + 0.27))]
    ch.bone('Tail1', tail[0], tail[1], 'Hips')
    ch.bone('Tail2', tail[1], tail[2], 'Tail1')
    ch.bone('Tail3', tail[2], tail[4], 'Tail2')
    ch.add(tube('Tail1', [tail[0], (tail[0] + tail[1]) / 2, tail[1]], 0.022, fur), 'Tail1')
    ch.add(tube('Tail2', [tail[1], (tail[1] + tail[2]) / 2 + Vector((0, 0.02, 0)), tail[2]], 0.021, fur), 'Tail2')
    ch.add(tube('Tail3', [tail[2], tail[3], tail[4]], 0.02, fur), 'Tail3')
    return ch


def raccoon():
    ch, s = Char('raccoon'), 0.95
    hip, sh, neck, hand = 0.30, 0.52, 0.57, 0.34
    arm_out = (0.15, 0.22, 0.27)
    human_skeleton(ch, s, hip, sh, neck, 1.02, arm_out, hand, 0.07, 0.17, 0.07)
    grey, light, dark = M('#9aa0a8', 0.85), M('#eceef0', 0.8), M('#3a3d44', 0.75)
    orange = M('#ff8c32', 0.6)
    legs(ch, s, 0.07, hip, 0.17, 0.07, orange, dark, r=0.056, boot=(0.072, 0.11, 0.058), bare=True)
    ch.add(lathe('Overalls', [(0.17, hip - 0.1), (0.18, hip - 0.02), (0.175, hip + 0.1), (0.16, hip + 0.15), (0.0, hip + 0.15)], orange, sy=0.88), 'Hips')
    ch.add(lathe('Body', [(0.15, hip + 0.1), (0.15, hip + 0.16), (0.125, sh - 0.02), (0.095, neck - 0.01), (0.0, neck)], grey, sy=0.88), 'Spine')
    ch.add(C.box('Bib', (0.15, 0.03, 0.11), (0, -0.14, hip + 0.17), orange, bevel=0.015), 'Spine')
    ch.add(C.box('BibPocket', (0.08, 0.012, 0.05), (0, -0.157, hip + 0.18), M('#f07a1d', 0.6), bevel=0.006), 'Spine')
    for k in (1, -1):
        ch.add(tube('Strap', [(k * 0.06, -0.15, hip + 0.21), (k * 0.075, -0.11, sh), (k * 0.08, 0.0, neck - 0.02), (k * 0.075, 0.12, sh - 0.04), (k * 0.07, 0.15, hip + 0.15)], 0.013, orange), 'Spine')
        ch.add(aim(C.cylinder('Clip', 0.014, 0.014, 0.008, (k * 0.06, -0.158, hip + 0.21), M('#ffd23f', 0.3, 0.5), segs=12), (0, -1, 0)), 'Spine')
    ch.add(C.box('Patch', (0.045, 0.01, 0.04), (0.08, -0.165, hip - 0.03), M('#ffd23f', 0.6), rot=(0, 0.2, 0)), 'Hips')
    steel = M('#c9ced6', 0.25, 0.8)
    ch.add(C.box('Wrench', (0.016, 0.01, 0.1), (-0.1, -0.165, hip + 0.04), steel, rot=(0, -0.3, 0)), 'Hips')
    ch.add(ring('WrenchHead', 0.018, 0.008, (-0.115, -0.165, hip + 0.1), steel, rot=(math.pi / 2, 0, 0)), 'Hips')
    arms(ch, grey, dark, s, sh - 0.03, hand, arm_out, r_up=0.05, r_low=0.045, r_hand=0.048)
    hd = Head((0, 0, 0.77), 0.22, 0.19, 0.19)
    ch.add(ball('Head', tuple(hd.r), hd.c, grey), 'Head')
    pf, _ = hd.at(0, -14, -0.07)
    ch.add(ball('Muzzle', (0.15, 0.1, 0.11), pf, light), 'Head')
    for k in (1, -1):
        pm, nm = hd.at(k * 26, 2, -0.02)
        ch.add(aim(ball('Mask', (0.075, 0.06, 0.035), pm, dark), nm), 'Head').rotation_quaternion @= Quaternion((0, 0, 1), k * 0.4)
        pw, nw = hd.at(k * 26, 26, -0.008)
        ch.add(aim(ball('Brow', (0.06, 0.03, 0.02), pw, light), nw), 'Head')
    kid_face(ch, hd, s, mouth_open=None, brows=None, cheeks=False, eye_sep=26, eye_el=2)
    mz = Head(pf, 0.15, 0.1, 0.11)
    pm, nm = mz.at(0, -38, -0.012)
    ch.add(onface(half_ball('Mouth', (0.04, 0.02, 0.034), pm, M(MOUTH, 0.5)), nm), 'Head')
    pt, _ = mz.at(0, -44, -0.004)
    ch.add(ball('Tongue', (0.02, 0.01, 0.011), pt, M(TONGUE, 0.5)), 'Head')
    pn, nn = hd.at(0, -12, 0.012)
    ch.add(aim(ball('Nose', (0.028, 0.02, 0.018), pn, M('#1d1d26', 0.3)), nn), 'Head')
    for side, k in (('L', 1), ('R', -1)):
        base = Vector((k * 0.13, 0.02, 0.92))
        tip = Vector((k * 0.17, 0.03, 1.02))
        ch.bone(f'Ear{side}', base, tip, 'Head')
        ch.add(limb('Ear', base, tip, 0.06, 0.02, grey), f'Ear{side}')
        ch.add(limb('EarIn', base + Vector((0, -0.03, 0.0)), tip + Vector((0, -0.02, -0.02)), 0.035, 0.01, dark), f'Ear{side}')
    # yellow cap
    capm = M('#ffd23f', 0.5)
    ch.add(lathe('Cap', dome_prof(0.17, 0.09, z0=0.9, n=8), capm, sy=0.95, loc=(0, 0.02, 0.0)), 'Head')
    ch.add(half_ball('CapVisor', (0.12, 0.1, 0.015), (0, -0.14, 0.905), capm, rot=(math.radians(-8), 0, 0)), 'Head')
    # ringed tail
    tail = [Vector(p) for p in ((0, 0.12, hip - 0.04), (0.04, 0.24, hip - 0.02), (0.09, 0.32, hip + 0.06), (0.12, 0.36, hip + 0.18))]
    ch.bone('Tail1', tail[0], tail[1], 'Hips')
    ch.bone('Tail2', tail[1], tail[2], 'Tail1')
    ch.bone('Tail3', tail[2], tail[3], 'Tail2')
    for i in range(3):
        a, b = tail[i], tail[i + 1]
        n = 3
        for j in range(n):
            p0 = a + (b - a) * (j / n)
            p1 = a + (b - a) * ((j + 1) / n)
            r0 = 0.055 + 0.01 * math.sin(math.pi * (i * n + j) / 9)
            ch.add(limb('TailSeg', p0, p1, r0, r0, dark if (i * n + j) % 2 else grey), f'Tail{i + 1}')
    return ch


CAST = {'daulet': daulet, 'alem': alem, 'sheber': sheber, 'akzhan': akzhan, 'maksat': maksat, 'raccoon': raccoon}


# ------------------------------------------------------------------ animation
class Anim:
    """Keys bone rotations given in armature space (X: nod/forward swing, Y: sideways, Z: turn), degrees."""

    def __init__(self, rig, name, frames, loop=True, bones=None):
        self.rig, self.frames = rig, frames
        self.act = bpy.data.actions.new(f'{name}')
        self.act.use_fake_user = True
        rig.animation_data_create()
        rig.animation_data.action = self.act
        self.loop = loop
        for pb in rig.pose.bones:
            pb.rotation_mode = 'QUATERNION'
            pb.rotation_quaternion = (1, 0, 0, 0)
            pb.location = (0, 0, 0)
        self.touched = set()

    def rot(self, bone, f, x=0.0, y=0.0, z=0.0):
        pb = self.rig.pose.bones.get(bone)
        if pb is None:
            return
        B = pb.bone.matrix_local.to_3x3()
        R = Euler((math.radians(x), math.radians(y), math.radians(z)), 'XYZ').to_matrix()
        q = (B.inverted() @ R @ B).to_quaternion()
        pb.rotation_quaternion = q
        pb.keyframe_insert('rotation_quaternion', frame=f)
        self.touched.add(bone)

    def move(self, bone, f, x=0.0, y=0.0, z=0.0):
        pb = self.rig.pose.bones.get(bone)
        if pb is None:
            return
        B = pb.bone.matrix_local.to_3x3()
        pb.location = B.inverted() @ Vector((x, y, z))
        pb.keyframe_insert('location', frame=f)
        self.touched.add(bone)

    def cycle(self, bone, period, fn, kind='rot', step=None):
        """Key fn(phase 0..1) -> (x, y, z) every step frames over the clip."""
        step = step or max(2, self.frames // 8)
        f = 0
        while f <= self.frames:
            v = fn((f % period) / period)
            (self.rot if kind == 'rot' else self.move)(bone, f + 1, *v)
            f += step
        if self.frames % step:
            v = fn((self.frames % period) / period)
            (self.rot if kind == 'rot' else self.move)(bone, self.frames + 1, *v)

    def done(self):
        for fc in self.act.fcurves:
            for kp in fc.keyframe_points:
                kp.interpolation = 'BEZIER'
                kp.handle_left_type = kp.handle_right_type = 'AUTO_CLAMPED'
            if self.loop:
                fc.modifiers.new('CYCLES')
        self.rig.animation_data.action = None
        return self.act


S = math.sin
TAU = 2 * math.pi


def arm_down(side):
    return 1 if side == 'Left' else -1


def make_anims(rig, cid):
    has = lambda b: b in rig.pose.bones  # noqa: E731
    out = []
    kid = cid in ('daulet', 'alem')
    animal = cid in ('akzhan', 'maksat', 'raccoon')

    def extras(a, n, amp=1.0):
        if has('EarL'):
            a.cycle('EarL', n, lambda p: (6 * amp * S(TAU * p), -4 * amp * S(TAU * p + 1), 0))
            a.cycle('EarR', n, lambda p: (6 * amp * S(TAU * p + 0.6), 4 * amp * S(TAU * p + 1.6), 0))
        if has('Tail1'):
            for i, b in enumerate(('Tail1', 'Tail2', 'Tail3')):
                a.cycle(b, n, lambda p, i=i: (4 * amp * S(TAU * p - i), 0, 14 * amp * S(TAU * p - i * 0.8)))

    # Idle: breathing, gentle sway, arms relaxed
    a = Anim(rig, 'Idle', 90)
    a.cycle('Hips', 90, lambda p: (0, 0, 0.006 * S(TAU * p)), kind='move', step=6)
    a.cycle('Spine', 90, lambda p: (2 * S(TAU * p), 2 * S(TAU * p * 1 + 0.5), 0), step=6)
    a.cycle('Head', 90, lambda p: (3 * S(TAU * p + 1), -4 * S(TAU * p), 3 * S(TAU * p * 1 + 2)), step=6)
    for side in ('Left', 'Right'):
        k = arm_down(side)
        a.cycle(f'{side}Arm', 90, lambda p, k=k: (-4 + 3 * S(TAU * p + k), k * 14, 0), step=6)
        a.cycle(f'{side}ForeArm', 90, lambda p, k=k: (-14 + 4 * S(TAU * p + k), 0, 0), step=6)
    extras(a, 90)
    out.append(a.done())

    # Wave: right hand up, waving
    a = Anim(rig, 'Wave', 40)
    a.cycle('Hips', 40, lambda p: (0, 0, 0.008 * S(TAU * p * 2)), kind='move', step=5)
    a.cycle('Spine', 40, lambda p: (0, -5, 0), step=10)
    a.cycle('Head', 40, lambda p: (-4, -10 + 3 * S(TAU * p), 0), step=5)
    a.cycle('RightArm', 40, lambda p: (-15, 112 + 6 * S(TAU * p * 2), 0), step=5)
    a.cycle('RightForeArm', 40, lambda p: (0, 30 * S(TAU * p * 2), 0), step=5)
    a.cycle('RightHand', 40, lambda p: (0, 15 * S(TAU * p * 2 - 0.6), 0), step=5)
    a.cycle('LeftArm', 40, lambda p: (-4, 14, 0), step=20)
    a.cycle('LeftForeArm', 40, lambda p: (-12, 0, 0), step=20)
    extras(a, 40, 1.5)
    out.append(a.done())

    # Cheer: jump with both arms up
    a = Anim(rig, 'Cheer', 30)
    jump = lambda p: max(0.0, S(TAU * p)) * (0.13 if not cid == 'sheber' else 0.06)  # noqa: E731
    a.cycle('Hips', 30, lambda p: (0, 0, jump(p) - 0.03 * max(0.0, -S(TAU * p))), kind='move', step=3)
    a.cycle('Spine', 30, lambda p: (-6 * max(0, S(TAU * p)), 0, 0), step=3)
    a.cycle('Head', 30, lambda p: (-10 * max(0, S(TAU * p)), 0, 0), step=3)
    for side in ('Left', 'Right'):
        k = arm_down(side)
        a.cycle(f'{side}Arm', 30, lambda p, k=k: (-10, -k * (105 + 12 * S(TAU * p)), 0), step=3)
        a.cycle(f'{side}ForeArm', 30, lambda p, k=k: (0, -k * 15 * S(TAU * p), 0), step=3)
        a.cycle(f'{side}UpLeg', 30, lambda p: (-20 * max(0, -S(TAU * p)), 0, 0), step=3)
        a.cycle(f'{side}Leg', 30, lambda p: (35 * max(0, -S(TAU * p)), 0, 0), step=3)
        a.cycle(f'{side}Foot', 30, lambda p: (-15 * max(0, -S(TAU * p)), 0, 0), step=3)
    extras(a, 15, 2)
    out.append(a.done())

    # Walk
    a = Anim(rig, 'Walk', 24)
    a.cycle('Hips', 24, lambda p: (0, 0, 0.015 * abs(S(TAU * p))), kind='move', step=3)
    a.cycle('Hips', 24, lambda p: (0, 4 * S(TAU * p), 5 * S(TAU * p)), step=3)
    a.cycle('Head', 24, lambda p: (0, -4 * S(TAU * p), -4 * S(TAU * p)), step=3)
    for side in ('Left', 'Right'):
        k = arm_down(side)
        a.cycle(f'{side}UpLeg', 24, lambda p, k=k: (-28 * k * S(TAU * p), 0, 0), step=3)
        a.cycle(f'{side}Leg', 24, lambda p, k=k: (25 * max(0, k * S(TAU * p + 1.4)), 0, 0), step=3)
        a.cycle(f'{side}Arm', 24, lambda p, k=k: (26 * k * S(TAU * p), k * 12, 0), step=3)
        a.cycle(f'{side}ForeArm', 24, lambda p, k=k: (-20 - 8 * k * S(TAU * p), 0, 0), step=3)
    extras(a, 12, 1.5)
    out.append(a.done())

    # Talk: nods and a hand gesture (upper body only)
    a = Anim(rig, 'Talk', 60)
    a.cycle('Head', 60, lambda p: (5 * S(TAU * p * 3), 6 * S(TAU * p), 0), step=4)
    a.cycle('Spine', 60, lambda p: (2 * S(TAU * p * 2), 0, 3 * S(TAU * p)), step=6)
    a.cycle('LeftArm', 60, lambda p: (-45 - 12 * S(TAU * p * 2), 0, 0), step=4)
    a.cycle('LeftForeArm', 60, lambda p: (-45 - 15 * S(TAU * p * 2 + 0.8), 0, 0), step=4)
    a.cycle('LeftHand', 60, lambda p: (0, -20 * S(TAU * p * 2 + 1.2), 0), step=4)
    a.cycle('RightArm', 60, lambda p: (-5, -14, 0), step=30)
    a.cycle('RightForeArm', 60, lambda p: (-20, 0, 0), step=30)
    extras(a, 60)
    out.append(a.done())

    # Sit: legs forward (hips stay; the game puts the Hips bone on the seat)
    a = Anim(rig, 'Sit', 2, loop=False)
    for f in (1, 3):
        for side in ('Left', 'Right'):
            k = arm_down(side)
            a.rot(f'{side}UpLeg', f, -85, k * -6, 0)
            a.rot(f'{side}Leg', f, 80, 0, 0)
            a.rot(f'{side}Foot', f, 0, 0, 0)
    out.append(a.done())

    if cid == 'daulet':
        # Row: pulling the oars (upper body; play with Sit). One stroke = 48 frames (1.6 s).
        a = Anim(rig, 'Row', 48)
        pull = lambda p: S(TAU * p)  # noqa: E731
        a.cycle('Spine', 48, lambda p: (14 * pull(p), 0, 0), step=4)
        a.cycle('Head', 48, lambda p: (-10 * pull(p), 0, 0), step=4)
        for side in ('Left', 'Right'):
            k = arm_down(side)
            a.cycle(f'{side}Arm', 48, lambda p, k=k: (-60 - 25 * pull(p), k * 28, 0), step=4)
            a.cycle(f'{side}ForeArm', 48, lambda p, k=k: (-25 + 25 * pull(p), k * 10, 0), step=4)
        out.append(a.done())
    if cid == 'alem':
        # Point: right arm points forward, excited bounce
        a = Anim(rig, 'Point', 40)
        a.cycle('RightArm', 40, lambda p: (-85 + 4 * S(TAU * p * 2), -30, 0), step=5)
        a.cycle('RightForeArm', 40, lambda p: (-5, 0, 0), step=20)
        a.cycle('RightHand', 40, lambda p: (0, 0, 0), step=20)
        a.cycle('LeftArm', 40, lambda p: (-10, -30 - 10 * S(TAU * p * 2), 0), step=5)
        a.cycle('LeftForeArm', 40, lambda p: (-50, 0, 0), step=20)
        a.cycle('Spine', 40, lambda p: (-4, 0, 6), step=20)
        a.cycle('Head', 40, lambda p: (-6 + 3 * S(TAU * p * 2), 0, 8), step=5)
        out.append(a.done())
        # Look: binoculars to the eyes, scanning left-right
        a = Anim(rig, 'Look', 90)
        for side in ('Left', 'Right'):
            k = arm_down(side)
            a.cycle(f'{side}Arm', 90, lambda p, k=k: (-70, k * 30, 0), step=15)
            a.cycle(f'{side}ForeArm', 90, lambda p, k=k: (-95, k * -30, 0), step=15)
        a.cycle('Head', 90, lambda p: (-6, 0, 30 * S(TAU * p)), step=6)
        a.cycle('Spine', 90, lambda p: (0, 0, 15 * S(TAU * p)), step=6)
        out.append(a.done())
    return out


# ------------------------------------------------------------------ export + previews
def export(ch):
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, ch.id + '.glb')
    bpy.ops.object.select_all(action='DESELECT')
    ch.rig.select_set(True)
    ch.body.select_set(True)
    bpy.context.view_layer.objects.active = ch.rig
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=False, export_yup=True,
                              export_animations=True, export_animation_mode='ACTIONS', export_force_sampling=True,
                              export_def_bones=False, export_reset_pose_bones=True, export_optimize_animation_size=True)
    tris = sum(len(p.vertices) - 2 for p in ch.body.data.polygons)
    print(f'[char] {ch.id}: {tris} tris, {len(ch.rig.data.bones)} bones, {os.path.getsize(path) // 1024} KB')


def make(cid):
    ch = CAST[cid]()
    ch.build()
    ch.acts = {}
    for a in make_anims(ch.rig, cid):
        clip = a.name.split('.')[0]
        a.name = clip if bpy.data.actions.get(clip) is None else f'{cid}|{clip}'
        ch.acts[clip] = a
    return ch


def reset():
    C._MATS.clear()
    C.reset_scene()
    bpy.context.scene.render.fps = FPS


def render_all(ids):
    """Every character in a row, several poses, one PNG each."""
    reset()
    chars = []
    for cid in ids:
        ch = make(cid)
        chars.append(ch)
    C.studio(water=False, bg='#cfe9f5')
    sc = bpy.context.scene
    sc.cycles.samples = 40
    bm = bmesh.new()
    bmesh.ops.create_circle(bm, cap_ends=True, segments=48, radius=8)
    C.mesh_from_bmesh('Floor', bm, C.material('floor', '#e8dcc0', rough=0.9))
    os.makedirs(RENDERS, exist_ok=True)
    gap = 0.62
    for i, ch in enumerate(chars):
        ch.rig.location.x = (i - (len(chars) - 1) / 2) * gap
    sc.render.resolution_x, sc.render.resolution_y = 1800, 700
    w = gap * len(chars)
    for clip, frame in (('Idle', 1), ('Wave', 11), ('Cheer', 8), ('Walk', 7), ('Sit', 1)):
        for ch in chars:
            ch.rig.animation_data.action = ch.acts.get(clip) or ch.acts['Idle']
        sc.frame_set(frame)
        C.render_view(os.path.join(RENDERS, f'blender_{clip.lower()}.png'), (0, -1.55 * w - 0.6, 1.0), (0, 0, 0.55), lens=50)
    # close-ups of faces
    for ch in chars:
        ch.rig.animation_data.action = ch.acts['Idle']
    sc.frame_set(1)
    sc.render.resolution_x, sc.render.resolution_y = 1800, 500
    C.render_view(os.path.join(RENDERS, 'blender_faces.png'), (0, -2.9, 0.95), (0, 0, 0.82), lens=50)
    if 'daulet' in ids and 'alem' in ids:
        for ch in chars:
            name = {'daulet': 'Row', 'alem': 'Point'}.get(ch.id, 'Idle')
            ch.rig.animation_data.action = ch.acts[name]
        sc.frame_set(13)
        C.render_view(os.path.join(RENDERS, 'blender_row_point.png'), (0, -1.55 * w - 0.6, 1.0), (0, 0, 0.55), lens=50)


def render_portraits(ids):
    """Head-and-shoulders portraits with a transparent background for the task cards (game/public/portraits)."""
    out = os.path.join(ROOT, '..', 'game', 'public', 'portraits')
    os.makedirs(out, exist_ok=True)
    for cid in ids:
        reset()
        ch = make(cid)
        C.studio(water=False)
        sc = bpy.context.scene
        sc.cycles.samples = 32
        sc.render.film_transparent = True
        sc.render.resolution_x = sc.render.resolution_y = 320
        ch.rig.animation_data.action = ch.acts['Idle']
        sc.frame_set(1)
        head = ch.rig.data.bones['Head'].head_local
        up, dist = {'akzhan': (0.27, 1.95), 'maksat': (0.15, 1.45), 'raccoon': (0.15, 1.5)}.get(cid, (0.2, 1.9))
        tgt = Vector((0, 0, head.z + up))
        C.render_view(os.path.join(out, cid + '.png'), (0.32 * dist / 1.9, -dist, tgt.z + 0.08), tuple(tgt), lens=70)


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    ids = list(CAST)
    if '--only' in argv:
        ids = argv[argv.index('--only') + 1].split(',')
    if '--no-export' not in argv:
        for cid in ids:
            reset()
            export(make(cid))
    if '--render' in argv:
        render_all(ids)
    if '--portraits' in argv:
        render_portraits(ids)


if __name__ == '__main__':
    main()
