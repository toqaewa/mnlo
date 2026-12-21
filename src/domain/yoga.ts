import { yogaSections, type Dose, type WorkoutItem, type WorkoutPhase, type WorkoutPlan, type YogaSection } from './workout';

export const yogaCatalogIds = ['supported-tandem-walk', 'wall-calf-stretch'] as const;

export const yogaSectionLabels: Record<YogaSection, string> = {
  setup: 'Подготовка',
  sun: 'Полуприветствие Солнцу',
  warriors: 'Воины',
  balance: 'Балансы',
  stretch: 'Растяжка',
  moon: 'Приветствие Луне',
  shavasana: 'Шавасана по желанию',
};

const sides = [
  { direction: 'вправо', front: 'правая нога', back: 'левой ногой', foot: 'правой стопой' },
  { direction: 'влево', front: 'левая нога', back: 'правой ногой', foot: 'левой стопой' },
] as const;

const mountain = 'Поставь стопы примерно на ширину таза, распредели вес на обе стопы и оставь колени мягкими. Опусти руки и смотри перед собой. Дыши свободно.';
const handsUp = 'Плавно подними обе руки вперёд и вверх до удобной высоты. Сохрани плечи свободными, вес на обеих стопах и взгляд перед собой. Дыши спокойно.';
const forwardFold = 'Слегка согни колени, положи ладони на бёдра выше коленей и направь таз назад. Наклонись от таза на удобную глубину, сохраняя голову в линии корпуса.';
const tree = 'Положи ладонь на стену и перенеси вес на опорную ногу. Слегка отведи колено свободной ноги в сторону, оставь её носок на полу, а пятку у щиколотки опорной ноги. Смотри в одну точку и дыши свободно.';
const calfStretch = 'Упрись ладонями в стену. Отступи указанной ногой назад и оставь её пятку на полу. Слегка согни переднее колено и подай корпус вперёд до лёгкого натяжения. Дыши свободно.';
const hamstringStretch = 'Встань боком к стене, положи на неё ближайшую ладонь и поставь пятку ноги с той же стороны немного вперёд. Слегка согни опорное колено, отведи таз назад и мягко наклонись от таза до лёгкого натяжения. Дыши ровно.';

export function isShavasana(item: WorkoutItem) {
  return item.yoga?.section === 'shavasana';
}

export function shavasanaSeconds(plan: WorkoutPlan) {
  return plan.items.filter(isShavasana).reduce((sum, item) => sum + item.estimatedSeconds, 0);
}

