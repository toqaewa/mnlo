type PoseImage = {
  slug: string;
  imageAlt: string;
  sourceSide?: 'left' | 'right';
} & ({ reviewStatus: 'draft' } | { reviewStatus: 'approved'; reviewer: string });

// The side is the model's, as defined for each pose in docs/V2_YOGA_REVIEW.md.
const poses: PoseImage[] = [
  { slug: 'yoga-mountain', reviewStatus: 'draft',
    imageAlt: 'Женщина стоит прямо, стопы на ширине таза, руки опущены.' },
  { slug: 'yoga-hands-up', reviewStatus: 'draft',
    imageAlt: 'Обе руки подняты вперёд и вверх, стопы стоят на полу.' },
  { slug: 'yoga-forward-fold', reviewStatus: 'draft',
    imageAlt: 'Корпус наклонён вперёд, таз отведён назад, ладони на бёдрах.' },
  { slug: 'yoga-half-lift', reviewStatus: 'draft',
    imageAlt: 'Грудная клетка приподнята относительно наклона, ладони остаются на бёдрах.' },
  { slug: 'yoga-warrior-1', reviewStatus: 'draft', sourceSide: 'left',
    imageAlt: 'Одна нога впереди, переднее колено согнуто, обе руки на тазе.' },
  { slug: 'yoga-warrior-2', reviewStatus: 'draft', sourceSide: 'left',
    imageAlt: 'В широкой стойке одно колено согнуто, руки разведены в стороны.' },
  { slug: 'yoga-tree', reviewStatus: 'draft', sourceSide: 'right',
    imageAlt: 'Одна ладонь на стене, носок свободной ноги на полу у опорной стопы.' },
  { slug: 'yoga-hamstring', reviewStatus: 'draft', sourceSide: 'left',
    imageAlt: 'Ладонь касается стены, одна пятка выставлена вперёд, корпус слегка наклонён.' },
  { slug: 'yoga-side-bend', reviewStatus: 'draft', sourceSide: 'left',
    imageAlt: 'Корпус наклонён в сторону, одна рука над головой, другая на боку.' },
  { slug: 'yoga-star', reviewStatus: 'draft',
    imageAlt: 'В широкой стойке обе руки вытянуты в стороны.' },
  { slug: 'yoga-goddess', reviewStatus: 'draft',
    imageAlt: 'Носки направлены наружу, колени согнуты, корпус вертикален, руки на тазе.' },
  { slug: 'yoga-triangle', reviewStatus: 'draft', sourceSide: 'left',
    imageAlt: 'Корпус наклонён к развёрнутой стопе, нижняя ладонь касается голени, другая рука на тазе.' },
  { slug: 'yoga-triangle-block', reviewStatus: 'draft', sourceSide: 'left',
    imageAlt: 'Нижняя ладонь на блоке у развёрнутой стопы, другая рука на тазе.' },
  { slug: 'yoga-shavasana', reviewStatus: 'draft',
    imageAlt: 'Женщина лежит на спине на коврике, руки вытянуты вдоль тела, ноги слегка разведены.' },
  { slug: 'yoga-hands-thighs', reviewStatus: 'draft',
    imageAlt: 'Обе ладони на передней поверхности бёдер выше коленей, корпус чуть наклонён.' },
  { slug: 'yoga-warrior-1-ready', reviewStatus: 'draft',
    imageAlt: 'Одна нога впереди, обе стопы на полу, корпус направлен вперёд, руки на тазе.' },
  { slug: 'yoga-warrior-2-ready', reviewStatus: 'draft',
    imageAlt: 'В широкой стойке одна стопа развёрнута в сторону, корпус обращён вперёд, обе руки на тазе.' },
  { slug: 'yoga-wall-side', reviewStatus: 'draft',
    imageAlt: 'Женщина стоит боком к стене, опирается на обе стопы и касается стены одной ладонью.' },
  { slug: 'yoga-wall-front', reviewStatus: 'draft',
    imageAlt: 'Женщина стоит лицом к стене, обе стопы рядом на полу, обе ладони на стене.' },
  { slug: 'yoga-goddess-ready', reviewStatus: 'draft',
    imageAlt: 'В широкой стойке носки слегка развёрнуты наружу, ноги выпрямлены, руки на тазе.' },
  { slug: 'yoga-seated', reviewStatus: 'draft',
    imageAlt: 'Женщина сидит на коврике с согнутыми коленями и опирается на руки.' },
  { slug: 'yoga-side-rest', reviewStatus: 'draft',
    imageAlt: 'Женщина лежит на боку с согнутыми коленями, одна ладонь на коврике перед грудью.' },
  { slug: 'yoga-knees-bent', reviewStatus: 'draft',
    imageAlt: 'Женщина лежит на спине, колени согнуты, обе стопы стоят на коврике.' },
  { slug: 'yoga-heel-to-toe', reviewStatus: 'draft',
    imageAlt: 'После шага у стены одна стопа перед другой, ладонь касается стены.' },
  { slug: 'yoga-calf-right', reviewStatus: 'draft',
    imageAlt: 'Обе ладони на стене, правая нога сзади, пятка на полу.' },
  { slug: 'yoga-calf-left', reviewStatus: 'draft',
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
