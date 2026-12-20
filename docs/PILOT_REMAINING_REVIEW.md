# Девять оставшихся карточек пилота

Владелица проекта вручную утвердила технику, дозировку и иллюстрации всех девяти карточек 20.12.2026. Все карточки и изображения имеют статус `approved` в [каталоге версии v1-pilot-5](../catalog/exercises.json). Исходники PNG размером 1254 × 1254 хранятся локально в `docs/illustration-drafts/pilot-03/`. В каталог входят WebP размером 768 × 768.

| WebP каталога | На что смотрели при проверке |
| --- | --- |
| [Жим от груди в тренажёре](../public/exercises/machine-chest-press.webp) | Высота рукоятей, положение запястий и спины в обеих фазах. |
| [Ходьба на дорожке](../public/exercises/treadmill-walk.webp) | Контакт стоп с полотном в обеих фазах, положение рук и крепление клипсы. |
| [Эллипс](../public/exercises/elliptical.webp) | Смена ведущей ноги, движение рукоятей, контакт стоп с педалями и ход креплений. |
| [Мягкая растяжка грудных](../public/exercises/seated-chest-stretch.webp) | Высота рук, положение плеч, опора стоп. |
| [Ягодичный мост](../public/exercises/glute-bridge.webp) | Опора затылком, плечами и стопами, высота таза в верхней точке. |
| [Горизонтальная тяга](../public/exercises/seated-row.webp) | Контакт с грудным упором, направление локтей, положение кистей. |
| [Разгибание рук на блоке](../public/exercises/cable-triceps-pressdown.webp) | Хват прямой рукояти, ход троса и положение локтей в обеих фазах. |
| [Приседание к скамье](../public/exercises/bench-squat.webp) | Опора стопами и читаемость лёгкого касания скамьи. |
| [Сгибание ног в тренажёре](../public/exercises/lying-leg-curl.webp) | Ось коленей относительно шарнира, опора таза и контакт валика с голенями. |

| Упражнение | Проверенная дозировка | Что сверили перед иллюстрированием |
| --- | --- | --- |
| Жим от груди в тренажёре | 1 × 8, подход 32 с, отдых 90 с | Модель со спинкой, высоту рукоятей, исходную глубину и конец жима. |
| Ходьба на дорожке | 3 мин движения, переход 45 с | Длительность для короткой разминки, темп, порядок старта и остановки для выбранной модели. |
| Эллипс | 3 мин движения, переход 45 с | Длительность для короткой разминки, расположение неподвижных и подвижных рукоятей и порядок схода. |
| Мягкая растяжка грудных | Одно удержание 10 с | Выбор одного удержания для таймера Мило, высоту рук и положение плеч. |
| Ягодичный мост | 1 × 8, подход 32 с, отдых 90 с | Верхнюю точку без чрезмерного прогиба, опору плеч и стоп. |
| Горизонтальная тяга | 1 × 8, подход 32 с, отдых 90 с | Тренажёр с грудным упором, высоту рукоятей и предел тяги. |
| Разгибание рук на блоке | 1 × 8, подход 32 с, отдых 90 с | Прямую рукоять, положение блока и локтей в обеих фазах. |
| Приседание к скамье | 1 × 8, подход 32 с, отдых 90 с | Устойчивую скамью подходящей высоты и вариант с лёгким касанием. |
| Сгибание ног в тренажёре | 1 × 8, подход 32 с, отдых 90 с | Вариант лёжа, расположение оси колена и валика, предел сгибания. |

