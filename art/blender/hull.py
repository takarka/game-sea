"""Parametric decked hull used by the bigger boats. Bow points +X, waterline at z=0."""
import math
import bmesh
from mathutils import Vector
import common as C


class Hull:
    def __init__(self, length, beam, depth, draft, peak=0.42, stern_beam=0.75, bow_rise=0.25,
                 stern_rise=0.05, keel_rise=0.35, round_bottom=0.62, boxy=1.0, bow_pow=2.3, camber=0.04):
        self.L, self.B, self.D, self.T = length, beam, depth, draft
        self.peak, self.sb, self.bow_rise, self.stern_rise = peak, stern_beam, bow_rise, stern_rise
        self.keel_rise, self.rb, self.boxy, self.bow_pow, self.camber = keel_rise, round_bottom, boxy, bow_pow, camber

    def params(self, t):
        """t: 0 transom .. 1 stem -> (half beam, keel z, sheer z)."""
        if t < self.peak:
            u = (self.peak - t) / self.peak
            beam = self.B * (1 - (1 - self.sb) * u ** 2)
            keel = 0.06 * self.D * u ** 2
            sheer = self.D + self.stern_rise * self.D * u ** 2
        else:
            s = (t - self.peak) / (1 - self.peak)
            beam = max(self.B * max(1 - s ** self.bow_pow, 0.0) ** 0.6, 0.01 * self.B)
            keel = self.keel_rise * self.D * s ** 2.4
            sheer = self.D + self.bow_rise * self.D * s ** 2.2
        return beam, keel - self.T, sheer - self.T

    def x(self, t):
        return -self.L / 2 + t * self.L

    def point(self, t, v):
        beam, keel, sheer = self.params(t)
        th = v * math.pi / 2
        s = math.sin(th)
        y = beam * math.copysign(abs(s) ** self.boxy, s)
        z = keel + (sheer - keel) * (1 - math.cos(th)) ** self.rb
        return Vector((self.x(t), y, z))

    def deck_z(self, t, y=0.0):
        beam, _, sheer = self.params(t)
        f = 1 - (y / max(beam, 1e-4)) ** 2 if beam > 1e-4 else 0
        return sheer + self.camber * self.B * max(f, 0)

    def halfwidth_at(self, t, z):
        best = 0.0
        for k in range(160):
            p = self.point(t, k / 159)
            if p.z <= z:
                best = p.y
        return best

    def build(self, name, paint, bottom, stripe, deck, transom=None, stations=30, sect=19, deck_cols=9, stripe_h=0.07):
        bm = bmesh.new()
        grid = []
        for i in range(stations):
            t = i / (stations - 1)
            grid.append([bm.verts.new(self.point(t, -1 + 2 * j / (sect - 1))) for j in range(sect)])
        for i in range(stations - 1):
            for j in range(sect - 1):
                bm.faces.new((grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]))
        # deck: rows across from port gunwale to starboard gunwale
        drows = []
        for i in range(stations):
            t = i / (stations - 1)
            row = [grid[i][-1]]
            beam = self.params(t)[0]
            for k in range(1, deck_cols - 1):
                y = beam * (1 - 2 * k / (deck_cols - 1))
                row.append(bm.verts.new((self.x(t), y, self.deck_z(t, y))))
            row.append(grid[i][0])
            drows.append(row)
        deck_faces = []
        for i in range(stations - 1):
            for k in range(deck_cols - 1):
                deck_faces.append(bm.faces.new((drows[i][k], drows[i][k + 1], drows[i + 1][k + 1], drows[i + 1][k])))
        tr = bm.faces.new(list(grid[0]) + list(drows[0][1:-1]))
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=self.L * 0.0015)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        obj = C.mesh_from_bmesh(name, bm, smooth=True)
        mats = [paint, bottom, stripe, deck, transom or paint]
        for m in mats:
            obj.data.materials.append(m)
        for p in obj.data.polygons:
            c, n = p.center, p.normal
            if n.z > 0.55 and c.z > self.D - self.T - 0.02 * self.D:
                p.material_index = 3
            elif c.x < -self.L / 2 + 0.02 * self.L and n.x < -0.6:
                p.material_index = 4
            elif c.z < -0.01:
                p.material_index = 1
            elif c.z < stripe_h:
                p.material_index = 2
            else:
                p.material_index = 0
        return obj

    def gunwale(self, name, mat, radius, root, lift=0.0, inset=0.0):
        objs = []
        for side in (-1, 1):
            pts = [self.point(i / 48, side) + Vector((0, -side * inset, lift)) for i in range(49)]
            o = C.tube_along(f'{name}_{side}', pts, radius, mat)
            o.parent = root
            objs.append(o)
        return objs


def railing(name, pts, height, mat, root, spacing=0.6, r=0.025):
    """Posts along a polyline with a top rail and a middle rail."""
    total = 0.0
    segs = list(zip(pts[:-1], pts[1:]))
    posts = []
    for a, b in segs:
        d = (b - a).length
        n = max(1, int(d / spacing))
        for k in range(n):
            posts.append(a.lerp(b, k / n))
        total += d
    posts.append(pts[-1])
    for k, p in enumerate(posts):
        C.cylinder(f'{name}Post{k}', r, r, height, (p.x, p.y, p.z + height / 2), mat, segs=6).parent = root
    top = [Vector((p.x, p.y, p.z + height)) for p in pts]
    mid = [Vector((p.x, p.y, p.z + height * 0.5)) for p in pts]
    C.tube_along(name + 'Top', top, r * 1.2, mat).parent = root
    C.tube_along(name + 'Mid', mid, r * 0.8, mat).parent = root


def window(name, loc, size, glass, frame, root, normal_axis='y', rot=(0, 0, 0)):
    w, h = size
    if normal_axis == 'y':
        C.box(name + 'Frame', (w + 0.06, 0.04, h + 0.06), loc, frame, bevel=0.01, rot=rot).parent = root
        C.box(name, (w, 0.06, h), loc, glass, rot=rot).parent = root
    else:
        C.box(name + 'Frame', (0.04, w + 0.06, h + 0.06), loc, frame, bevel=0.01, rot=rot).parent = root
        C.box(name, (0.06, w, h), loc, glass, rot=rot).parent = root


def porthole(name, loc, r, glass, ring, root, side=1):
    C.torus(name + 'Ring', r, r * 0.22, loc, ring, rot=(math.pi / 2, 0, 0), major=12, minor=6).parent = root
    C.cylinder(name, r, r, 0.03, loc, glass, segs=12, rot=(math.pi / 2, 0, 0)).parent = root
