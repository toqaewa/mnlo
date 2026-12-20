import { Stack, Text, Title } from '@mantine/core';
import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import layout from '../app/layout.module.css';
import { approvedExercises, exerciseCatalog } from '../data/catalog';
import { workoutPhases, type WorkoutItem, type WorkoutPlan } from '../domain/workout';
import styles from './workout.module.css';

export const phaseLabels = { warmup: 'Разминка', main: 'Основная часть', cooldown: 'Заминка' };

export function formatWorkoutTime(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  if (!minutes) return `${remainder} сек`;
  return remainder ? `${minutes} мин ${remainder} сек` : `${minutes} мин`;
}

export function WorkoutPlanSections({ plan, actions }: { plan: WorkoutPlan; actions?: (item: WorkoutItem) => ReactNode }) {
  return (
    <>
      {workoutPhases.map((phase) => {
        const items = plan.items.filter((item) => item.phase === phase);
        return (
          <Stack key={phase} className={layout.section} gap="sm">
            <Title order={2}>{phaseLabels[phase]}</Title>
            {items.length > 0 ? (
              <ol className={styles.list} role="list">
                {items.map((item) => {
                  const exercise = approvedExercises.get(item.exerciseId);
                  const dose = item.dose;
                  const perSide = exercise?.unilateral && plan.catalogVersion === exerciseCatalog.version;
                  return (
                    <li key={item.id} className={styles.planItem}>
                      <Stack gap={4}>
                        <Text fw={650}>{item.nameSnapshot}</Text>
                        <Text className={layout.muted} size="sm">
                          {dose.kind === 'reps'
                            ? `${dose.sets} × ${dose.reps} повторений${perSide ? ' на сторону' : ''}`
                            : formatWorkoutTime(dose.durationSeconds)}
                        </Text>
                        <div className={styles.actions}>
                          {exercise && (
                            <Link className={styles.actionLink} to="/exercises/$id" params={{ id: exercise.id }}
                              aria-label={`Техника · ${item.nameSnapshot}`}>Техника</Link>
                          )}
                          {actions?.(item)}
                        </div>
                      </Stack>
                    </li>
                  );
                })}
              </ol>
            ) : <Text className={layout.muted}>В этой части нет упражнений.</Text>}
          </Stack>
        );
      })}
    </>
  );
}
