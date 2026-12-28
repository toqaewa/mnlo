type PoseImage = {
  slug: string;
  imageAlt: string;
  sourceSide?: 'left' | 'right';
} & ({ reviewStatus: 'draft' } | { reviewStatus: 'approved'; reviewer: string });

const approved = { reviewStatus: 'approved', reviewer: 'Владелица проекта' } as const;

// The side is the model's, as defined for each pose in docs/V2_YOGA_REVIEW.md.
const poses: PoseImage[] = [
  { slug: 'yoga-mountain', ...approved,
    imageAlt: 'Женщина стоит прямо, стопы на ширине таза, руки опущены.' },
  { slug: 'yoga-hands-up', ...approved,
    imageAlt: 'Обе руки подняты вперёд и вверх, стопы стоят на полу.' },
  { slug: 'yoga-forward-fold', ...approved,
    imageAlt: 'Корпус наклонён вперёд, таз отведён назад, ладони на бёдрах.' },
  { slug: 'yoga-half-lift', ...approved,
    imageAlt: 'Грудная клетка приподнята относительно наклона, ладони остаются на бёдрах.' },
  { slug: 'yoga-warrior-1', ...approved, sourceSide: 'left',
    imageAlt: 'Одна нога впереди, переднее колено согнуто, обе руки на тазе.' },
  { slug: 'yoga-warrior-2', ...approved, sourceSide: 'left',
    imageAlt: 'В широкой стойке одно колено согнуто, руки разведены в стороны.' },
  { slug: 'yoga-tandem-walk', ...approved,
    imageAlt: 'Женщина босиком идёт вдоль стены, ставя пятку одной ноги перед носком другой.' },
  { slug: 'yoga-tree', ...approved, sourceSide: 'right',
    imageAlt: 'Одна ладонь на стене, носок свободной ноги на полу у опорной стопы.' },
  { slug: 'yoga-hamstring', ...approved, sourceSide: 'left',
    imageAlt: 'Ладонь касается стены, одна пятка выставлена вперёд, корпус слегка наклонён.' },
  { slug: 'yoga-side-bend', ...approved, sourceSide: 'left',
    imageAlt: 'Корпус наклонён в сторону, одна рука над головой, другая на боку.' },
  { slug: 'yoga-star', ...approved,
    imageAlt: 'В широкой стойке обе руки вытянуты в стороны.' },
  { slug: 'yoga-goddess', ...approved,
    imageAlt: 'Носки направлены наружу, колени согнуты, корпус вертикален, руки на тазе.' },
  { slug: 'yoga-triangle', ...approved, sourceSide: 'left',
    imageAlt: 'Корпус наклонён к развёрнутой стопе, нижняя ладонь касается голени, другая рука на тазе.' },
  { slug: 'yoga-triangle-block', ...approved, sourceSide: 'left',
    imageAlt: 'Нижняя ладонь на блоке у развёрнутой стопы, другая рука на тазе.' },
  { slug: 'yoga-shavasana', ...approved,
    imageAlt: 'Женщина лежит на спине на коврике, руки вытянуты вдоль тела, ноги слегка разведены.' },
  { slug: 'yoga-hands-thighs', ...approved,
    imageAlt: 'Обе ладони на передней поверхности бёдер выше коленей, корпус чуть наклонён.' },
  { slug: 'yoga-warrior-1-ready', ...approved,
    imageAlt: 'Одна нога впереди, обе стопы на полу, корпус направлен вперёд, руки на тазе.' },
  { slug: 'yoga-warrior-2-ready', ...approved,
    imageAlt: 'В широкой стойке одна стопа развёрнута в сторону, корпус обращён вперёд, обе руки на тазе.' },
  { slug: 'yoga-triangle-block-ready', ...approved,
    imageAlt: 'Женщина стоит прямо, руки на тазе. Рядом с развёрнутой стопой стоит йога-блок.' },
  { slug: 'yoga-wall-side', ...approved,
    imageAlt: 'Женщина стоит боком к стене, опирается на обе стопы и касается стены одной ладонью.' },
  { slug: 'yoga-wall-front', ...approved,
    imageAlt: 'Женщина стоит лицом к стене, обе стопы рядом на полу, обе ладони на стене.' },
  { slug: 'yoga-goddess-ready', ...approved,
    imageAlt: 'В широкой стойке носки слегка развёрнуты наружу, ноги выпрямлены, руки на тазе.' },
  { slug: 'yoga-seated', ...approved,
    imageAlt: 'Женщина сидит на коврике с согнутыми коленями и опирается на руки.' },
  { slug: 'yoga-side-rest', ...approved,
    imageAlt: 'Женщина лежит на боку с согнутыми коленями, одна ладонь на коврике перед грудью.' },
  { slug: 'yoga-knees-bent', ...approved,
    imageAlt: 'Женщина лежит на спине, колени согнуты, обе стопы стоят на коврике.' },
  { slug: 'yoga-heel-to-toe', ...approved,
    imageAlt: 'После шага у стены одна стопа перед другой, ладонь касается стены.' },
  { slug: 'yoga-calf-right', ...approved,
    imageAlt: 'Обе ладони на стене, правая нога сзади, пятка на полу.' },
  { slug: 'yoga-calf-left', ...approved,
    imageAlt: 'Обе ладони на стене, левая нога сзади, пятка на полу.' },
];

export function selectYogaImages(includeDrafts: boolean, entries = poses) {
  return entries.filter((entry) => includeDrafts || entry.reviewStatus === 'approved').map((entry) => {
    const { slug, imageAlt, sourceSide } = entry;
    if (!/^yoga-[a-z0-9-]+$/.test(slug) || !imageAlt.trim() ||
      (entry.reviewStatus === 'approved' && !entry.reviewer.trim())) {
      throw new Error(`Проверьте описание и статус иллюстрации: ${slug}`);
    }
    const draft = entry.reviewStatus === 'draft';
    const image = draft ? `docs/illustration-drafts/yoga-v21/${slug}.png` : `exercises/${slug}.webp`;
    return { slug, image, imageAlt, sourceSide, draft };
  });
}
