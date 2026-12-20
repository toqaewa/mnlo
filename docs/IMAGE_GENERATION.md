# ТЗ на генерацию иллюстраций MNLO

## Арт-дирекшен
Спокойная wellness editorial-графика: кремовый фон (#F8F5F0), приглушённая лаванда (#8974B5), нейтральные тренажёры, мягкое освещение, естественные пропорции. Взрослая женщина среднего возраста в удобной спортивной одежде, без акцента на весе или внешности. Единый персонаж и стиль, не детская иллюстрация. Точность техники важнее эстетики.

## Производство
1. Утвердить текстовую технику и реальные референсы движения.
2. Пилот: верхняя тяга, жим ногами, сгибание рук с гантелями, dead bug, баланс у опоры. По одному изображению на упражнение.
3. Проверить механику, утвердить визуальный референс; остальные генерировать небольшими партиями.
4. Проверить каждый ассет вручную с тренером. Если изображение неверно, перегенерировать или использовать проверенный лицензированный референс. Не показывать ошибочную технику даже как временный production-ассет.
5. Исходник PNG 1024×1024 (или ближайший доступный квадрат); поставка WebP, ориентир 768×768 и до 150 KB при сохранении читаемости. Для каталога можно создать миниатюры 256px. Не растягивать пропорции.

## Промпт-шаблон (один запрос на упражнение)
Create an educational exercise illustration for MNLO, a calm adult wellness workout companion. Exercise: [NAME]. Equipment: [EQUIPMENT]. Verified starting position: [START]. Verified ending position: [END]. Camera angle: [ANGLE]. Important technique cues: [CUES]. Show two clearly separated sequential poses, left to right, using the same character, camera angle and equipment geometry. For static holds show one accurate pose. Use anatomically realistic adult proportions, natural joint alignment, correct grip, stable support and realistic equipment. Minimal editorial illustration, warm cream background, muted lavender sportswear, subtle shading, clean readable silhouettes. Square composition, no text, no numbers, no logos, no decorative objects, no cropped relevant limbs. Prioritize instructional accuracy. Match the approved style reference. Do not invent equipment parts or additional movements.

## Именование и манифест
public/exercises/<slug>.webp; исходники хранить отдельно от production bundle. Для каждого ассета записать exerciseId, filename, alt (по-русски, описывает позу), prompt, source/reference, reviewStatus, reviewer. Проверить отсутствие лишних конечностей, неверного хвата, невозможной геометрии тренажёра, обрезанных опорных точек. В UI подписи «Исходное положение» / «Конечное положение» добавлять текстом, не встраивать в картинку. При отсутствии утверждённого ассета — нейтральный placeholder только в dev.