В пятиминутном бюджете разминки 4 минуты кардио и 45 секунд перехода оставляют 15 секунд для подготовительного движения. Для обоих кардиоупражнений согласовано 3 минуты с тем же переходом. В короткой разминке остаётся 75 секунд на подготовительное движение. Для растяжки груди NHS описывает 5–10 секунд на одно удержание и пять повторов. В карточке Мило согласовано одно 10-секундное удержание для текущего таймера. [Алгоритм генерации](WORKOUT_ENGINE.md) · [Растяжка грудных NHS](https://www.nhs.uk/live-well/exercise/sitting-exercises/)

## Общая часть промпта

Использовать эту часть вместе с заданием для конкретной карточки. Образ героини, фон и палитра соответствуют [утверждённым иллюстрациям Мило](PILOT_ILLUSTRATIONS.md).

```text
Create one square educational exercise illustration for MNLO. Use the same original middle-aged woman as the approved MNLO illustration, with a low brown ponytail, muted lavender sportswear #8974B5 and realistic adult proportions. Use calm editorial shading, a warm cream background #F8F5F0, neutral equipment and clear silhouettes. Match the verified motion and contact points in the supplied references. Keep the person, supporting surfaces, equipment controls relevant to the move, hands and feet within the image. For two positions use equal camera angle, scale and equipment geometry with a clear central gap. Keep the image free of lettering, numbers, labels, arrows, logos and unrelated props.
```

## Жим от груди в тренажёре

**Задание**

```text
Show two full-body poses side by side from a front three-quarter angle. The woman sits with her back supported, both feet grounded and both hands gripping the handles at chest height. Left: elbows are bent and the handles start in front of the chest line. Right: she presses both handles forward with the wrists aligned with the forearms and the elbows softly extended. Keep the same machine chassis, backrest, seat, and handle pivots in both poses. Show feet, wrists and elbows clearly.
```

**Alt** — «Женщина сидит в тренажёре со спинкой. Слева держит рукояти перед грудью, справа выжимает их вперёд».

**Референсы** — [ACE · техника](https://www.acefitness.org/resources/everyone/exercise-library/188/seated-chest-press/) · [Начальная поза](https://ik.imagekit.io/02fmeo4exvw/exercise-library/large/188-1.jpg) · [Конечная поза](https://ik.imagekit.io/02fmeo4exvw/exercise-library/large/188-3.jpg)

## Ходьба на дорожке

**Задание**

```text
Show two moments of the same quiet walking stride, from the same mostly side-on camera. Use the Activate OST equipment reference for the belt, handrails and console. Show upright posture, eyes forward and relaxed arms. In one frame show the flat supporting foot under her body as the other leg swings. In the next frame show the forward heel reaching the belt while the toes of the back foot still touch it. Show a short safety lanyard between the console stop key and the clothing. Keep the whole belt and both feet visible. Show walking contact on the belt and omit running, stepping off, and exaggerated arm swing.
```

**Alt** — «Женщина спокойно идёт по беговой дорожке. В двух кадрах показаны разные фазы шага и клипса аварийной остановки».

**Референсы** — [Life Fitness · дорожка OST](https://www.lifefitness.com.au/commercial/activate-series-treadmill) · [Life Fitness · руководство, раздел Treadmills](https://www.lftechsupport.com/c/document_library/get_file?folderId=1626505&name=DLFE-79058.pdf&p_l_id=1691375) · [Mayo Clinic · техника ходьбы](https://www.mayoclinic.org/healthy-lifestyle/fitness/in-depth/walking/art-20046261)

## Эллипс

**Задание**

```text
Show two moments of forward motion on the same elliptical trainer, in side three-quarter view. Use the Activate OSX reference for the linked pedal arms, the stationary support handles and the distinct moving handles. The woman remains upright, holds the moving handles, and both feet retain contact with their respective pedals. Reverse which pedal is forward in the second moment and show the corresponding plausible handle movement. Keep the chassis and linkage geometry identical. Show the complete pedals, handles and feet without depicting mounting or dismounting.
```

**Alt** — «Женщина движется на эллипсе, держась за подвижные рукояти. В двух кадрах видны разные положения педалей».

**Референсы** — [Life Fitness · эллипс Activate](https://www.lifefitness.com/en-gb/catalog/cardio/ellipticals/activate-series-elliptical-cross-trainer) · [Life Fitness · фото OST и OSX](https://www.lifefitness.com.au/sb-assets/292045577297161/x/abfe9fce08/life-fitness-hammer-strength-2024-brochure.pdf#page=7) · [Life Fitness · руководство, раздел Cross-Trainers](https://www.lftechsupport.com/c/document_library/get_file?folderId=1626505&name=DLFE-79058.pdf&p_l_id=1691375)

## Мягкая растяжка грудных

**Задание**

```text
Show one full-body seated holding pose, viewed from the front three-quarter angle. The woman sits upright on a firm chair without arms or wheels. Both soles are on the floor, shoulders relaxed, arms open to the sides at a low comfortable height as in the NHS photo. Show the chest slightly open and the trunk upright, with a natural lower back curve and no head tilt. Keep both hands, shoulders, chair legs and feet visible.
```

**Alt** — «Женщина сидит на стуле с обеими стопами на полу и мягко разводит руки в стороны».

**Референсы** — [NHS · раздел Chest stretch](https://www.nhs.uk/live-well/exercise/sitting-exercises/) · [Поза удержания](https://assets.nhs.uk/nhsuk-cms/images/NHSC_0118_chest-stretch1.width-1534.jpg)

## Ягодичный мост

**Задание**

```text
Show two full-body views in a shallow side three-quarter angle on the same neutral mat. Left: she lies on her back, knees bent, both feet flat and arms relaxed on the mat. Right: her pelvis is raised to a modest height, shoulders and head remain supported, and the same two feet and arms retain their contact. Keep both knees aligned over the feet and the neck relaxed. Show the pelvis clearly against the dark mat. Exclude a single-leg bridge, a high arch and a prop under the pelvis.
```

**Alt** — «Женщина лежит на спине с согнутыми коленями. Слева таз на коврике, справа приподнят, плечи и стопы остаются на опоре».

**Референсы** — [ACE · техника](https://www.acefitness.org/resources/everyone/exercise-library/49/glute-bridge/) · [Начальная поза](https://ik.imagekit.io/02fmeo4exvw/exercise-library/large/49-1.jpg) · [Верхняя точка](https://ik.imagekit.io/02fmeo4exvw/exercise-library/large/49-2.jpg)

## Горизонтальная тяга

**Задание**

```text
Show two poses on the same seated row machine with a clearly visible chest pad and foot supports, from a mostly side-on three-quarter view. Left: she sits upright, chest lightly supported and arms reaching forward to two neutral handles. Right: both handles are drawn toward the torso, with elbows pointing behind her and the same chest contact. Keep hands aligned with the forearms, the torso steady, and the seat, chest pad, pivot and feet in the same positions. Omit a low cable row without a chest pad.
```

**Alt** — «Женщина сидит в тренажёре с грудным упором. Слева руки вытянуты к рукоятям, справа рукояти подтянуты к корпусу».

**Референсы** — [ACE · техника](https://www.acefitness.org/resources/everyone/exercise-library/168/seated-row/) · [Начальная поза](https://ik.imagekit.io/02fmeo4exvw/exercise-library/large/168-1.jpg) · [Конечная поза](https://ik.imagekit.io/02fmeo4exvw/exercise-library/large/168-3.jpg)

## Разгибание рук на блоке

**Задание**

```text
Show two full-body standing poses facing the same cable machine in a front three-quarter view. Use one straight short bar attached at its midpoint to a single cable that runs to a high pulley. Left: the woman holds the bar with both hands, elbows bent and close to her sides. Right: she has moved the bar down toward the front of her thighs, keeping her upper arms next to her torso and both feet on the floor. Keep the wrists in line with the forearms and show the complete cable connection in both panels. Omit rope handles and overhead triceps extensions.
```

**Alt** — «Женщина стоит перед верхним блоком. Слева локти согнуты, справа она опускает прямую рукоять к бёдрам».

**Референсы** — [ACE · раздел Cable Press-downs](https://www.acefitness.org/resources/pros/expert-articles/6112/6-exercises-for-stronger-triceps/) · [Фото с прямой рукоятью](https://ik.imagekit.io/02fmeo4exvw/expert-articles/2016/09%20-%20Expert%20Articles%20/09-30-2016-Exercises-For-Stronger-Triceps-05.jpg)

## Приседание к скамье

**Задание**

```text
Show two unweighted side three-quarter views in front of one stable flat bench. The bench stands behind the woman. Left: she stands upright with both feet firmly on the floor. Right: hips and knees bend, the hips move back and lightly touch the surface of the same bench. Both feet remain in the same places and the knees follow the direction of the toes. Keep the contact with the bench visible and show a low comfortable squat without dropping into a sitting slump. Use the chair-touch reference for the movement and use a stable flat bench for the MNLO illustration.
```

**Alt** — «Женщина стоит перед устойчивой скамьёй. Во втором кадре она сгибает колени и слегка касается скамьи».

**Референсы** — [Wellness for Tennessee · приседание с касанием стула](https://www.tn.gov/wfhtn/resources/physical-activity/how-to-properly-squat-and-lunge.html) · [MedBridge · демонстрация касания](https://www.youtube.com/watch?v=nYk_JVtCLRM)

## Сгибание ног в тренажёре

**Задание**

```text
Show two views of a lying hamstring curl on the same machine, from a slightly elevated side angle that shows both shins. The woman lies face down, torso and pelvis supported, and holds the two front handles. Align the knee joints with the machine pivot. The padded roller contacts the backs of the lower shins. Left: the legs are nearly straight and the roller rests over the lower shins. Right: both knees bend together and the same roller follows the same hinge, with the pelvis remaining on the support. Keep the knee axis, pad and machine linkage visible. Omit a seated leg curl and an exaggerated back arch.
```

**Alt** — «Женщина лежит на тренажёре животом вниз. Слева ноги почти прямые, справа она сгибает обе ноги и поднимает валик».

**Референсы** — [ACE · техника](https://www.acefitness.org/resources/everyone/exercise-library/153/lying-hamstrings-curl/) · [Начальная поза](https://ik.imagekit.io/02fmeo4exvw/exercise-library/large/153-1.jpg) · [Конечная поза](https://ik.imagekit.io/02fmeo4exvw/exercise-library/large/153-3.jpg)
