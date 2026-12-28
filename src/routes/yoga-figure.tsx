import { Text, UnstyledButton } from '@mantine/core';
import { Images, ZoomIn } from 'lucide-react';
import { useState } from 'react';
import layout from '../app/layout.module.css';
import { approvedExercises } from '../data/catalog';
import type { WorkoutItem, WorkoutPlan } from '../domain/workout';
import { yogaCatalogIds } from '../domain/yoga';
import styles from './workout.module.css';

// Both saved and new yoga plans prescribe the right side first, then the left.
function poseSide(plan: WorkoutPlan, item: WorkoutItem) {
  const pair = plan.items.filter((step) => step.exerciseId === item.exerciseId);
  if (pair.length !== 2) return;
  return pair[0]?.id === item.id ? 'right' : pair[1]?.id === item.id ? 'left' : null;
}

export function yogaIllustration(plan: WorkoutPlan, item: WorkoutItem, images = __MNLO_YOGA_IMAGES__) {
  if (!plan.yoga || !item.yoga || item.yoga.transition) return;
  let slug = item.exerciseId;
  if (slug === yogaCatalogIds[0]) slug = 'yoga-tandem-walk';
  if (slug === yogaCatalogIds[1]) {
    const side = poseSide(plan, item);
    if (side) slug = `yoga-calf-${side}`;
  }
  if (slug === 'yoga-triangle' && plan.yoga.useBlock) slug = 'yoga-triangle-block';
  const pose = images.find((entry) => entry.slug === slug);
  if (!pose) {
    const exercise = approvedExercises.get(item.exerciseId);
    if (exercise) return { image: exercise.image, imageAlt: exercise.imageAlt, draft: false, mirror: false };
    return;
  }
  if (!pose.sourceSide) return { ...pose, mirror: false };

  const side = poseSide(plan, item);
  if (!side) return;
  return { ...pose, mirror: pose.sourceSide !== side };
}

type Frame = NonNullable<ReturnType<typeof yogaIllustration>>;

export function transitionFrames(plan: WorkoutPlan, item: WorkoutItem, images = __MNLO_YOGA_IMAGES__): Frame[] {
  if (!plan.yoga || !item.yoga?.transition) return [];
  const index = plan.items.findIndex(({ id }) => id === item.id);
  if (index < 0) return [];
  const previous = plan.items[index - 1];
  const next = plan.items[index + 1];
  const from = previous && yogaIllustration(plan, previous, images);
  const to = next && yogaIllustration(plan, next, images);
  function frame(name: string, mirror = false) {
    const source = images.find(({ slug }) => slug === `yoga-${name}`);
    return source && { ...source, mirror };
  }
  // An incomplete sequence can hide a change of support.
  function sequence(...frames: (Frame | undefined)[]) {
    return frames.every((entry): entry is Frame => Boolean(entry)) ? frames : [];
  }
  const mountain = frame('mountain');
  switch (item.exerciseId) {
    case 'yoga-transition-02':
    case 'yoga-transition-04':
      return sequence(from, frame('hands-thighs'), to);
    case 'yoga-transition-03':
    case 'yoga-transition-05':
      return sequence(from, to);
    case 'yoga-transition-06': {
      const entering = next?.exerciseId.startsWith('yoga-warrior-');
      const warrior = entering ? next : previous;
      const pose = entering ? to : from;
      if (!warrior || !pose || !warrior.exerciseId.startsWith('yoga-warrior-')) return [];
      const ready = frame(warrior.exerciseId.slice('yoga-'.length) + '-ready', pose.mirror);
      return entering ? sequence(mountain, ready, pose) : sequence(pose, ready, mountain);
    }
    case 'yoga-transition-07':
      return item.yoga.section === 'balance' ? sequence(mountain, frame('wall-side')) : [];
    case 'yoga-transition-08':
      return sequence(frame('heel-to-toe'), frame('wall-side'));
    case 'yoga-transition-09':
      return sequence(from, frame('wall-side'), frame('wall-side', true), to);
    case 'yoga-transition-10':
      return sequence(from, frame('wall-side', true), frame('wall-front'));
    case 'yoga-transition-calf-side':
      return sequence(frame('calf-right'), frame('wall-front'), frame('calf-left'));
    case 'yoga-transition-11':
      return sequence(frame('calf-left'), frame('wall-front'), frame('wall-side'), to);
    case 'yoga-transition-hamstring-side':
      return sequence(from, frame('wall-side'), frame('wall-side', true), to);
    case 'yoga-transition-12':
      return sequence(from, frame('wall-side', true), mountain);
    case 'yoga-transition-13':
    case 'yoga-transition-14':
      // Some returns to the centre lead straight into a second transition.
      return sequence(previous?.yoga?.transition ? mountain : from, next?.yoga?.transition ? mountain : to);
    case 'yoga-transition-15':
      return sequence(from, frame('goddess-ready'), to);
    case 'yoga-transition-16': {
      const triangle = next?.exerciseId === 'yoga-triangle' ? to : from;
      const ready = plan.yoga.useBlock ? 'triangle-block-ready' : 'warrior-2-ready';
      return sequence(from, frame(ready, triangle?.mirror), to);
    }
    case 'yoga-transition-17':
      return sequence(frame('seated'), frame('side-rest'), to);
    case 'yoga-transition-18':
      return sequence(from, frame('knees-bent'), frame('side-rest'), frame('seated'));
    default:
      return [];
  }
}

