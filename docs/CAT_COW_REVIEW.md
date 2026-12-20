# Кошка-корова · упражнение для заминки

| Поле | Значение |
| --- | --- |
| `exerciseId` | `cat-cow` |
| Фаза в проверяемой тренировке | `cooldown` |
| Таймер | 60 секунд плавного движения |
| Переход | 20 секунд отдельно от таймера |
| WebP каталога | [Кошка-корова](../public/exercises/cat-cow.webp) · 768 × 768 |
| Локальный исходник PNG | `docs/illustration-drafts/cat-cow.png` · 1254 × 1254 |
| Техника и дозировка | Утверждены владелицей проекта |
| Статус изображения | `approved` |
| Проверяющий изображения | Владелица проекта |

## Техника и дозировка

Из положения на четвереньках ладони остаются под плечами, колени — под тазом. На выдохе спина плавно округляется, подбородок движется к груди. На вдохе спина проходит через нейтраль и слегка прогибается, грудная клетка раскрывается. Шея движется вместе со спиной. После чередования — возврат к нейтрали. [Демонстрация Mayo Clinic](https://www.mayoclinic.org/healthy-lifestyle/stress-management/multimedia/cat-cow-pose/vid-20453581) · [Техника и положение шеи от Cleveland Clinic](https://health.clevelandclinic.org/cat-cow-stretch)

Для заминки утверждён один таймер на **60 секунд**. В инструкции Sharp этот вариант выполняется плавно в течение как минимум минуты. В Мило таймер задаёт время на чередование в своём ритме дыхания. С учётом перехода генератор резервирует **1 минуту 20 секунд**. [Референс по длительности от Sharp Health Plan](https://www.sharphealthplan.com/wellness/best-health/news/5-yoga-poses-for-a-healthy-back)

Иллюстрация сгенерирована в ImageGen по промпту ниже с утверждённым dead bug в качестве стилевого референса. В каталоге `v1-pilot-4` генератор может использовать «Кошку-корову» в заминке.

## Референсы для иллюстрации

- **Движение.** Видео Mayo Clinic показывает чередование с дыханием. Фотографии ACE дают вид сбоку для проверки опор и формы спины. [Видео](https://www.mayoclinic.org/healthy-lifestyle/stress-management/multimedia/cat-cow-pose/vid-20453581) · [ACE](https://www.acefitness.org/resources/everyone/exercise-library/15/cat-cow/)
- **Положение на коврике.** Первый кадр ACE — нейтраль для проверки опор. Для готовой иллюстрации нужны второй и третий кадры как референсы фаз. Таймер относится к динамическому варианту из раздела выше. [Нейтраль](https://ik.imagekit.io/02fmeo4exvw/exercise-library/large/15-1.jpg) · [«Кошка»](https://ik.imagekit.io/02fmeo4exvw/exercise-library/large/15-2.jpg) · [«Корова»](https://ik.imagekit.io/02fmeo4exvw/exercise-library/large/15-3.jpg)
- **Стиль.** Облик героини, одежду, фон, свет и коврик взять из утверждённой иллюстрации Мило. [Dead bug из каталога](../public/exercises/dead-bug.webp) · [Арт-дирекшен Мило](IMAGE_GENERATION.md)

**Alt** — «Женщина на четвереньках на коврике. Слева она округляет спину и опускает взгляд, справа слегка прогибает спину и раскрывает грудную клетку».

## Промпт иллюстрации

```text
Create one square educational exercise illustration for the MNLO cooldown card. Show two separate full-body side views of the same original middle-aged woman on a neutral mat, side by side, reading from left to right. Keep the same viewing angle, scale and orientation in both views. Use the approved MNLO dead bug image as the reference for the recurring character, lavender clothing, mat, lighting and rendering. Use the linked ACE side-view photos as references for posture and contact points.

In both views she is on hands and knees with palms flat under her shoulders and knees under her hips. Both palms, knees and feet stay in matching positions on the mat. Left is the cat phase. Her back rounds upward smoothly, her pelvis follows the curve, and her chin gently draws toward her chest with the gaze down. Right is the cow phase. Her back forms a small smooth arch, her chest opens, and her gaze moves slightly forward with her neck long. Keep both curves modest and clearly distinct. Depict relaxed feet and stable support. Keep the full head, spine, palms, knees and feet readable in both views.

Use the MNLO calm editorial style, a warm cream background #F8F5F0, muted lavender sportswear #8974B5, neutral mat, soft lighting and natural adult proportions. Frame two clearly separated poses in one square. Exclude captions, labels, arrows, logos, decorative props, cropped limbs and extreme neck or lower back bends.
```
