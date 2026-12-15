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

## Порт и мастерская

`blender/port.py` строит набор деталей порта — каждая в отдельном файле `models/port/*.glb`, из них в игре собираются разные порты.
Земля и вода — на высоте 0, верх настила причала — на высоте 1.0.

| Деталь | Что это |
|---|---|
| `pier_straight` | Пролёт причала 4 м (можно ставить подряд) |
| `pier_end` | Площадка в конце причала: тумбы, лесенка к воде, шины, фонарь |
| `house_yellow` / `house_blue` / `house_white` | Домики со ставнями, цветами и трубой |
| `shop` | Лавка с полосатым навесом и фруктами |
| `task_board` | Доска заданий с карточками-картинками и колокольчиком |
| `workshop` | Мастерская снаружи: красный эллинг, ворота к воде (+X), стапель-рельсы в воду |
| `workshop_interior` | Мастерская внутри: стапель с узлом `BoatAnchor` (место для лодки игрока), инструменты, банки краски, стол улучшений |
| `lamp_post`, `barrel`, `crate`, `rope_coil`, `bollard` | Мелкие предметы |

```bash
blender -b -P art/blender/port.py -- --render   # renders/port_preview.png, workshop_exterior.png, workshop_interior.png
```

Окна домов (`window_glow`) и фонари (`lantern_glass`) в игре светятся ночью.
