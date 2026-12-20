# Иллюстрации первой партии расширения Мило

Техника и дозировки всех десяти карточек утверждены владелицей проекта. Иллюстрации сгенерированы встроенным ImageGen и утверждены владелицей проекта после ручной проверки. Исходники PNG размером 1254 × 1254 хранятся в `docs/illustration-drafts/expansion-01/`. Общий референс образа, палитры и света — [утверждённое сгибание рук с гантелями](../public/exercises/dumbbell-biceps-curl.webp). Ссылки на референсы движения приведены у карточек.

## Утверждённые изображения

| Карточка | Статус изображения | Проверяющий | Что сверить |
| --- | --- | --- | --- |
| [Тяга гантели одной рукой с опорой](../public/exercises/supported-single-arm-row.webp) | `approved` | Владелица проекта | Сверить опоры ладони, колена и свободной стопы, положение таза и ход рабочего локтя. |
| [Отжимание от стены](../public/exercises/wall-push-up.webp) | `approved` | Владелица проекта | Сверить контакт обеих ладоней и неизменное положение стоп. В наклоне корпус остаётся ровным. |
| [Жим вверх в тренажёре сидя](../public/exercises/machine-shoulder-press.webp) | `approved` | Владелица проекта | Сверить вертикальное направление жима, хват, положение спины и одинаковую механику рычагов. |
| [Сгибание рук хватом «молот»](../public/exercises/hammer-curl.webp) | `approved` | Владелица проекта | Сверить нейтральный хват и положение локтей в обеих фазах, а также одинаковую стойку. |
| [Разгибание ног в тренажёре сидя](../public/exercises/machine-leg-extension.webp) | `approved` | Владелица проекта | Особое внимание к совпадению оси шарнира с коленом и к контакту валика с голенью над щиколоткой в обеих фазах. |
| [Подъём на носки с опорой](../public/exercises/supported-calf-raise.webp) | `approved` | Владелица проекта | Сверить подъём обеих пяток, опору передней частью обеих стоп и устойчивость стула. |
| [Подъём на низкую ступень с опорой](../public/exercises/supported-step-up.webp) | `approved` | Владелица проекта | Сверить опору ладонью, контакт всей ведущей стопы и обе стопы на ступени в верхней точке. |
| [Вытяжение руки на четвереньках](../public/exercises/quadruped-arm-reach.webp) | `approved` | Владелица проекта | Сверить опору на оба колена и свободную ладонь. Двигается только одна рука. |
| [Велотренажёр сидя](../public/exercises/upright-stationary-bike.webp) | `approved` | Владелица проекта | У велосипеда открытая рама, чтобы были видны обе педали. Сверить их крепления, положение стоп и колено в нижней точке. |
| [Ходьба пятка к носку у стены](../public/exercises/supported-tandem-walk.webp) | `approved` | Владелица проекта | Сверить перенос стопы слева и расстояние от пятки передней стопы до носка задней справа. |

## Общая часть промпта

```text
Use case: scientific-educational. Create one square 1:1 original instructional exercise illustration for the MNLO wellness companion. Image 1 is the approved MNLO style and character reference only: retain the original middle-aged woman, low brown-and-gray ponytail, dusty lavender #8974B5 T-shirt, matte plum leggings and off-white trainers, realistic adult anatomy, calm cream #F8F5F0 background, soft shadows and restrained neutral equipment. Show two separate sequential views left to right with the same woman, viewpoint, scale, and identical equipment. Generous clear gap and square margins; show the entire person and relevant support in both views. Clean, natural proportions and calm facial expression. Instructional fidelity first. No text, numbers, arrows, icons, logos, panel border or gym decoration.
```

### Тяга гантели одной рукой с опорой

`exerciseId` — `supported-single-arm-row`, локальный исходник — `supported-single-arm-row.png`.

