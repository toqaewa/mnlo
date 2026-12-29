# Мило · кардио и шесть новых растяжек

Владелица проекта подтвердила согласование с тренером дозировок А и B, отдыха, кардио, шести новых растяжек и их иллюстраций для v2.1.0. Имя проверяющего не указано по просьбе владелицы.

## Правила вариантов А и B

Новые планы используют [каталог из 63 упражнений](../catalog/exercises.json). Сохранённые ранее планы сохраняют свои дозировки.

В [варианте А](../src/domain/workout-engine/workout-phases.ts) 15 многосуставных силовых упражнений получают два подхода. У остальных упражнений с повторениями остаётся один. Время отдыха учитывается между подходами. Таймер занимает одно место без подходов.

В таблице указаны максимумы в порядке «все упражнения / из них в основной части / все подходы». Общие лимиты включают разминку и заминку.

| Длительность | Обычный план | Полегче | Упражнений в заминке |
| --- | --- | --- | ---: |
| 30 мин | 13 / 7 / 14 | 12 / 6 / 12 | 4 |
| 45 мин | 15 / 9 / 17 | 13 / 7 / 14 | 4 |
| 60 мин | 17 / 11 / 20 | 15 / 9 / 16 | 4 |
| 90 мин | 18 / 12 / 22 | 16 / 10 / 18 | 6 |

В предпросмотре сравни счётчики с таблицей. Через «Изменить ответы» выбери «Хочется полегче». Сверь разминку, заминку и таймер кардио в обоих планах. Для проверки новых иллюстраций открой «Техника» или перейди к нужной растяжке в плеере.

### Вариант B для 90 минут

Генератор сначала собирает план по варианту А, затем меняет только таймеры. Для других длительностей остаётся вариант А.

- На разминке кардио длится до 8 минут. Подготовительное движение и переход на тренажёр входят в общий лимит 10 минут.
- Отдых между силовыми подходами увеличивается до 120 секунд, пока силовые упражнения и мобильность в основной части укладываются в 36 минут. Для общих упражнений в обоих режимах пауза одинакова.
- В обычном плане при силовой части от 35 минут таймер второго тренажёра составляет 35 минут, от 30 до 35 минут — 30 минут. В силовое время входят подходы, отдых и переходы. Мобильность учитывается отдельно. Вся основная часть вместе с переходом на тренажёр должна уложиться в 72 минуты.
- При короткой силовой части или в режиме «Полегче» действует исходный таймер до 20 минут. При отсутствии второго доступного тренажёра или выборе только мобильности дополнительного кардио нет.
- Проверь замену тренажёра в обоих блоках. Время на карточке должно сохраниться. Заминка и объём упражнений остаются прежними.

## Кардио

| Время на тренировку | В разминке | После силовых | Дополнительный блок с переходом | Движение за оба блока |
| --- | ---: | ---: | ---: | ---: |
| 30 мин | 3 мин | — | — | 3 мин |
| 45 мин | 3 мин | 5 мин | 5 мин 45 с | 8 мин |
| 60 мин | 3 мин | 15 мин | 15 мин 45 с | 18 мин |
| 90 мин · B | до 8 мин | 30 или 35 мин | 30 мин 45 с или 35 мин 45 с | до 43 мин |
| 90 мин · Полегче | до 8 мин | до 20 мин | до 20 мин 45 с | до 28 мин |

Время активного кардио исключает переходы. Для тренажёра в разминке 45 секунд перехода уже входят в её бюджет. В основном блоке такой переход учитывается один раз, только если добавлен тренажёр.

Дополнения к [правилам генератора](WORKOUT_ENGINE.md) для кардио действуют во всех новых планах.

- Для силовых и смешанных тренировок поставить дополнительное кардио после силовых, перед мобильностью и заминкой. При выборе только мобильности пропустить дополнительный блок.
- Выбрать другой доступный тренажёр с учётом исключений. Считать его как одно упражнение без подходов. Не вытеснять последнюю карточку выбранной цели.
- Сначала подобрать общий таймер варианта А, который помещается в оба плана. Проверять по убыванию 20, 15 и 5 минут в пределах максимума для выбранной длительности. Если блок длиннее силовой части или не увеличивает длительность обычного плана, попробовать более короткий таймер. При отсутствии подходящей дозировки пропустить блок. Для 90 минут применить правила варианта B после этого шага.
- Отдельно проверить время на настройку, плавное замедление и остановку. При замене повторно проверить длительность и доступность тренажёра. Таймеры 10 и 25 минут в выбранный вариант не входят.

