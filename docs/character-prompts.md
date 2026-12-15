# Промпты для 3D-моделей героев «Капитан Дәулет»

Описания героев для нейросети, которая делает 3D-модель со скелетом (Meshy, Tripo, Rodin, Hunyuan3D и т. п.).
Промпты на английском: эти инструменты лучше всего понимают английский.
В каждом промпте сначала общий стиль, потом сам герой. Если инструмент принимает картинку, приложите образец из `art/renders/characters/`.

---

## 1. Общие требования (вставлять в каждый промпт или в поле «style»)

```
Cute chibi 3D character for a children's mobile game (ages 4-5), soft clay / vinyl toy look,
smooth rounded shapes, big head (about 40% of body height), short limbs, big glossy black eyes
with white highlights, pink blush cheeks, friendly open smile. Bright saturated colors,
simple clean materials, no tiny details, no text, no logos. Full body, standing in T-pose,
arms straight out to the sides, legs slightly apart, facing the camera, neutral background.
Game-ready, low-poly friendly, single mesh, clean topology.
```

## 2. Технические требования (настройки инструмента)

| Параметр | Значение |
|---|---|
| Поза | T-pose (руки в стороны) |
| Скелет | гуманоид (biped), шаблон **Mixamo**; у зверей тоже гуманоид: они ходят на двух ногах |
| Формат | **GLB** с текстурами (PBR или просто цвет), текстура 1024–2048 px |
| Полигоны | 10 000–30 000 треугольников на героя (игра идёт на телефоне) |
| Рост | Дәулет ≈ 1.2 м; Алем ≈ 1.05 м; Шебер-ата ≈ 1.35 м; звери ≈ 1.0 м (уши кролика выше) |
| Направление | лицом вперёд (+Z в glTF), стоит на «полу» (ступни на нуле) |
| Анимации | не обязательны: движения (машет, прыгает, гребёт, сидит, идёт) я перенесу на новый скелет сам. Если инструмент даёт ходьбу и бег, их тоже скачайте |

Названия файлов: `daulet.glb`, `alem.glb`, `sheber.glb`, `akzhan.glb`, `maksat.glb`, `raccoon.glb`.

---

## 3. Герои

### Дәулет — капитан (главный герой, мальчик 6–7 лет)
```
A cheerful Kazakh boy, about 6 years old, a young sea captain. Short black hair with a fringe,
light warm skin, round friendly face. White captain's peaked cap with a navy-blue band,
a black glossy visor and a small golden anchor badge in front. Bright yellow raincoat
(rain jacket) with a round collar and two navy-blue buttons, sleeves to the wrists.
Navy-blue shorts. Red-orange rubber boots. Happy, confident smile.
```

### Алем — младший брат, помощник (мальчик 4 года)
```
A small Kazakh boy, 4 years old, the captain's little brother, very curious and excited.
Black hair with one curl on the forehead, light warm skin, chubby cheeks.
Yellow round sun helmet / bucket hat with a wide blue brim and light-blue swimming goggles
pushed up on the hat. White and navy striped sailor shirt (telnyashka) with short sleeves,
bright orange life vest open in front with two small pockets. Toy black binoculars
hanging on a cord on his chest. Light-blue shorts, yellow rubber boots with brown soles.
Big open happy smile.
```

### Шебер-ата — дедушка-мастер (хозяин мастерской)
```
A kind old Kazakh grandfather, a boat craftsman. Big fluffy white beard and moustache,
bushy white eyebrows, small round golden glasses, rosy cheeks, warm gentle smile.
White Kazakh skullcap (taqiya) with a colorful traditional ornament band
(red, green, yellow, blue diamonds). Light-blue shirt with rolled cuffs, blue denim work apron
with straps, a front pocket and a silver wrench in it. Brown trousers, brown leather boots.
Slightly round tummy, sturdy and friendly.
```

### Ақжан — крольчиха (жительница Морковного острова)
```
A cute white bunny girl standing upright like a child. Long tall ears with pink insides,
big black glossy eyes with eyelashes, small pink nose, two little front teeth, pink cheeks.
Red dress with white polka dots and a white round collar (Peter Pan collar),
short puffy sleeves. White furry arms and legs, white fluffy feet.
Holding a small wicker basket with three orange carrots in her right hand,
the basket firmly attached to the hand.
```

### Мақсат — обезьянка (житель Бананового острова)
```
A cute little brown monkey boy standing upright. Round head with a light beige heart-shaped
face, big round brown ears with beige insides, big shiny eyes, happy open smile.
Yellow T-shirt with a small banana pattern, blue shorts. Brown furry arms with beige hands,
beige feet. A long thin curled tail coming out from the back of the shorts.
```

### Тапқыр — енотик (помощник Шебер-аты в мастерской)
```
A cute little raccoon boy standing upright, a workshop helper. Grey fur, white muzzle,
dark grey "mask" around the eyes, black nose, pointy grey ears with dark insides,
big shiny eyes, friendly smile. Small yellow baseball cap. Orange work overalls (dungarees)
with straps, a chest pocket and a small yellow patch on the knee, a silver wrench in a side pocket.
Grey arms, dark grey little hands and feet. Big fluffy tail with grey and dark grey rings.
```

### Бабушка Ақжан (по желанию, вторая крольчиха)
```
A cute elderly white bunny grandmother standing upright. Long ears, small round glasses,
kind smile, pink cheeks. Light-purple headscarf tied under the chin, long green dress
with a white apron, a small knitted shawl on the shoulders. White fluffy feet.
```

---

## 4. Что делать с готовыми файлами

1. Скачайте GLB каждого героя со скелетом.
2. Пришлите мне или положите в `art/models/characters/incoming/`.
3. Я проверю размер и направление и перенесу на новые модели наши движения: стоит, машет, прыгает, идёт, говорит, сидит, гребёт, показывает рукой, смотрит в бинокль.
4. Затем заменю модели в `game/public/models/characters/` и портреты для карточек заданий.
