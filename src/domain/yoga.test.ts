import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import { approvedExercises, exerciseCatalog } from '../data/catalog';
import {
  createWorkoutSession, sessionPlanSteps, sessionStats, updateWorkoutSession, workoutSessionSchema,
  type WorkoutSession,
} from './player/session';
import { yogaSections } from './workout';
import { createYogaPlan, isShavasana, shavasanaSeconds, yogaCatalogIds } from './yoga';

function start(useBlock = false) {
  return createWorkoutSession(createYogaPlan(exerciseCatalog.version, useBlock), crypto.randomUUID(), 1000, new Set());
}

function current(session: WorkoutSession) {
  const step = session.progress.steps.find(({ item }) => item.id === session.progress.currentId);
  if (!step) throw new Error('Yoga step is missing');
  return step;
}

function advanceThrough(session: WorkoutSession) {
  for (const step of sessionPlanSteps(session)) {
    if (step.status !== 'pending') continue;
    expect(current(session).item.id).toBe(step.item.id);
    const { dose, yoga } = step.item;
    const now = 1000 + session.version * 100_000;
    const timed = dose.kind === 'timed' && !yoga?.transition;
    if (timed) session = updateWorkoutSession(session, { type: 'start-timer' }, now);
    session = updateWorkoutSession(session, { type: 'confirm', restHintsEnabled: true },
      timed ? now + dose.durationSeconds * 1000 : now);
  }
  expect(session.progress.currentId).toBeNull();
  return session;
}