| Таймеры согласованы | Разминка до 8 мин | 5 мин | 15 мин | 20 мин | 30 мин | 35 мин | Что проверить |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Ходьба на дорожке | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | Клипса, начало движения, замедление и остановка полотна |
| Эллипс | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | Опора на рукояти, ход педалей и остановка |
| Велотренажёр сидя | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | Настройка седла, фиксация стоп и остановка педалей |

## Утверждённые иллюстрации

Одна статическая поза на упражнение. Время в карточке включает смену стороны. Переход к упражнению учитывается отдельно. Все шесть карточек и их изображения утверждены.

| Карточка | Проверить на иллюстрации | Таймер | Переход |
| --- | --- | ---: | ---: |
| [Растяжка верха спины стоя](../public/exercises/standing-upper-back-stretch.webp) | Пальцы в замке, ладони от себя, обе стопы на полу. | 20 с | 20 с |
| [Растяжка плеча перед грудью](../public/exercises/cross-body-shoulder-stretch.webp) | Левая кисть поддерживает правое плечо выше локтя. Корпус направлен вперёд. | 50 с | 20 с |
| [Растяжка трицепса стоя](../public/exercises/overhead-triceps-stretch.webp) | Левая кисть касается правого локтя, правая кисть за головой. Проверить положение спины. | 50 с | 20 с |
| [Растяжка ягодиц лёжа](../public/exercises/supine-glute-stretch.webp) | Правая голень поперёк левого бедра, захват сзади бедра. Голова и таз на коврике. | 50 с | 30 с |
| [Растяжка передней поверхности бедра лёжа](../public/exercises/side-lying-quad-stretch.webp) | Опора на правый бок. Левая рука держит левую стопу, колени рядом. | 60 с | 30 с |
| [Растяжка внутренней поверхности бёдер сидя](../public/exercises/seated-inner-thigh-stretch.webp) | Подошвы вместе, руки на стопах, спина прямая. Нет давления руками на колени. | 20 с | 30 с |

## Манифест и промпты

Встроенный ImageGen. Общая часть промпта применяется к каждому заданию. Для правок использован результат предыдущего запроса. Для каждой позы сохранены исходный PNG и WebP 768 × 768.

~~~text
Use case: scientific-educational. Create ONE square 1:1 full-body instructional still for the MNLO exercise catalog. The reference is for character and art direction only. Depict this same original middle-aged woman around 50 with gentle expression, low brown ponytail with gray streaks, dusty lavender short-sleeve crew neck T-shirt, matte plum leggings and off-white lace-up trainers. Preserve the reference's natural adult proportions and soft, realistic editorial illustration with subtle shading, warm plain ivory #F8F5F0 background, faint contact shadows. Replace the reference pose completely with the static hold described below. Center one complete person as large as possible with 5% clear margin beyond all edges. Exactly two arms, two legs, natural hands. No cropped extremities, extra poses, text, arrows, lines, numbers, border, watermark, furniture, wall or gym details.
~~~

### Растяжка верха спины стоя

![Женщина стоит на слегка согнутых ногах и вытягивает сцепленные руки перед собой ладонями вперёд.](../public/exercises/standing-upper-back-stretch.webp)

