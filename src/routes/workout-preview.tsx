import { Alert, Button, Stack, Text, TextInput, Title } from '@mantine/core';
import { Link, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import layout from '../app/layout.module.css';
import { approvedExercises, exerciseCatalog } from '../data/catalog';
import { workoutDurations, type WorkoutItem } from '../domain/workout';
import { generateWorkout, workoutWarnings } from '../domain/workout-engine/generate-workout';
import { replacementOptions } from '../domain/workout-engine/replace-exercise';
import { useExercisePreferences } from './exercise-preference-context';
import { SavedProgramsStatus } from './saved-programs';
import { newWorkoutSeed, useSavedPrograms, useWorkoutContext, useWorkoutSession, workoutPreferences } from './workout-context';
import { WorkoutPainModal } from './workout-pain-modal';
import { formatWorkoutTime, WorkoutPlanSections } from './workout-plan';
import styles from './workout.module.css';

export function WorkoutPreviewScreen() {
  const { preview, setPreview, programs, player } = useWorkoutContext();
  const session = useWorkoutSession();
  const navigate = useNavigate();
  const savedPrograms = useSavedPrograms();
  const preferences = useExercisePreferences();
  const [replacementFor, setReplacementFor] = useState<string | null>(null);
  const [name, setName] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [starting, setStarting] = useState(false);
  const [painOpen, setPainOpen] = useState(false);

  if (!preview) {
    return (
      <Stack align="start" gap="md">
        <Title order={1} className={layout.title}>План тренировки</Title>
        <Text>Собери тренировку, чтобы посмотреть её план.</Text>
        <Button component={Link} to="/" size="md">На сегодня</Button>
      </Stack>
    );
  }

  const { plan, request, saveId } = preview;
  const stored = savedPrograms.programs.find(({ workout }) => workout.id === saveId);
  const personalPreferences = workoutPreferences(preferences.values);
  const warnings = workoutWarnings(plan, exerciseCatalog);
  const programName = name ?? plan.title;
  const excluded = new Set(personalPreferences.excludedIds);
  const conflicts = plan.items.filter((item) => !approvedExercises.has(item.exerciseId) || excluded.has(item.exerciseId));

  async function startWorkout() {
    if (conflicts.length || !preferences.known || starting || painOpen || session.active) return;
    setStarting(true);
    setError('');
    const unilateralIds = new Set(plan.items.filter((item) => approvedExercises.get(item.exerciseId)?.unilateral)
      .map((item) => item.exerciseId));
    const result = await player.start(plan, unilateralIds, preview?.sourceWorkoutId);
    setStarting(false);
    if (result === 'started') void navigate({ to: '/workout/active' });
    if (result === 'error') setError('Не удалось сохранить сессию на этом устройстве. Попробуй ещё раз.');
  }

  function postponeWorkout() {
    setPainOpen(false);
    void navigate({ to: '/' });
  }

  function rebuild() {
    const durationMinutes = workoutDurations.find((minutes) => minutes === plan.requestedMinutes);
    if (!durationMinutes) return;
    const next = { categories: request?.categories ?? plan.categories, durationMinutes, seed: newWorkoutSeed(request?.seed) };
    const result = generateWorkout({ ...next, ...personalPreferences }, exerciseCatalog);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setPreview({ ...preview, plan: result.plan, request: next, saveId: crypto.randomUUID() });
    setReplacementFor(null);
    setError('');
  }

  function replacement(item: WorkoutItem) {
    if (replacementFor !== item.id) {
      return (
        <Button size="sm" variant="subtle" disabled={!preferences.known} onClick={() => setReplacementFor(item.id)}
          aria-label={`Заменить · ${item.nameSnapshot}`}>Заменить</Button>
      );
    }

    const options = replacementOptions(plan, item.id, exerciseCatalog, personalPreferences);
    return (
      <Stack gap="xs" w="100%">
        <Title order={3}>Варианты замены</Title>
        {!options.length && <Text size="sm">Подходящих замен пока нет.</Text>}
        {options.map((option) => (
          <Stack key={option.exercise.id} className={layout.section} gap="xs" align="start">
            <Text fw={650}>{option.exercise.name}</Text>
            <Text size="sm">Оценка плана · {formatWorkoutTime(option.plan.estimatedSeconds)}</Text>
            {option.shortened && <Text size="sm">Подходов меньше, чтобы уложиться во время.</Text>}
            {option.overBudgetSeconds > 0 && (
              <Text size="sm">План будет на {formatWorkoutTime(option.overBudgetSeconds)} дольше выбранного времени.</Text>
            )}
            <Button size="sm" variant="light" onClick={() => {
              setPreview({ ...preview, plan: option.plan, saveId: crypto.randomUUID() });
              setReplacementFor(null);
              setError('');
            }}>
              {option.overBudgetSeconds ? 'Заменить с превышением' : 'Подтвердить замену'}
            </Button>
          </Stack>
        ))}
        <Button size="sm" variant="subtle" onClick={() => setReplacementFor(null)}>Отмена</Button>
      </Stack>
    );
  }

  return (
    <Stack gap="lg">
      <Stack gap="xs" align="start">
        <Button component={Link} to="/" size="sm" variant="subtle">К настройкам тренировки</Button>
        <Title order={1} className={layout.title}>{plan.title}</Title>
        <Text size="lg">Оценка · {formatWorkoutTime(plan.estimatedSeconds)}</Text>
        <Text size="sm" className={layout.muted}>Выбрано {plan.requestedMinutes} мин. Ожидание тренажёров может добавить время.</Text>
      </Stack>
      {session.active ? (
        <Alert color="lavender">
          <Text size="sm">У тебя уже есть начатая тренировка.</Text>
          <Button component={Link} to="/workout/active" variant="subtle">Открыть текущую тренировку</Button>
        </Alert>
      ) : (
        <Stack gap="xs" align="start">
          {conflicts.length > 0 && (
            <Alert color="lavender" role="status">
              Замени упражнения, которые сейчас недоступны или исключены. {conflicts.map((item) => item.nameSnapshot).join(', ')}.
            </Alert>
          )}
          {session.status === 'storage-error' && (
            <Alert color="red" role="alert">
              Не удалось прочитать данные тренировки на этом устройстве.
              <Button variant="subtle" onClick={player.reload}>Повторить</Button>
            </Alert>
          )}
          <div className={styles.actions}>
            <Button size="md" loading={starting}
              disabled={conflicts.length > 0 || !preferences.known || session.status === 'loading' || painOpen}
              onClick={() => void startWorkout()}>Начать тренировку</Button>
            <Button size="md" variant="light" disabled={starting} onClick={() => setPainOpen(true)}>Мне больно</Button>
          </div>
        </Stack>
      )}
      <WorkoutPainModal opened={painOpen} onClose={postponeWorkout} message="Отложи тренировку.">
        <div><Button size="md" onClick={postponeWorkout}>Отложить тренировку</Button></div>
      </WorkoutPainModal>
      {warnings.length > 0 && (
        <Alert color="lavender">
          <Stack gap="xs">
            {warnings.map((warning) => <Text key={warning} size="sm">{warning}</Text>)}
          </Stack>
        </Alert>
      )}
      <WorkoutPlanSections plan={plan} actions={replacement} />
      {error && <Alert color="red" role="alert">{error}</Alert>}
      <Button size="md" variant="light" disabled={!preferences.known} onClick={rebuild}>
        Пересобрать тренировку
      </Button>
      <Stack gap="sm" className={layout.section} align="start">
        {stored ? (
          <>
            <Text role="status">{stored.pending ? 'Программа сохранена на устройстве.' : 'Программа сохранена.'}</Text>
            <Link className={styles.actionLink} to="/workouts/$id" params={{ id: saveId }}>Открыть программу</Link>
          </>
        ) : (
          <form onSubmit={(event) => {
            event.preventDefault();
            programs.save(saveId, programName, plan);
          }}>
            <Stack gap="sm" align="start">
              <TextInput label="Название программы" size="md" value={programName} required
                onChange={(event) => setName(event.currentTarget.value)} />
              <Button type="submit" size="md" disabled={!programName.trim()}>Сохранить программу</Button>
            </Stack>
          </form>
        )}
        <SavedProgramsStatus />
      </Stack>
    </Stack>
  );
}