describe('yoga V2', () => {
  it('keeps the approved order, both sides, and time estimates', () => {
    const plan = createYogaPlan(exerciseCatalog.version);
    const bySection = (section: typeof yogaSections[number]) => plan.items.filter(({ yoga }) => yoga?.section === section);
    expect([...new Set(plan.items.map(({ yoga }) => yoga?.section))]).toEqual([...yogaSections]);
    expect(yogaSections.map((section) => bySection(section).reduce((sum, item) => sum + item.estimatedSeconds, 0)))
      .toEqual([30, 130, 180, 94, 108, 221, 150]);
    expect(plan.estimatedSeconds).toBe(763);
    expect(plan.estimatedSeconds + shavasanaSeconds(plan)).toBe(913);
    expect(new Set(plan.items.map(({ id }) => id)).size).toBe(plan.items.length);
    expect(bySection('sun').filter(({ exerciseId }) => exerciseId === 'yoga-half-lift')).toHaveLength(2);
    expect(bySection('warriors').filter(({ exerciseId }) => exerciseId.startsWith('yoga-warrior')).map(({ nameSnapshot }) => nameSnapshot))
      .toEqual([
        'Воин I · правая нога впереди', 'Воин I · левая нога впереди',
        'Воин II · правая нога впереди', 'Воин II · левая нога впереди',
      ]);
    expect(bySection('balance').filter(({ exerciseId }) => exerciseId === 'yoga-tree').map(({ nameSnapshot }) => nameSnapshot))
      .toEqual(['Дерево у стены · на правой ноге', 'Дерево у стены · на левой ноге']);
    expect(bySection('stretch').filter(({ exerciseId }) => exerciseId === yogaCatalogIds[1]).map(({ estimatedSeconds }) => estimatedSeconds))
      .toEqual([12, 12]);
    expect(bySection('moon').filter(({ exerciseId }) => exerciseId === 'yoga-triangle').map(({ nameSnapshot }) => nameSnapshot))
      .toEqual(['Треугольник вправо', 'Треугольник влево']);
    expect(yogaCatalogIds.every((id) => approvedExercises.has(id))).toBe(true);
    expect(plan.items.filter(({ exerciseId }) => approvedExercises.has(exerciseId))
      .map(({ exerciseId }) => exerciseId)).toEqual([yogaCatalogIds[0], yogaCatalogIds[1], yogaCatalogIds[1]]);
  });

  it('changes the support instructions on both sides when a yoga block is selected', () => {
    const defaultPlan = createYogaPlan(exerciseCatalog.version);
    const optionalBlock = createYogaPlan(exerciseCatalog.version, true);
    expect(optionalBlock.yoga?.useBlock).toBe(true);
    expect(optionalBlock.items.map(({ exerciseId, dose }) => ({ exerciseId, dose })))
      .toEqual(defaultPlan.items.map(({ exerciseId, dose }) => ({ exerciseId, dose })));
    const triangles = (session: typeof defaultPlan) =>
      session.items.filter(({ exerciseId }) => exerciseId === 'yoga-triangle').map(({ yoga }) => yoga?.instructions);
    expect(triangles(defaultPlan).every((instructions) => instructions?.includes('голени'))).toBe(true);
    expect(triangles(optionalBlock).every((instructions) => instructions?.includes('блок'))).toBe(true);
    expect(optionalBlock.items.some(({ yoga }) => yoga?.instructions.includes('переставь блок'))).toBe(true);
  });

  it('confirms transitions without a timer and restores a paused hold before ending it early', () => {
    const session = start(true);
    expect(updateWorkoutSession(session, { type: 'start-timer' }, 1000)).toBe(session);
    const mountain = updateWorkoutSession(session, { type: 'confirm' }, 1300);
    expect(sessionStats(mountain).exercises).toBe(0);
    expect(current(mountain).item.exerciseId).toBe('yoga-mountain');
    expect(updateWorkoutSession(mountain, { type: 'confirm' }, 1300)).toBe(mountain);
    const counting = updateWorkoutSession(mountain, { type: 'start-timer' }, 2000);
    const paused = updateWorkoutSession(counting, { type: 'pause' }, 5000);
    const restored = v.parse(workoutSessionSchema, JSON.parse(JSON.stringify(paused)));
    expect(restored.plan.yoga?.useBlock).toBe(true);
    expect(current(restored).item.yoga?.instructions).toEqual(current(mountain).item.yoga?.instructions);
    expect(current(restored).timer?.clock).toMatchObject({ state: 'paused', remainingMs: 7000 });
    const resumed = updateWorkoutSession(restored, { type: 'resume' }, 60_000);
    const next = updateWorkoutSession(resumed, { type: 'confirm' }, 61_000);
    expect(sessionStats(next).exercises).toBe(1);
    expect(current(next).item.exerciseId).toBe('yoga-hands-up');
    const finished = updateWorkoutSession(next, { type: 'finish', cancel: false }, 61_500);
    expect(finished.status).toBe('completed');
    expect(finished.progress.earlyFinish).toBe(true);
    expect(sessionStats(finished).exercises).toBe(1);
  });

  it('finishes standing without recording optional poses as skipped or ending early', () => {
    const session = start();
    const optional = session.plan.items.find(isShavasana)!;
    expect(updateWorkoutSession(session, { type: 'start-shavasana' }, 1500)).toBe(session);
    expect(updateWorkoutSession(session, { type: 'go-to', itemId: optional.id }, 1500)).toBe(session);

    const moonComplete = advanceThrough(session);
    const finishTime = 1000 + moonComplete.version * 100_000;
    expect(sessionStats(moonComplete).pending).toBe(0);
    expect(moonComplete.progress.restHints).toBeUndefined();
    const standing = updateWorkoutSession(moonComplete, { type: 'finish', cancel: false }, finishTime);
    expect(standing.status).toBe('completed');
    expect(standing.progress.earlyFinish).toBe(false);
    expect(sessionPlanSteps(standing).some(({ item }) => isShavasana(item))).toBe(false);
    expect(v.safeParse(workoutSessionSchema, standing).success).toBe(true);
  });

  it('restores a choice to enter shavasana and can complete its exit through the side', () => {
    const ready = advanceThrough(start());
    const time = 1000 + ready.version * 100_000;
    const choosingPaused = updateWorkoutSession(ready, { type: 'pause' }, time);
    expect(updateWorkoutSession(choosingPaused, { type: 'start-shavasana' }, time + 1)).toBe(choosingPaused);
    const branch = updateWorkoutSession(ready, { type: 'start-shavasana' }, time);
    const restored = v.parse(workoutSessionSchema, JSON.parse(JSON.stringify(branch)));
    expect(restored.progress.shavasanaStarted).toBe(true);
    expect(current(restored).item).toMatchObject({ exerciseId: 'yoga-transition-17', estimatedSeconds: 30 });
    const seated = advanceThrough(restored);
    const finished = updateWorkoutSession(seated, { type: 'finish', cancel: false }, 1000 + seated.version * 100_000);
    expect(finished.status).toBe('completed');
    expect(finished.progress.earlyFinish).toBe(false);
    expect(sessionPlanSteps(finished).filter(({ item }) => isShavasana(item)).map(({ status }) => status))
      .toEqual(['completed', 'completed', 'completed']);
    expect(v.safeParse(workoutSessionSchema, finished).success).toBe(true);
  });
});