- ID `standing-upper-back-stretch` · [PNG](illustration-drafts/stretching-01/standing-upper-back-stretch.png) · [WebP](../public/exercises/standing-upper-back-stretch.webp)
- Статус `approved` · Проверяющий — тренер, без указания имени
- [University of Pittsburgh · Back stretch](https://www12.edc.gsph.pitt.edu/DPSCDOCS/stretchingpacket-1.pdf#page=7) · [Образ героини](../public/exercises/wall-calf-stretch.webp)

~~~text
Standing upper-back stretch, no equipment. View from a front three-quarter angle nearly side-on, woman facing image right. Both feet parallel shoulder width apart, soles on floor, knees slightly soft, trunk upright. BOTH arms reach straight forward horizontally at chest level away from torso, shoulder blades gently spread. Fingers of the two hands INTERLACED, hands turned together so both PALMS PRESS OUTWARD AWAY FROM THE CHEST, pushing an imaginary surface in front of her. Show the joined hands and the extended elbows clearly. Relaxed neck, level gaze.
~~~

Правка

~~~text
Make a new illustration of this same standing upper back stretch. Turn the camera around to a FRONT three quarter view, 35 degrees from directly facing her, to show us the woman's palms facing the camera, with just enough angle to see her arms are straight. Her two arms are extended straight forward at mid chest level. Essential detail: the fingers of her two hands are interwoven horizontally in a single wide, flat two-handed stretch, the palms side by side, palms facing forward towards viewer like pressing a window, both thumbs pointing down, each finger threading into the gaps between the fingers of the other hand. Relaxed stance, very slight bend in knees. Preserve the likeness of this exact adult woman, clothing, shown head to toe, cream background, square canvas, realistic anatomy. No objects, panels, arrows or text.
~~~

### Растяжка плеча перед грудью

![Женщина стоит, правая рука вытянута влево перед грудью, левая поддерживает её выше локтя.](../public/exercises/cross-body-shoulder-stretch.webp)

- ID `cross-body-shoulder-stretch` · [PNG](illustration-drafts/stretching-01/cross-body-shoulder-stretch.png) · [WebP](../public/exercises/cross-body-shoulder-stretch.webp)
- Статус `approved` · Проверяющий — тренер, без указания имени
- [University of Pittsburgh · Shoulder stretch](https://www12.edc.gsph.pitt.edu/DPSCDOCS/stretchingpacket-1.pdf#page=8) · [Mayo Clinic · Shoulder stretch](https://www.mayoclinic.org/healthy-lifestyle/fitness/in-depth/stretching/art-20546848) · [Образ героини](../public/exercises/wall-calf-stretch.webp)

~~~text
Standing cross-body posterior shoulder stretch, no equipment. Front view, facing viewer. Feet shoulder width, knees soft, torso square. Her own RIGHT arm starts at the shoulder on the viewer's LEFT, reaches straight horizontally across her upper chest to the viewer's RIGHT, ending in a relaxed open hand beyond her left shoulder. Her LEFT arm bends upward from below, LEFT hand cradles the upper right arm immediately above the elbow, gently drawing it toward her chest. Show both hands and the contact clearly, with no pressure on the elbow joint. Shoulders down and relaxed, do not twist torso.
~~~

Правка

~~~text
Keep this entire warm ivory full-body instructional still intact with one minor change to the supporting grip. The fingers of the supporting left hand are currently RIGHT ON the elbow crease at the center of the image. Shift that gripping hand just one palm width LEFT in the picture, with the center of the hand at 49 percent of canvas width. Place the hand on the distal part of the upper arm, just above the right elbow, about halfway between the sleeve and the elbow, leaving some bare upper arm on each side of the supporting hand. Leave the extended arm, pose and clothing exactly as they are.
~~~

### Растяжка трицепса стоя

![Женщина стоит, правая кисть за головой, локоть направлен вверх, левая рука поддерживает правый локоть.](../public/exercises/overhead-triceps-stretch.webp)

- ID `overhead-triceps-stretch` · [PNG](illustration-drafts/stretching-01/overhead-triceps-stretch.png) · [WebP](../public/exercises/overhead-triceps-stretch.webp)
- Статус `approved` · Проверяющий — тренер, без указания имени
- [University of Pittsburgh · Triceps stretch](https://www12.edc.gsph.pitt.edu/DPSCDOCS/stretchingpacket-1.pdf#page=10) · [Образ героини](../public/exercises/wall-calf-stretch.webp)

~~~text
Standing overhead triceps stretch, no equipment. View from BEHIND, very slightly from her right, showing her back. Two feet flat shoulder width apart, legs straight with knees soft, neutral spine. Raise her RIGHT upper arm (viewer right) next to her ear with its elbow pointing straight up. Her RIGHT elbow is deeply bent and right forearm descends BEHIND her head, RIGHT fingers resting down the upper back between shoulder blades. Her LEFT arm curves up over her crown from viewer's left, LEFT hand gently cups the high right elbow. Ponytail falls to her left, keep right hand visible. Clearly depict elbow contact, only two hands.
~~~

### Растяжка ягодиц лёжа

![Женщина лежит на спине, правая голень поперёк левого бедра, руки обхватывают левое бедро сзади.](../public/exercises/supine-glute-stretch.webp)

- ID `supine-glute-stretch` · [PNG](illustration-drafts/stretching-01/supine-glute-stretch.png) · [WebP](../public/exercises/supine-glute-stretch.webp)
- Статус `approved` · Проверяющий — тренер, без указания имени
- [NHS · Buttock stretch](https://www.nhs.uk/live-well/exercise/how-to-stretch-after-exercising/) · [Образ героини](../public/exercises/glute-bridge.webp)

~~~text
Supine glute stretch, classic reclining figure four. One dark warm grey rectangular exercise mat. Elevated three-quarter perspective from the woman's RIGHT side, head to image left and feet to image right, see her face. Back of head, both shoulders and pelvis rest flat on mat. Both knees bent and both shoes lifted. Her RIGHT outer ankle rests across her LEFT thigh just above the knee, right knee opening outward towards viewer. Her LEFT leg is bent at 90 degrees, left knee toward the chest. She threads her right hand through the triangular space between her legs, left hand around outside of left thigh. Both hands meet BEHIND the left thigh, gently drawing it in. Show the distinct crossing, visible gap between legs and two separate sneakers. No bridge or head lift.
~~~

Правка

~~~text
Redraw this instructional still from the OTHER SIDE OF HER BODY, the woman's LEFT SIDE. Her HEAD is on image RIGHT now, her feet on image LEFT. Preserve the same woman, exercise mat, clothing, style, neutral ivory background and square format. Show anatomically accurate reclining figure-four stretch (supine pigeon / eye of needle yoga pose), three-quarter high angle from her left. Back of head, both shoulders and hips resting completely flat on mat. BOTH feet well up in the air with clear empty space below them. Her closer LEFT thigh draws in toward chest, LEFT shin almost PARALLEL to the floor high above mat. The RIGHT ankle lies across the front of the LEFT thigh just above the knee, right knee away from viewer and flared out sideways. Show the closer LEFT arm coming round the outside of her left thigh, fingers of both hands clasped behind the left hamstrings midway between hips and knee. The far arm passes through the legs. Show all limbs cleanly without tangles, no bridge, no lifted head, no crossed ankles, no shoe touching ground, no text.

Keep the exact leg and arm arrangement, hands, torso and composition intact. ONLY change her head and neck. Rest the back of her head ON the mat like a sleeping person, her NOSE and gaze pointing vertically up at the ceiling. Neck neutral and horizontal aligned with spine. The ponytail spreads out to the side across the surface. Her shoulders are relaxed down. Do not lift her head to look at the camera or feet. Please ensure her face points directly toward the sky with chin away from chest. No other changes.
~~~

### Растяжка передней поверхности бедра лёжа

![Женщина лежит на правом боку, поддерживает голову правой рукой и держит левую стопу левой рукой, колени рядом.](../public/exercises/side-lying-quad-stretch.webp)

- ID `side-lying-quad-stretch` · [PNG](illustration-drafts/stretching-01/side-lying-quad-stretch.png) · [WebP](../public/exercises/side-lying-quad-stretch.webp)
- Статус `approved` · Проверяющий — тренер, без указания имени
- [NHS · Thigh stretch](https://www.nhs.uk/live-well/exercise/how-to-stretch-after-exercising/) · [Образ героини](../public/exercises/glute-bridge.webp)

~~~text
Side-lying quadriceps stretch on one long warm dark grey exercise mat. Horizontal composition, head on the LEFT and feet on the RIGHT. The woman lies on her RIGHT side facing the viewer, seen from slightly above. RIGHT elbow on mat, RIGHT hand supports side of head. Lower RIGHT leg rests straight along mat. Knees remain stacked together, thighs aligned, hips stacked. Top LEFT leg bends BACK at the knee, heel approaching the left buttock behind her. LEFT arm reaches back, LEFT hand holding the top of her LEFT shoe, clearly show this hand-to-foot contact just behind the hip. The straight leg and both shoes are visible and distinct. Neutral back, no torso rotation.
~~~

### Растяжка внутренней поверхности бёдер сидя

![Женщина сидит на коврике с прямой спиной, подошвы соединены, руки придерживают стопы, колени разведены.](../public/exercises/seated-inner-thigh-stretch.webp)

- ID `seated-inner-thigh-stretch` · [PNG](illustration-drafts/stretching-01/seated-inner-thigh-stretch.png) · [WebP](../public/exercises/seated-inner-thigh-stretch.webp)
- Статус `approved` · Проверяющий — тренер, без указания имени
- [NHS · Inner thigh stretch](https://www.nhs.uk/live-well/exercise/how-to-stretch-after-exercising/) · [Образ героини](../public/exercises/glute-bridge.webp)

~~~text
Seated butterfly inner thigh stretch. One flat warm dark grey rectangular exercise mat. Nearly frontal view from slightly above. She sits tall and evenly on her pelvis on the mat, spine straight, shoulders relaxed. Both knees bent and opening out to the sides at a comfortable angle, slightly raised from the mat. Soles of the two off-white shoes touch each other from heel to toe, heels together on the mat in front of her, toes pointing forward upward. Hands gently holding respective forefeet, elbows relaxed. Show a clear symmetrical diamond shape between both legs. No crossed feet, no pressure on knees.
~~~

Правка

~~~text
Keep the same full body exercise illustration, person, pose, hands and style. Close the small gap between the soles of the two shoes. In a correct butterfly stretch, both soles press fully against each other, touching in the middle, both heels and toes touching from top to bottom. Draw a single vertical center seam of contact between soles with no background visible between them. Do not merge the two shoes. Keep two feet in shoes and both hands gently holding the shoes.
~~~
