# Персонажи для Meshy — «Капитан Дәулет»

Готовые промпты и настройки, чтобы сделать персонажей в Meshy (тариф Pro).
Промпты — на английском: Meshy лучше всего понимает английский.

---

## 1. Как работать (порядок шагов)

Для каждого персонажа:

1. **Картинка-концепт.** В Meshy открыть *Text to Image*, вставить промпт «Концепт» из раздела 4, сделать 4 варианта и выбрать самый милый.
   Если ни один не нравится — поменять 1–2 слова и сделать ещё раз. Не принимать картинку, где у героя что-то странное с руками или лицом: в 3D это станет хуже.
2. **3D из картинки.** Выбранную картинку отправить в *Image to 3D* с настройками из раздела 2.
3. **Проверка.** Покрутить модель и сверить со списком из раздела 6. Если плохо — сделать ещё раз (*Retry*), а не чинить сразу.
4. **Риг и анимации** (только для героев, которые стоят на двух ногах): *Rigging* → выбрать анимации из раздела 5.
5. **Скачать GLB** и положить в `art/meshy_raw/<имя>.glb`. Дальше я чищу модель в Blender (раздел 7).

Запасной путь, если картинка не получается: сразу *Text to 3D* с промптом «3D» из раздела 4.

---

## 2. Настройки Meshy

| Настройка | Значение | Зачем |
|---|---|---|
| Art style / стиль | Stylized / Cartoon (не Realistic) | Мультяшный вид и более чистая сетка |
| Pose | **A-Pose** — для Дәулета, Шебер-аты, енота и жителей на двух ногах; **без позы** — для Көбіка и морских зверей | Чтобы риг лёг правильно |
| Topology | Quad (четырёхугольники) | Проще править в Blender |
| Target polycount | 10–15 тыс. для героев, 5–8 тыс. для жителей | Чтобы игра шла на телефоне |
| Texture | Включить PBR. Можно 2K — в Blender я уменьшу до 1K | |
| Symmetry | On | Ровное лицо и одежда |
| Формат | GLB | Сразу для Three.js |

Позу надёжнее задавать переключателем Pose, а не только словами в промпте. В промптах ниже слово «A-pose» тоже есть — для подстраховки.

---

## 3. Общая «подпись стиля»

Эта строка добавляется в конец **каждого** промпта-концепта, чтобы все герои были из одного мира (как наши лодки и порт):

```
stylized 3D game character, chunky rounded shapes, big head, short limbs, soft hand-painted look, warm saturated colors, clean simple forms, cozy fishing-village mood like Dredge but bright and friendly for kids, full body, front view, plain light background, no text
```

**Негативный промпт** (если есть поле Negative prompt):

```
realistic, scary, creepy, sharp teeth, weapons, blood, dark, horror, thin limbs, tiny eyes, extra fingers, extra limbs, text, logo, watermark, cluttered background
```

Наша палитра (уже есть в лодках и порту): тёмно-синий `#23304d`, кремовый `#fbf6ec`, красно-коралловый `#e0553c`, жёлтый плащ `#ffc23d`, бирюзовая вода `#3fb7c4`, дерево `#c9935a`.

---

## 4. Персонажи и промпты

### 4.1 Капитан Дәулет — главный герой (обязательно)

Мальчик лет 6–7, весёлый, смелый. Жёлтый рыбацкий плащ (как в тесте стиля), тёмно-синяя капитанская фуражка. На ленте фуражки — маленький казахский орнамент «қошқар мүйіз» (бараньи рога). Тёмные волосы, карие глаза, румяные щёки.

**Концепт:**
```
cheerful Kazakh boy captain, about 6 years old, round friendly face, rosy cheeks, big dark brown eyes, short black hair, navy blue captain cap with a small golden Kazakh koshkar-muyiz ornament on the band, bright yellow fisherman raincoat with big buttons, navy shorts, red rubber boots, small rope belt with a brass whistle, standing in A-pose, smiling
```
**3D (запасной путь):**
```
stylized cartoon Kazakh boy captain, big head, yellow raincoat, navy captain cap with gold ornament, red rubber boots, A-pose, game-ready character
```
**Варианты цвета** (ребёнок сам выбирает цвет шапки и куртки): **не** генерировать заново. Я сделаю их в Blender перекраской одной модели.

---

### 4.2 Көбік — каспийский тюленёнок, помощник (обязательно)

