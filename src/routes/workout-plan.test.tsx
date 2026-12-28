import { MantineProvider } from '@mantine/core';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { approvedExercises } from '../data/catalog';
import { createWorkoutSession } from '../domain/player/session';
import { planExercise } from '../domain/workout-engine/workout-item';
import { WorkoutPlanSections } from './workout-plan';

it('keeps per-side reps in old programs and snapshots them for new sessions', () => {
  const exercise = approvedExercises.get('dead-bug')!;
  const item = { ...planExercise(exercise, 'main'), id: crypto.randomUUID() };
  const plan = {
    schemaVersion: 1 as const, catalogVersion: 'v1-catalog-55', id: crypto.randomUUID(),
    title: 'Кор', categories: [...exercise.categories], requestedMinutes: 30,
    estimatedSeconds: item.estimatedSeconds, items: [item],
  };
  const legacy = { ...plan, items: [{ ...item, exerciseProfile: undefined }] };
  const html = renderToStaticMarkup(
    <MantineProvider><WorkoutPlanSections plan={legacy} openTechnique={() => {}} /></MantineProvider>,
  );
  expect(html).toContain('повторений на сторону');
  const session = createWorkoutSession(plan, crypto.randomUUID(), 1000, new Set());
  expect(session.progress.steps[0]?.unilateral).toBe(true);
});
