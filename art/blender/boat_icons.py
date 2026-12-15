"""Transparent preview pictures of the boats for the workshop cards: game/public/boats/<id>.png
Run: blender -b -P art/blender/boat_icons.py"""
import math
import os
import sys
import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(__file__))
import common as C  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
OUT = os.path.join(ROOT, '..', 'game', 'public', 'boats')
os.makedirs(OUT, exist_ok=True)
for bid in ('rowboat', 'sailboat', 'motorboat', 'steamer', 'ship'):
    C.reset_scene(); C._MATS.clear()
    bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, '..', 'game', 'public', 'models', f'boat_{bid}.glb'))
    C.studio(water=False)
    sc = bpy.context.scene
    sc.cycles.samples = 40
    sc.render.film_transparent = True
    sc.render.resolution_x, sc.render.resolution_y = 640, 400
    pts = [o.matrix_world @ Vector(c) for o in bpy.data.objects if o.type == 'MESH' for c in o.bound_box]
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    c = (lo + hi) / 2
    size = (hi - lo).length
    # glTF import is Y-up converted to Z-up by Blender; bow is +X
    cam = c + Vector((size * 0.85, -size * 1.45, size * 0.85))
    C.render_view(os.path.join(OUT, bid + '.png'), tuple(cam), tuple(c + Vector((0, 0, (hi.z - lo.z) * 0.05))), lens=50)