[ACE · техника и галерея двух фаз](https://www.acefitness.org/resources/everyone/exercise-library/126/single-arm-row/)

**Alt** — «Женщина опирается на скамью ладонью и коленом. Слева гантель опущена, справа она подтянута к корпусу.»

```text
A right-facing elevated three-quarter side view showing near working arm and far support. In both panels her left palm and left knee support her on the same long, stable flat gray bench; the opposite right foot alone is flat on the floor, right hand holding one dumbbell. The left shin rests naturally behind the knee on the bench, hip stays over the supported knee; pelvis and shoulders level, head aligned with torso. Left phase: right arm hangs naturally below its shoulder. Right phase: right elbow bends and goes backward close to ribs, dumbbell near lower ribs, without torso rotation or shoulder shrug. Do not switch support sides or show another dumbbell.
```

### Отжимание от стены

`exerciseId` — `wall-push-up`, локальный исходник — `wall-push-up.png`.

[NHS · техника](https://www.nhs.uk/live-well/exercise/strength-exercises/#wall-press-up) · [Фото положения у стены](https://assets.nhs.uk/nhsuk-cms/images/STRENGTH_EXERCISES-_wall_press-up.width-320.jpg)

**Alt** — «Слева женщина стоит у стены с вытянутыми руками, справа сгибает локти и приближает корпус к стене.»

```text
Use almost pure side view with a slight front angle so both forearms and feet can be seen. Facing the wall to the right, both palms flat against the same simple cream wall at chest level, fingers point upward. Feet stay fixed at a comfortable distance. Left phase: elbows nearly straight and trunk long. Right phase: elbows bent close to torso, straight body inclines toward wall while hands stay at the same height and feet stay in place. Clearly show both palms contacting the wall, natural wrists and neutral head. No floor push-up, excessive elbow flare or bent waist.
```

### Жим вверх в тренажёре сидя

`exerciseId` — `machine-shoulder-press`, локальный исходник — `machine-shoulder-press.png`.

[ACE · техника и галерея двух фаз](https://www.acefitness.org/resources/everyone/exercise-library/186/seated-shoulder-press/)

**Alt** — «Женщина сидит в тренажёре со спинкой. Слева рукояти на уровне плеч, справа она выжимает их вверх.»

```text
Three-quarter front view, same vertical shoulder press machine with a stable upright backrest in both views. The lever assembly has two handgrips on rigid linked arms attached to a chassis, not floating weights. Feet planted on floor and back supported. Left phase: both handles at shoulder height, elbows bent and slightly forward of torso, wrists in line with forearms. Right phase: handles lifted overhead along the same lever arcs, elbows nearly straight and unlocked, back remains supported. Show both full arms and the levers, their pivots and foot support. Exercise is overhead, not a forward chest press.
```

### Сгибание рук хватом «молот»

`exerciseId` — `hammer-curl`, локальный исходник — `hammer-curl.png`.

[ACE · техника и галерея движения](https://www.acefitness.org/resources/everyone/exercise-library/10/hammer-curl/)

**Alt** — «Слева руки с гантелями опущены, справа локти согнуты. В обеих фазах ладони обращены друг к другу.»

```text
Nearly front three-quarter view with small stable staggered stance, one shoe a little ahead in both views. One dumbbell in each hand. Both wrists straight and both palms face toward each other throughout, thumbs point up in the top position with the dumbbells vertical there. Left phase: arms down along thighs, neutral grip. Right phase: both elbows bend together with upper arms alongside torso; both dumbbells lift near the fronts of shoulders without forearm rotation, shrugging or torso swing. Make both dumbbells, both grips and both shoes clearly visible. No bench or seated pose.
```

### Разгибание ног в тренажёре сидя

`exerciseId` — `machine-leg-extension`, локальный исходник — `machine-leg-extension.png`.

[Life Fitness · руководство и схема TCLE, стр. 11](https://www.lifefitness.com.au/sb-assets/292045577297161/x/32a609d6f0/circuit-manual-11-081a-1-27.pdf#page=11)

**Alt** — «Женщина сидит в тренажёре. Слева колени согнуты, справа ноги почти выпрямлены и поднимают валик спереди.»

```text
Slightly elevated side-dominant view, facing right, same seated leg extension machine with seat, tilted backrest, two side handgrips and a single transverse cylindrical roller contacting the FRONT of both lower shins just above the ankles. Her back and hips are supported, hands remain on side grips. One solid lever mechanically joins the roller to the pivot aligned beside her knees. Left phase: knees flexed with lower legs angled down, roller placed in front of lower shins. Right phase: knees nearly straight as both lower legs raise together, same roller stays against the same point and rotates around the same visible pivot. No foot platform, prone leg curl, extra roller, floating linkage or detached contact.
```

### Подъём на носки с опорой

`exerciseId` — `supported-calf-raise`, локальный исходник — `supported-calf-raise.png`.

[NHS · техника](https://www.nhs.uk/live-well/exercise/strength-exercises/#calf-raises) · [Фото обеих фаз](https://assets.nhs.uk/nhsuk-cms/images/STRENGTH_EXERCISES-_calf-raises.width-320.jpg)

**Alt** — «Женщина держится за спинку стула. Слева стопы стоят на полу, справа обе пятки приподняты.»

```text
Side three-quarter view facing right, standing behind the same heavy four-legged chair with no wheels. Both hands rest lightly on the chair back at the same place. Left phase: both soles flat on floor, feet parallel. Right phase: BOTH heels rise clearly off the floor while balls of both feet and all toes continue to bear weight, feet parallel, knees mostly straight and torso upright. Show a clear visible small gap under both heels and show unchanged chair contact, floor, and forefoot support. Use no platform and no one-legged pose.
```

### Подъём на низкую ступень с опорой

`exerciseId` — `supported-step-up`, локальный исходник — `supported-step-up.png`.

[NHS · техника с опорой](https://www.nhs.uk/live-well/exercise/balance-exercises/#step-up) · [Фото последовательности](https://assets.nhs.uk/nhsuk-cms/images/NHSC_0518_Step-up_SmmhoMf.width-320.jpg) · [ACE · фазы подъёма и спуска](https://www.acefitness.org/resources/everyone/exercise-library/28/step-up/)

**Alt** — «Женщина опирается рукой о стену. Слева одна стопа на ступени, справа обе стопы стоят на ступени.»

```text
Side view with shallow three-quarter angle. The woman moves toward screen right onto a low fixed stable step about one shoe-height tall, alongside a plain wall kept behind the woman (rear plane). One palm on the wall for balance in both views, with the wall hand not visible through body. Left phase: the whole leading sole lies on top of the step, trailing sole flat on the lower floor, knees comfortable. Right phase: she stands upright with BOTH soles flat side by side fully on top of the SAME fixed step and keeps light wall support. Clearly show the upper surface and both shoes in both phases. No dumbbells, raised knee, gym box taller than this, or movement away from wall.
```

### Вытяжение руки на четвереньках

`exerciseId` — `quadruped-arm-reach`, локальный исходник — `quadruped-arm-reach.png`.

[Mayo Clinic · раздел Quadruped, вариант с вытяжением руки](https://www.mayoclinic.org/healthy-lifestyle/fitness/in-depth/core-strength/art-20546851?s=6#quadruped)

**Alt** — «Слева женщина стоит на четвереньках. Справа вытягивает одну руку вперёд, оставляя оба колена на коврике.»

```text
Slightly elevated side three-quarter view, facing right, full gray mat visible. Left phase: both palms below shoulders and both knees under hips on the mat, spine and neck neutral. Right phase: ONE arm reaches forward at a comfortable height, other palm stays under shoulder, BOTH knees still on exactly the same spots on the mat, neither leg lifts. Torso remains level, gaze just ahead on the mat. Keep a clean silhouette so both kneecaps, supporting palm, and single reaching hand are clearly identified. Do not turn the pose into a bird dog with a lifted leg.
```

### Велотренажёр сидя

`exerciseId` — `upright-stationary-bike`, локальный исходник — `upright-stationary-bike.png`.

[Life Fitness · руководство по посадке OSC, стр. 16](https://www.lftechsupport.com/c/document_library/get_file?folderId=1626505&name=DLFE-79058.pdf&p_l_id=1691375#page=16) · [Life Fitness · внешний вид OSC, обложка](https://www.lftechsupport.com/c/document_library/get_file?folderId=2330386&name=DLFE-119504.pdf#page=1)

**Alt** — «Женщина сидит на велотренажёре, держась за руль. В двух кадрах показаны противоположные положения педалей.»

```text
Create a fresh educational drawing of upright stationary cycling as two front three-quarter views from the front-right of the bike. Use the same CLEAR OPEN-FRAME home upright exercise bike duplicated in two panels, with a slim dark-gray CENTER chassis between the woman's legs, an upright saddle (no backrest), fixed grips and a stable floor base. Crucial mechanical design: each pedal and shoe sits OUTBOARD of the sides of the very slim center chassis, separated by open air from it, never embedded in the case. Both visible shoes are mounted on pedals with modest black straps. The pedal cranks are attached on OPPOSITE faces of a single common transverse axle and point in opposite directions, like a real bicycle; there is no connecting bar drawn across the top or front of the chassis. If the far pedal axle stem is occluded by the slim center frame, it should appear to extend toward the rear face of the frame on the far side. In the first picture the viewer-left leg is near the bottom of its stroke and other pedal high, in the second picture the viewer-right leg is near the bottom and other pedal high. The leg near the bottom remains slightly bent. Buttocks supported by saddle throughout, hands comfortably holding both grips. No text or branding, and don't show a recumbent bike or outdoor cycle.
```

### Ходьба пятка к носку у стены

`exerciseId` — `supported-tandem-walk`, локальный исходник — `supported-tandem-walk.png`.

[NHS · техника](https://www.nhs.uk/live-well/exercise/balance-exercises/#heel-to-toe-walk) · [Фото двух шагов](https://assets.nhs.uk/nhsuk-cms/images/NHSC_0518_Heel-to-toe_walk.width-320.jpg)

**Alt** — «Женщина идёт вдоль стены и касается её пальцами. Слева она приподнимает заднюю пятку, справа ставит пятку передней стопы вплотную к носку задней.»

```text
Slightly elevated three-quarter side view with clear shoes, beside and parallel to a plain wall behind the woman. She looks forward while fingertips of the wall-side hand lightly touch the wall. Both views show the moment after a completed heel-to-toe step: soles planted, front heel immediately ahead of the back toe on a single narrow straight line, with no foot crossing sideways. LEFT view left shoe leads; RIGHT view right shoe leads. Keep the two shoes close heel-to-toe with no large gap and render the wall contact and foot order clearly. Full body and wall-floor boundary visible. No painted floor line, raised step, lunge or balancing beam.
```

## Уточнения для выбранных вариантов

Эти запросы использованы для правки первых вариантов. Остальные изображения получены по общему промпту и заданию карточки.

### Тяга гантели одной рукой с опорой

```text
Edit the two-view exercise illustration. Keep character, matte cream background, clothing and stable flat bench. Render both figures from the same mostly side-on camera. Replace BOTH torso angles with one IDENTICAL nearly horizontal hinge: straight back line about 15–20 degrees above horizontal, nose and eyes directed diagonally down at bench, ears in line with spine. The same far hand beneath its shoulder, same far knee beneath its hip, and same near shoe flat on floor in both views. The right view must be the same pose silhouette except that the unbraced camera-near elbow moves up and back close to the ribs with one dumbbell. No rotation of rib cage or further rise of the head and shoulders on the right. Entire feet, bench and free dumbbell visible, matched scale and generous canvas margins.
```

### Разгибание ног в тренажёре сидя

```text
Correct the hardware and view of this instructional illustration. Keep same woman, cream style, exercise, two positions and side grips. In both views draw an unmistakable mostly side profile of the same stable commercial seated leg-extension machine, with seat and fixed backrest fully supporting her. The side of the seat ends under her knee, and a silver frame bracket extends forward to present a prominent round rotary hinge LOCATED IMMEDIATELY BESIDE THE MIDDLE OF THE VISIBLE KNEECAP, beneath the end of the seat in the SAME vertical plane as her knee joint, NOT on the side of her thigh or near her hip. Draw one rotating lever from that exact hinge down alongside the near shin to one wide roller resting against FRONT of both lower shins just above the ankles. In left pose near shin is almost vertical and lever near-vertical, toes hover slightly off floor. In right pose legs extend nearly horizontal with knees still slightly bent, lever aligns alongside the elevated shin, roller retains exact contact. Put neutral frame and resistance column behind seat. Keep pivot, contact, shoes fully visible inside margins, no disconnected moving parts. Do not copy the placement of pivot in the input image; this placement was the visual error to fix.
```

### Ходьба пятка к носку у стены

```text
Revise the original illustration to make two sequential moments unmistakably different with a slightly elevated mostly SIDE camera and woman facing right, parallel to the cream wall behind her. Make the near leg easy to trace from hip to heel and both shoes clearly distinct. LEFT view shows near leg trailing with its toes still just contacting floor and heel visibly raised as it begins to move forward; the far leg supports on a flat shoe just ahead. RIGHT view shows that same near foot now in front, with BOTH soles flat and the front heel VERY CLOSE to the trailing toe, as if both shoes stand along one invisible single narrow straight line. No large gap, no side crossing or crossed thighs. Use a gentle small step, vertical torso and fingertips of wall-side hand touching the wall in both. Show her default original lavender sports outfit, full person, and generous margins. Do not duplicate the pose in both panels. No drawn floor line, text or arrows.
```

### Вытяжение руки на четвереньках

```text
Retain both poses, every arm and knee contact, original style character and gray mats. Correct only the head carriage and framing in BOTH poses: rotate face gently down, eyes look at mat ahead of supporting hand, align back of neck with back line, no forward-looking chin lift, no deep chin tuck. The neck and spine stay in the same position in both views. Scale the pair down just enough to retain a clear margin beyond the far right reaching fingertips and beyond the mats, and keep both knees unobstructed. Do not lift either leg. Do not change the movement.
```

### Подъём на низкую ступень с опорой

```text
Edit the two-view illustration to replace the portable-looking plastic gym step with one fixed and solid low, full-width uniform matte charcoal first stair tread adjacent to the wall in both poses. A tread roughly one shoe-height tall, visually stable with a continuous firm base contacting the floor, no detachable plastic feet, same tread size and height in both panels. Maintain body proportions, camera, character, palette, lateral wall, and the same poses. In left pose the whole leading sole contacts the fixed stair tread with enough space below heel and toe, and other foot is flat on floor. In right pose both soles are fully on the tread with both heels and toes clear of edges, same palm maintaining light wall support. No second stair required, no railing, no text. Preserve enough full-body margin above the head and below the foot.
```
