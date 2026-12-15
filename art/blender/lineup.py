"""Renders all five boats side by side, small to big (the upgrade path)."""
import os
import sys
import bpy
sys.path.insert(0, os.path.dirname(__file__))
import common as C  # noqa: E402
import boat_rowboat  # noqa: E402
import boats  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
C.reset_scene()
row = bpy.data.objects.new('Rowboat', None)
C.link(row)
boat_rowboat.build(row)
row.location = (5.2, 0, 0)
for key, (x, y) in (('sail', (2.4, -3.4)), ('motor', (2.6, -7.4)), ('steamer', (0.4, -12.6)), ('ship', (-2.4, -21.0))):
    boats.build_one(key, (x, y, 0))
C.studio(bg='#d6ecf6')
bpy.context.scene.render.resolution_x, bpy.context.scene.render.resolution_y = 1600, 800
C.render_view(os.path.join(ROOT, 'renders', 'lineup.png'), (24, 13, 9.5), (0.5, -10.5, 1.6), lens=34)