Белый пушистый детёныш тюленя, как морская пена. Огромные чёрные глаза, короткие ласты. Оранжевый шарфик (как в тесте стиля), иногда пускает пузыри.

**Концепт:**
```
adorable baby Caspian seal pup, fluffy white fur like sea foam, chubby round body, huge shiny black eyes, tiny black nose, small whiskers, short flippers, cozy orange knitted scarf around the neck, lying on its belly and looking up happily, side three-quarter view
```
**3D:**
```
stylized cartoon baby seal pup, round fluffy white body, big black eyes, orange knitted scarf, lying on belly, game-ready
```
Без позы A-pose. Двигать его буду сам в Blender простыми костями: кивок, хлопок ластами, нырок.

---

### 4.3 Шебер-ата — морж, мастер (обязательно)

Добрый дедушка-морж, стоит на задних ластах как человек. Белые усы и большие кремовые бивни (короткие, закруглённые, совсем не страшные). Маленькие круглые очки. Синий рабочий фартук с карманами, из кармана торчит гаечный ключ. На голове — тюбетейка-тақия с орнаментом.

**Концепт:**
```
kind old walrus craftsman grandpa standing upright like a person, plump round body, warm brown skin, big bushy white mustache, short rounded cream tusks, small round glasses on the nose, embroidered Kazakh skullcap taqiya with ornament, navy blue work apron with pockets and a wrench sticking out, rolled up sleeves, holding a wooden mallet, gentle smile, A-pose
```
**3D:**
```
stylized cartoon walrus grandpa mechanic, standing upright, white mustache, short round tusks, small glasses, embroidered skullcap, navy apron, A-pose, game-ready
```

---

### 4.4 Енот-помощник Шебер-аты

**Концепт:**
```
small cheerful raccoon apprentice mechanic standing upright, fluffy striped tail, black eye mask, orange overalls with a patch, yellow cap worn backwards, holding a paint brush, A-pose
```

---

### 4.5 Ақжан — кролик (первая жительница, даёт задания)

**Концепт:**
```
cute white bunny girl villager standing upright, long soft ears with pink inside, big eyes, red polka-dot dress, small straw basket with carrots, A-pose, friendly smile
```

---

### 4.6 Остальные жители (для MVP хватит 3–4)

К каждому промпту добавляйте ещё `standing upright, A-pose`.

| Житель | Промпт-концепт |
|---|---|
| Панда | `chubby friendly panda villager, green bamboo hat, round belly, holding a parcel box` |
| Черепаха | `old wise sea turtle granny villager, standing upright, flowery shell, tiny reading glasses, knitted shawl` |
| Пингвин | `small penguin postman, blue postman cap, satchel bag with letters` |
| Обезьянка | `playful little monkey villager, banana-yellow t-shirt, long curly tail, waving` |
| Белый медведь | `big gentle polar bear fisherman, knitted blue sweater, red scarf, holding a fishing rod` |

---

### 4.7 Морские жители (не обязательно для Meshy)

Дельфина, кита, рыбок и крабов я могу сделать сам в Blender — у них простые формы, и их нужно анимировать по-своему. Если всё же через Meshy, то без позы:

```
stylized cartoon dolphin, smooth rounded shapes, friendly smile, light blue-grey, game-ready
stylized cartoon blue whale, very round, happy eyes, game-ready
stylized cartoon red crab, big friendly eyes on stalks, round claws, game-ready
```

---

## 5. Анимации из Meshy (после рига)

Только для героев на двух ногах. Берём короткие, понятные детям:

| Герой | Анимации |
|---|---|
| Дәулет | Idle (стоит), Walk, Wave (машет), Cheer/Jump (радость), Point (показывает) |
| Шебер-ата | Idle, Wave, Hammer/Work (стучит молотком), Clap/Cheer |
| Жители | Idle, Wave, Jump/Cheer |

Көбіка и морских зверей анимирую в Blender.

---

## 6. Проверка модели перед скачиванием

- [ ] Лицо симметричное, глаза не «поплыли».
- [ ] У Дәулета 4–5 пальцев, руки не слиплись с телом (иначе риг сломается).
- [ ] Нет лишних кусков, дыр и «грязи» на текстуре.
- [ ] Узнаётся издалека: силуэт простой, цвета яркие.
- [ ] Ничего страшного: у моржа бивни короткие и закруглённые.

