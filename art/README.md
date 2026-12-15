# Графика «Капитан Дәулет»

Модели строятся Python-скриптами в Blender 4.2 LTS (без интерфейса) и экспортируются в GLB для Three.js.
Общие правила: нос лодки по оси +X, ватерлиния на высоте 0, единица — метр.

| Скрипт | Что строит | Модель |
|---|---|---|
| `blender/boat_rowboat.py` | Лодка 1: вёсельная шлюпка | `models/boat_rowboat.glb` |
| `blender/boats.py sail` | Лодка 2: парусная | `models/boat_sailboat.glb` |
| `blender/boats.py motor` | Лодка 3: моторная | `models/boat_motorboat.glb` |
| `blender/boats.py steamer` | Лодка 4: колёсный пароход | `models/boat_steamer.glb` |
| `blender/boats.py ship` | Лодка 5: большой корабль | `models/boat_ship.glb` |
| `blender/lineup.py` | Все лодки рядом (картинка) | `renders/lineup.png` |

```bash
blender -b -P art/blender/boat_rowboat.py -- --render
blender -b -P art/blender/boats.py -- all --render
blender -b -P art/blender/lineup.py
```

Общие помощники — `blender/common.py` (материалы, примитивы, рендер), корпус с палубой — `blender/hull.py`.
Именованные узлы для анимации в игре: `Oars`/`Oar_±1` (вёсла), `Propeller`, `PaddleWheel_±1`, `Smoke`, `Radar`, `Crane`.
