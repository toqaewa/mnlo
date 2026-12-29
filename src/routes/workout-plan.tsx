import { Button, Modal, Stack, Text, Title } from '@mantine/core';
import { Link } from '@tanstack/react-router';
import { ChevronDown } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import layout from '../app/layout.module.css';
import { approvedExercises } from '../data/catalog';
import type { Exercise } from '../domain/exercise';
import { workoutPhases, yogaSections, type WorkoutItem, type WorkoutPhase, type WorkoutPlan } from '../domain/workout';
import { yogaSectionLabels } from '../domain/yoga';
import styles from './workout.module.css';
import { YogaFigure } from './yoga-figure';

export const phaseLabels = { warmup: 'Разминка', main: 'Основная часть', cooldown: 'Заминка' };

export function formatWorkoutTime(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  if (!minutes) return `${remainder} сек`;
  return remainder ? `${minutes} мин ${remainder} сек` : `${minutes} мин`;
}

export function formatYogaDose({ dose, estimatedSeconds, yoga }: WorkoutItem) {
  if (yoga?.transition) return `Около ${formatWorkoutTime(estimatedSeconds)}`;
  if (dose.kind === 'reps') return `${dose.reps} коротких шагов · около ${formatWorkoutTime(estimatedSeconds)}`;
  return formatWorkoutTime(dose.durationSeconds);
}

export function WorkoutPlanSections({ plan, actions, preview, program, openTechnique }: {
  plan: WorkoutPlan;
  actions?: (item: WorkoutItem) => ReactNode;
  preview?: { openPhases: ReadonlySet<WorkoutPhase> };
  program?: { id: string; phase?: WorkoutPhase };
  openTechnique?: (exercise: Exercise) => void;
}) {
  const [pose, setPose] = useState<WorkoutItem | null>(null);
  if (plan.yoga) {
    const sections = yogaSections.map((section) => {
      const items = plan.items.filter(({ yoga }) => yoga?.section === section);
      if (!items.length) return null;
      const seconds = items.reduce((sum, item) => sum + item.estimatedSeconds, 0);
      return (
        <details key={section} className={`${layout.section} ${styles.checkIn}`}>
          <summary>{yogaSectionLabels[section]} · {formatWorkoutTime(seconds)}</summary>
          <ol className={styles.list} role="list">
            {items.map((item) => (
              <li key={item.id} className={`${styles.planItem} ${styles.yogaRow}`}>
                <div>
                  <Text fw={650}>{item.nameSnapshot}</Text>
                  <Text size="sm" className={layout.muted}>{formatYogaDose(item)}</Text>
                </div>
                <YogaFigure plan={plan} item={item} onOpen={() => setPose(item)} />
              </li>
            ))}
          </ol>
        </details>
      );
    });
    return (
      <>
        {sections}
        <Modal opened={pose !== null} onClose={() => setPose(null)} title={pose?.nameSnapshot}
          closeButtonProps={{ 'aria-label': 'Закрыть' }} centered>
          {pose && <YogaFigure key={pose.id} plan={plan} item={pose} />}
        </Modal>
      </>
    );
  }

  return workoutPhases.map((phase) => {
    const items = plan.items.filter((item) => item.phase === phase);
    const content = items.length > 0 ? (
      <ol className={styles.list} role="list">
        {items.map((item) => {
          const exercise = approvedExercises.get(item.exerciseId);
          const dose = item.dose;
          const perSide = item.exerciseProfile?.unilateral ?? exercise?.unilateral;
          return (
            <li key={item.id} className={styles.planItem}>
              <Stack gap={4}>
                <Text fw={650}>{item.nameSnapshot}</Text>
                <Text className={layout.muted} size="sm">
                  {dose.kind === 'reps'
                    ? `${dose.sets} × ${dose.reps} повторений${perSide ? ' на сторону' : ''}`
                    : formatWorkoutTime(dose.durationSeconds)}
                  {dose.kind === 'reps' && dose.sets > 1 &&
                    ` · отдых ${formatWorkoutTime(dose.restSeconds)}`}
                </Text>
                <div className={styles.actions}>
                  {exercise && (openTechnique ? (
                    <Button type="button" size="sm" variant="subtle" aria-label={`Техника · ${item.nameSnapshot}`}
                      onClick={() => openTechnique(exercise)}>Техника</Button>
                  ) : (
                    <Link className={styles.actionLink} to="/exercises/$id" params={{ id: exercise.id }}
                      search={preview || program ? { planPhase: phase, programId: program?.id } : undefined}
                      aria-label={`Техника · ${item.nameSnapshot}`}>Техника</Link>
                  ))}
                  {actions?.(item)}
                </div>
              </Stack>
            </li>
          );
        })}
      </ol>
    ) : <Text className={layout.muted}>В этой части нет упражнений.</Text>;

    return (
      <details key={phase} className={styles.planPhase} open={preview?.openPhases.has(phase) ?? (program && program.phase === phase)}>
        <summary>
          <Title order={2} className={styles.phaseHeading}>
            <span>{phaseLabels[phase]}</span>
            <Text component="span" size="sm" className={`${layout.muted} ${styles.phaseDuration}`}>
              {items.length > 0 ? formatWorkoutTime(items.reduce((sum, item) => sum + item.estimatedSeconds, 0)) : 'Без упражнений'}
            </Text>
            <ChevronDown size={18} aria-hidden="true" />
          </Title>
        </summary>
        <div className={styles.phaseContent}>{content}</div>
      </details>
    );
  });
}