---

## 7. Что сделаю я после скачивания (Blender)

1. Масштаб и ориентация: Дәулет — 1.0 м (сидит в шлюпке), Шебер-ата — 1.4 м, Көбік — 0.6 м в длину. Лицом по +X, как лодки.
2. Уменьшу сетку до нужного числа треугольников и текстуру до 1K. Цвет подтяну к нашей палитре.
3. Варианты цвета для Дәулета (шапка, куртка) — перекраской.
4. Для Көбіка — простые кости и 4 анимации: плавает, выныривает, хлопает ластами, пускает пузыри.
5. Посадка Дәулета в каждую из 5 лодок (поза «сидит», узел `CaptainSeat`).
6. Экспорт в `art/models/characters/*.glb` и проверка в сцене теста стиля.

---

## 8. Расход кредитов (примерно)

| Что | Генераций |
|---|---|
| Концепты: 3 главных героя × 2–3 попытки | ~10 |
| 3D из картинки: 3 героя × 2 попытки | ~6 |
| Риг + анимации: Дәулет, Шебер-ата | 2 |
| Енот, Ақжан, 3 жителя: концепт + 3D | ~12 |

Тарифа Pro на 1 месяц хватает с большим запасом. Делать в таком порядке: **Дәулет → Көбік → Шебер-ата → Ақжан → остальные.**

---

## 9. Сделано в Tripo3D (15.12.2026)

Сценарий изменён: вместо тюленёнка Көбіка — младший братишка Дәулета **Алем** (человек), Шебер-ата — тоже человек (дедушка-мастер).
Разделы 4.2–4.3 выше (тюлень и морж) устарели и оставлены для истории.

Персонажи сделаны в Tripo через MCP (HD v3.1, Text to 3D). Превью: `art/renders/characters/`, старые варианты — в `old/`.

| Герой | Промпт (начало) | Статус |
|---|---|---|
| Дәулет | «cheerful Kazakh boy sea captain…» | ✅ готов, есть версия со скелетом (biped) |
| Алем | «cute little Kazakh boy, about 4 years old, younger brother…» | ✅ готов |
| Шебер-ата | «kind old Kazakh grandpa craftsman and boat builder…» | ✅ готов |

Отклонены: Дәулет вариант 1 (свисток во рту, зелёный отлив), Көбік и морж Шебер-ата (сценарий изменён).
На текущем тарифе через MCP недоступны экспорт моделей и Smart Mesh; анимация через MCP не успела к сроку на сервере.
GLB нужно скачать вручную из Tripo Studio в `art/meshy_raw/`, а дальше — чистка в Blender (раздел 7).

## 10. Звери из Meshy AI (кролик, обезьянка, енот)

Сделаны в Meshy: сначала картинка-концепт, затем 3D (meshy-t2.5 + текстура meshy-n1, T-поза). Всем трём сделан скелет (biped, Mixamo).
Превью: `art/renders/characters/*_meshy.png`.

| Герой | 3D-модель (task id) | Со скелетом (task id) |
|---|---|---|
| Кролик Ақжан | 01a27aa5-5aca-75b5-a544-f16c0a732283 | 01a27ab2-cac9-712b-901d-ffd1b5cf3e70 |
| Обезьянка Мақсат | 01a27aa7-f51c-7729-bf4f-8cc133148577 | 01a27ab5-b54f-71e8-9f2e-16fdb3668324 |
| Енот | 01a27aa9-0d1e-76ad-85ce-310c97b208eb | 01a27ab9-bc19-7600-9030-6d07a4216969 |

Скачивание через API на бесплатном тарифе закрыто («Please upgrade plan to download models»).
Скачать GLB со скелетом можно вручную на meshy.ai, раздел Assets → нужная модель (Rigging) → Download → GLB.
В игру файлы кладутся в `game/public/models/characters/` (`akzhan.glb`, `maksat.glb`, `raccoon.glb`).
У кролика корзинка висит отдельно возле ноги — поправить в Blender.

## 11. Итог: герои сделаны в Blender

Скачивание моделей в Tripo и Meshy на бесплатных тарифах закрыто, поэтому всех героев сделали бесплатно в Blender: `art/blender/characters.py`.
Картинки из Tripo и Meshy использованы как образцы.
Готовые модели лежат в `art/models/characters/*.glb`, превью — в `art/renders/characters/blender_*.png`.
