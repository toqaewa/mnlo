import { Alert, Button, Group, NativeSelect, Stack, Text, Title } from '@mantine/core';
import { Link, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import layout from '../app/layout.module.css';
import { approvedExercises, exerciseCatalog } from '../data/catalog';
import { categories, categoryLabels, workoutDurations, type Category, type WorkoutRequest } from '../domain/workout';
import { postponeWorkoutMessage, workoutMode, type WorkoutCheckIn } from '../domain/workout-check-in';
import { generateWorkout } from '../domain/workout-engine/generate-workout';
import { createYogaPlan } from '../domain/yoga';
import { useExercisePreferences } from './exercise-preference-context';
import { WorkoutCheckInFields } from './workout-check-in-fields';
import { newWorkoutSeed, useWorkoutContext, useWorkoutSession, workoutPreferences } from './workout-context';
import styles from './workout.module.css';

const available = approvedExercises.size > 0;
const durationOptions = workoutDurations.map((minutes) => ({ value: String(minutes), label: `${minutes} мин` }));

export function TodayScreen() {
  const { preview, setPreview } = useWorkoutContext();
  const preferences = useExercisePreferences();
  const { active, finished } = useWorkoutSession();
  const navigate = useNavigate();
  const [selected, setSelected] = useState<Category[]>(preview?.request?.categories ?? []);
  const [duration, setDuration] = useState<WorkoutRequest['durationMinutes']>(preview?.request?.durationMinutes ?? 30);
  const [checkIn, setCheckIn] = useState<WorkoutCheckIn>({});
  const [error, setError] = useState('');
  const postponed = workoutMode(checkIn) === 'postpone';
  const canGenerate = available && preferences.known && !postponed;

  function choose(category: Category) {
    setError('');
    setSelected((current) => {
      if (current.includes(category)) return current.filter((entry) => entry !== category);
      return category === 'full_body' ? ['full_body'] : [...current.filter((entry) => entry !== 'full_body'), category];
    });
  }

  function build(selectedCategories: Category[]) {
    const familiarIds = [...new Set(finished.flatMap(({ progress }) => progress.steps
      .filter((step) => step.status === 'completed' || step.completedSets > 0)
      .map(({ item }) => item.exerciseId)))];
    const request = {
      categories: selectedCategories, durationMinutes: duration, seed: newWorkoutSeed(preview?.request?.seed), checkIn, familiarIds,
    };
    const result = generateWorkout({ ...request, ...workoutPreferences(preferences.values) }, exerciseCatalog);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setPreview({ plan: result.plan, request, saveId: crypto.randomUUID() });
    void navigate({ to: '/workout/preview' });
  }

  return (
    <Stack gap="lg">
      <div>
        <Title order={1} className={layout.title}>Сегодня</Title>
        <Text mt="xs" size="lg" className={layout.muted}>Двигайся в своём темпе</Text>
      </div>
      {active && (
        <Stack className={layout.section} align="start" gap="xs">
          <Text fw={650}>{active.plan.title}</Text>
          <Text size="sm" className={layout.muted}>{active.status === 'paused' ? 'Тренировка на паузе' : 'Тренировка начата'}</Text>
          <Button component={Link} to="/workout/active" size="md">{active.status === 'paused' ? 'Открыть тренировку' : 'Продолжить тренировку'}</Button>
        </Stack>
      )}
      <Stack className={layout.section} align="start" gap="xs">
        <Title order={2}>Йога</Title>
        <Text>Практика с приветствиями Солнцу и Луне, балансами и растяжкой.</Text>
        <Button size="md" variant="light" disabled={postponed} onClick={() => {
          setPreview({ plan: createYogaPlan(exerciseCatalog.version), saveId: crypto.randomUUID() });
          void navigate({ to: '/workout/preview' });
        }}>Посмотреть план йоги</Button>
      </Stack>
      {!available ? (
        <div className={layout.section}>
          <Text>Тренировки появятся, когда будут готовы проверенные упражнения.</Text>
        </div>
      ) : (
        <Stack className={layout.section} gap="md">
          <Title order={2}>Выбери тренировку</Title>
          <div className={styles.choices} role="group" aria-label="Категории тренировки">
            {categories.map((category) => (
              <Button key={category} className={styles.choice} size="sm"
                variant={selected.includes(category) ? 'filled' : 'light'}
                aria-pressed={selected.includes(category)}
                onClick={() => choose(category)}>
                {categoryLabels[category]}
              </Button>
            ))}
          </div>
          <NativeSelect label="Сколько времени есть?" size="md" data={durationOptions} value={String(duration)}
            onChange={(event) => {
              const minutes = workoutDurations.find((value) => String(value) === event.currentTarget.value);
              if (minutes) {
                setDuration(minutes);
                setError('');
              }
            }} />
          <details className={styles.checkIn}>
            <summary>Как ты сегодня? <span className={layout.muted}>Можно пропустить</span></summary>
            <WorkoutCheckInFields answers={checkIn} onChange={(answers) => {
              setCheckIn(answers);
              setError('');
            }} />
          </details>
          {postponed && <Alert color="lavender" role="status">{postponeWorkoutMessage}</Alert>}
          {!preferences.known && (
            preferences.status === 'loading'
              ? <Text role="status">Загружаем личные отметки…</Text>
              : (
                <Alert color="red" role="alert">
                  <Text>Не удалось загрузить личные отметки для подбора упражнений.</Text>
                  <Button variant="subtle" onClick={preferences.refresh}>Повторить</Button>
                </Alert>
              )
          )}
          {error && <Alert color="red" role="alert">{error}</Alert>}
          <Group>
            <Button size="md" disabled={!canGenerate || !selected.length} onClick={() => build(selected)}>
              Собрать тренировку
            </Button>
            <Button size="md" variant="light" disabled={!canGenerate} onClick={() => build(['full_body'])}>
              Предложи тренировку
            </Button>
          </Group>
        </Stack>
      )}
    </Stack>
  );
}