export function createYogaPlan(catalogVersion: string, useBlock = false): WorkoutPlan {
  const phaseBySection: Record<YogaSection, WorkoutPhase> = {
    setup: 'warmup', sun: 'warmup', warriors: 'main', balance: 'main',
    stretch: 'cooldown', moon: 'cooldown', shavasana: 'cooldown',
  };
  const sections: Record<YogaSection, WorkoutItem[]> = {
    setup: [], sun: [], warriors: [], balance: [], stretch: [], moon: [], shavasana: [],
  };

  function add(
    section: YogaSection, exerciseId: string, name: string, seconds: number, instructions: string,
    options?: { transition?: true; dose?: Dose },
  ) {
    sections[section].push({
      id: crypto.randomUUID(),
      exerciseId,
      nameSnapshot: name,
      phase: phaseBySection[section],
      dose: options?.dose ?? { kind: 'timed', durationSeconds: seconds },
      estimatedSeconds: seconds,
      yoga: { section, instructions, ...(options?.transition ? { transition: true } : {}) },
    });
  }

  function move(section: YogaSection, card: string, name: string, seconds: number, instructions: string) {
    add(section, `yoga-transition-${card}`, name, seconds, instructions, { transition: true });
  }

  function poseMountain(section: YogaSection, seconds: number) {
    add(section, 'yoga-mountain', 'Гора', seconds, mountain);
  }

  move('setup', '01', 'Подготовь место', 30, useBlock
    ? 'Освободи место вокруг коврика и у стены. Заранее проверь высоту и положение блока с обеих сторон. Положи блок сбоку вне прохода и встань на обе стопы.'
    : 'Освободи место вокруг коврика и у стены. Встань на обе стопы.');

  poseMountain('sun', 10);
  for (let round = 0; round < 2; round++) {
    add('sun', 'yoga-hands-up', 'Руки вверх', 5, handsUp);
    move('sun', '02', 'Перейди в наклон', 8, 'Опусти ладони на бёдра выше коленей. Слегка согни колени, направь таз назад и мягко наклонись от таза.');
    add('sun', 'yoga-forward-fold', 'Наклон вперёд с опорой', 5, forwardFold);
    move('sun', '03', 'Перейди в полуподъём', 4, 'Оставь ладони на бёдрах и немного подними грудную клетку.');
    add('sun', 'yoga-half-lift', 'Полуподъём', 5, 'Из наклона немного подними грудную клетку и потянись макушкой вперёд. Сохрани мягкий сгиб коленей и ладони на бёдрах. Подъём можно начать на вдохе.');
    move('sun', '03', 'Вернись в наклон', 4, 'Оставь ладони на бёдрах и плавно опусти грудную клетку до исходного наклона.');
    add('sun', 'yoga-forward-fold', 'Наклон вперёд с опорой', 5, forwardFold);
    move('sun', '04', 'Поднимись из наклона', 8, 'Слегка согни колени и подними корпус, оставляя ладони на бёдрах. В устойчивой стойке плавно подними руки до удобной высоты.');
    add('sun', 'yoga-hands-up', 'Руки вверх', 5, handsUp);
    move('sun', '05', 'Опусти руки в Гору', 5, 'Плавно опусти руки и задержись в устойчивой стойке на двух стопах.');
    poseMountain('sun', 6);
  }

  move('warriors', '07', 'Освободи место для шага назад', 20, 'Вернись в стойку на двух стопах. Оставь место для шага назад.');
  const warriors = [
    {
      name: 'Воин I', id: 'yoga-warrior-1', stance: 'Оставь заднюю пятку на полу, слегка развернув носок наружу.',
      instructions: 'Мягко согни переднее колено по направлению носка. Разверни грудь вперёд настолько, насколько удобно. Оставь руки на тазе или коснись стены ближайшей ладонью, если она в пределах досягаемости. Дыши ровно.',
    },
    {
      name: 'Воин II', id: 'yoga-warrior-2', stance: 'Направь переднюю стопу вдоль коврика, а заднюю примерно поперёк.',
      instructions: 'Мягко согни переднее колено по направлению носка и раскрой грудь к длинному краю коврика. Вытяни руки в стороны на удобной высоте или положи их на таз. Дыши свободно.',
    },
  ];
  for (const warrior of warriors) {
    for (const side of sides) {
      move('warriors', '06', `Шаг в позу «${warrior.name}» · ${side.front} впереди`, 10,
        `Из Горы отступи ${side.back} назад. ${warrior.stance} Согни переднее колено после установки стоп.`);
      add('warriors', warrior.id, `${warrior.name} · ${side.front} впереди`, 15, warrior.instructions);
      move('warriors', '06', 'Вернись из Воина в Гору', 10, 'Уменьши сгиб переднего колена и вернись шагом в Гору.');
      poseMountain('warriors', 5);
    }
  }

  move('balance', '07', 'Подойди к стене', 20, 'Подойди к свободному участку стены, встань к ней боком и проверь, что ладонь достаёт до опоры.');
  add('balance', yogaCatalogIds[0], 'Ходьба пятка к носку у стены', 20,
    'Встань рядом со стеной и смотри вперёд. Ставь пятку перед носком другой стопы, чередуя ноги. После пятого шага остановись на двух стопах, при необходимости касаясь стены. Дыши в ритме шагов.',
    { dose: { kind: 'reps', sets: 1, reps: 5, restSeconds: 0 } });
  move('balance', '08', 'Остановись после ходьбы', 10, 'Поставь стопы рядом на удобной ширине и положи ладонь на стену.');
  add('balance', 'yoga-tree', 'Дерево у стены · на правой ноге', 12, tree);
  move('balance', '09', 'Поменяй опорную ногу', 10, 'Верни свободную стопу на пол. Через устойчивую стойку перенеси вес на вторую ногу. При необходимости повернись небольшими шагами и заново найди опору рукой.');
  add('balance', 'yoga-tree', 'Дерево у стены · на левой ноге', 12, tree);
  move('balance', '10', 'Повернись лицом к стене', 10, 'Поставь обе стопы на пол. Небольшими шагами повернись к стене и положи на неё обе ладони.');

  add('stretch', yogaCatalogIds[1], 'Растяжка икры · правая нога сзади', 12, calfStretch);
  move('stretch', 'calf-side', 'Поменяй ноги у стены', 8, 'Верни заднюю стопу вперёд. Через устойчивую стойку поменяй ноги.');
  add('stretch', yogaCatalogIds[1], 'Растяжка икры · левая нога сзади', 12, calfStretch);
  move('stretch', '11', 'Повернись правым боком к стене', 20, 'Верни заднюю стопу вперёд и выпрямись. Небольшими шагами повернись правым боком к стене, положи на неё правую ладонь и выставь правую пятку вперёд.');
  add('stretch', 'yoga-hamstring', 'Растяжка задней поверхности бедра · правая пятка вперёд', 12, hamstringStretch);
  move('stretch', 'hamstring-side', 'Повернись левым боком к стене', 12, 'Выпрямись, верни обе стопы под себя, небольшими шагами повернись левым боком к стене и выставь левую пятку вперёд.');
  add('stretch', 'yoga-hamstring', 'Растяжка задней поверхности бедра · левая пятка вперёд', 12, hamstringStretch);
  move('stretch', '12', 'Вернись к коврику', 20, 'Выпрямись и верни выставленную стопу под себя. В устойчивой стойке отпусти стену, подойди к коврику и остановись на обеих стопах.');

  function star() {
    add('moon', 'yoga-star', 'Звезда', 5, 'Встань в удобную широкую стойку лицом к длинному краю коврика. Вытяни руки в стороны до удобной высоты. Оставь колени мягкими и дыши свободно.');
  }

  function goddessAndReturn() {
    move('moon', '15', 'Перейди из Звезды в Богиню', 5, 'Слегка разверни носки наружу, затем мягко согни колени по направлению носков.');
    add('moon', 'yoga-goddess', 'Богиня', 12, 'Оставь корпус вертикальным, а пятки на полу. Положи руки на таз или согни локти на удобной высоте. Дыши свободно.');
    move('moon', '15', 'Вернись в Звезду', 5, 'Сначала выпрямись, затем шагом или перестановкой верни стопы в положение Звезды.');
    star();
  }

  poseMountain('moon', 10);
  for (const side of sides) {
    move('moon', '13', `Начни наклон ${side.direction}`, 5, 'Из Горы подними руки до удобной высоты или оставь одну ладонь на боку. Удлини корпус и слегка наклонись в указанную сторону.');
    add('moon', 'yoga-side-bend', `Боковой наклон ${side.direction}`, 10, 'Сохрани вес на обеих стопах и грудь направленной вперёд. Дыши свободно.');
    move('moon', '13', 'Вернись в центр', 5, 'Плавно вернись в центр с опорой на обе стопы.');
  }
  move('moon', '14', 'Перейди в широкую стойку', 10, 'Небольшими шагами развернись к длинному краю коврика и шагни в удобную широкую стойку.');
  star();
  goddessAndReturn();
  for (const side of sides) {
    const support = useBlock ? 'Положи нижнюю ладонь на заранее поставленный блок.' : 'Легко коснись голени нижней ладонью.';
    move('moon', '16', `Перейди в Треугольник ${side.direction}`, 12,
      `Из Звезды опусти руки. Переставь стопу со стороны наклона носком вдоль коврика, вторую слегка поверни внутрь. ${useBlock ? `Поставь блок рядом с ${side.foot} под нижним плечом на доступную высоту. ` : ''}Войди в неглубокий наклон. ${support}`);
    add('moon', 'yoga-triangle', `Треугольник ${side.direction}`, 12,
      `Потяни корпус в сторону развёрнутой стопы. ${support} Положи другую руку на таз. Сохрани вес на обеих стопах, смотри прямо или вниз и дыши свободно.`);
    move('moon', '16', 'Поднимись из Треугольника', 12,
      `Поднимись и верни стопы в Звезду.${useBlock && side === sides[0] ? ' В устойчивой стойке переставь блок для следующей стороны.' : ''}`);
    star();
  }
  goddessAndReturn();
  move('moon', '14', 'Верни стопы на ширину таза', 10, 'Опусти руки и спокойно верни стопы на ширину таза.');
  poseMountain('moon', 10);

  move('shavasana', '17', 'Устройся на коврике', 30, 'Если тебе удобно самостоятельно сесть на коврик, опустись привычным способом. Сидя, плавно ляг через бок и повернись на спину. Если спуск неудобен, заверши практику стоя.');
  add('shavasana', 'yoga-shavasana', 'Шавасана', 90, 'Устройся на спине. Положи руки свободно вдоль корпуса, ноги оставь в удобном положении. Отдыхай, сохраняя естественное дыхание. Глаза можно оставить открытыми.');
  move('shavasana', '18', 'Выйди из шавасаны через бок', 30, 'Согни колени, повернись на удобный бок и сделай паузу. С опорой на руки спокойно поднимись и закончи практику сидя, когда будешь готова.');

  const items = yogaSections.flatMap((section) => sections[section]);
  const estimatedSeconds = items.filter((item) => !isShavasana(item)).reduce((sum, item) => sum + item.estimatedSeconds, 0);
  return {
    schemaVersion: 1, catalogVersion, id: crypto.randomUUID(), title: 'Йога',
    categories: ['mobility'], requestedMinutes: Math.ceil(estimatedSeconds / 60), estimatedSeconds, items, yoga: { useBlock },
  };
}