export function YogaFigure({ plan, item, onOpen }: {
  plan: WorkoutPlan;
  item: WorkoutItem;
  onOpen?: () => void;
}) {
  const [failed, setFailed] = useState(false);
  const [current, setCurrent] = useState(0);
  if (item.yoga?.transition) {
    if (failed) return <Text role="status">Не удалось загрузить кадры перехода.</Text>;
    const frames = transitionFrames(plan, item);
    const selected = frames[current];
    if (!selected) return null;
    if (onOpen) {
      return (
        <UnstyledButton className={styles.yogaThumbnail} onClick={onOpen} aria-haspopup="dialog"
          aria-label={`Посмотреть переход · ${item.nameSnapshot}`}>
          <span><Images size={16} aria-hidden="true" />{frames.length} кадра</span>
        </UnstyledButton>
      );
    }
    const label = current === 0 ? 'Исходное положение'
      : current === frames.length - 1 ? 'Конечное положение' : 'Переход';
    return (
      <figure className={styles.yogaFigure}>
        <div className={styles.frames} role="group" aria-label="Кадры перехода">
          {frames.map((entry, i) => (
            <UnstyledButton key={i} aria-pressed={i === current} onClick={() => setCurrent(i)}
              aria-label={`Кадр ${i + 1} из ${frames.length}. ${entry.imageAlt}`}>
              <img src={import.meta.env.BASE_URL + entry.image} alt="" width={72} height={72}
                className={entry.mirror ? styles.mirror : undefined} onError={() => setFailed(true)} />
            </UnstyledButton>
          ))}
        </div>
        <Text component="figcaption" aria-live="polite" size="sm" ta="center" className={layout.muted}>
          {selected.draft ? 'Эскиз' : 'Кадр'} {current + 1} из {frames.length} · {label}
        </Text>
        <img key={current} src={import.meta.env.BASE_URL + selected.image} alt={selected.imageAlt}
          width={768} height={768} className={selected.mirror ? styles.mirror : undefined}
          onError={() => setFailed(true)} />
      </figure>
    );
  }
  const pose = yogaIllustration(plan, item);
  if (!pose || failed) return null;
  const image = (
    <img src={import.meta.env.BASE_URL + pose.image} alt={pose.imageAlt}
      loading={onOpen ? 'lazy' : 'eager'} width={768} height={768}
      className={pose.mirror ? styles.mirror : undefined} onError={() => setFailed(true)} />
  );
  if (onOpen) {
    return (
      <UnstyledButton className={styles.yogaThumbnail} onClick={onOpen} aria-haspopup="dialog"
        aria-label={`Увеличить ${pose.draft ? 'эскиз' : 'иллюстрацию'} · ${item.nameSnapshot}`}>
        {image}
        <span><ZoomIn size={16} aria-hidden="true" />{pose.draft && 'Эскиз'}</span>
      </UnstyledButton>
    );
  }
  return (
    <figure className={styles.yogaFigure}>
      {image}
      {pose.draft && <Text component="figcaption" size="sm" ta="center" className={layout.muted}>Эскиз</Text>}
    </figure>
  );
}
