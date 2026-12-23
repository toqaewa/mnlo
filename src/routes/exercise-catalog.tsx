import { Alert, Anchor, Button, Group, NativeSelect, Stack, Text, TextInput, Title } from '@mantine/core';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { ArrowLeft, ChevronDown, ChevronRight, Search } from 'lucide-react';
import { useRef } from 'react';
import { exerciseCatalog } from '../data/catalog';
import { isApproved } from '../domain/catalog';
import { emptyCatalogFilters, filterExercises, type CatalogFilters } from '../domain/catalog-search';
import {
  equipmentLabels,
  exerciseTypeLabels,
  muscleLabels,
  preferenceLabels,
  type Exercise,
} from '../domain/exercise';
import type { WorkoutPhase } from '../domain/workout';
import layout from '../app/layout.module.css';
import styles from './exercise-catalog.module.css';
import { useExercisePreferences } from './exercise-preference-context';
import { ExercisePreferenceStatus } from './exercise-preference-status';
import { ExerciseTechnique } from './exercise-technique';
import { useWorkoutContext } from './workout-context';

const { exercises } = exerciseCatalog;

function filterOptions<K extends string>(labels: Record<K, string>, keys: Iterable<K>, all: string) {
  return [
    { value: '', label: all },
    ...[...new Set(keys)].map((value) => ({ value, label: labels[value] }))
      .sort((a, b) => a.label.localeCompare(b.label, 'ru')),
  ];
}

const muscleOptions = filterOptions(
  muscleLabels, exercises.flatMap((exercise) => [...exercise.primaryMuscles, ...exercise.secondaryMuscles]), 'Любые мышцы',
);
const equipmentOptions = filterOptions(equipmentLabels, exercises.flatMap(({ equipment }) => equipment), 'Любое оборудование');
const preferenceOptions = [
  { value: 'neutral', label: preferenceLabels.neutral },
  { value: 'favorite', label: preferenceLabels.favorite },
  { value: 'excluded', label: preferenceLabels.excluded },
];

function ExerciseLink({ exercise, search }: {
  exercise: Exercise;
  search?: Partial<CatalogFilters> & { planPhase?: WorkoutPhase; programId?: string };
}) {
  const { values } = useExercisePreferences();
  const preference = values.get(exercise.id);
  return (
    <Link className={styles.exerciseLink} to="/exercises/$id" params={{ id: exercise.id }} search={search}>
      <div>
        <div className={styles.exerciseTitle}>{exercise.name}</div>
        <Text size="sm" className={layout.muted}>
          {exercise.equipment.map((item) => equipmentLabels[item]).join(', ')}
        </Text>
        {preference && <Text size="sm" className={styles.indicator}>{preferenceLabels[preference]}</Text>}
        {!isApproved(exercise) && <Text size="sm" className={layout.muted}>Черновик</Text>}
      </div>
      <ChevronRight size={20} aria-hidden="true" />
    </Link>
  );
}

export function ExerciseCatalogScreen() {
  const search = useSearch({ from: '/private/exercises' });
  const navigate = useNavigate({ from: '/exercises' });
  const searchInput = useRef<HTMLInputElement>(null);
  const preferences = useExercisePreferences();
  const filters: CatalogFilters = {
    query: search.query ?? emptyCatalogFilters.query,
    muscle: search.muscle ?? null,
    equipment: search.equipment ?? null,
    preference: search.preference ?? null,
  };
  const found = filterExercises(exercises, filters, preferences.values);
  const selectedLabels = [
    filters.muscle && muscleLabels[filters.muscle],
    filters.equipment && equipmentLabels[filters.equipment],
    filters.preference && preferenceLabels[filters.preference],
  ].filter(Boolean);
  const hasFilters = Boolean(filters.query || selectedLabels.length);
  const resultsReady = !filters.preference || preferences.known;

  function setFilter<K extends keyof CatalogFilters>(name: K, value: CatalogFilters[K]) {
    void navigate({ to: '/exercises', search: { ...search, [name]: value || undefined }, replace: true, resetScroll: false });
  }

  return (
    <Stack gap="sm" className={styles.catalog}>
      <Title order={1} className={layout.title}>Упражнения</Title>
      {!exercises.length ? (
        <div className={layout.section}>
          <Text className={layout.muted}>Упражнения появятся после проверки техники и иллюстраций.</Text>
        </div>
      ) : (
        <>
          <TextInput
            ref={searchInput} type="search" label="Поиск упражнений" placeholder="Например, тяга"
            value={filters.query} onChange={(event) => setFilter('query', event.currentTarget.value)}
            size="md" leftSection={<Search size={18} aria-hidden="true" />}
          />
          <details className={styles.filters}>
            <summary>
              <span>
                <Text component="span" fw={650}>Фильтры</Text>
                {selectedLabels.length > 0 && (
                  <Text component="span" display="block" size="sm" className={layout.muted}>{selectedLabels.join(' · ')}</Text>
                )}
              </span>
              <ChevronDown size={18} aria-hidden="true" />
            </summary>
            <div className={styles.filterFields}>
              <NativeSelect
                label="Мышцы" data={muscleOptions} size="md" value={filters.muscle ?? ''}
                onChange={(event) => setFilter('muscle', (event.currentTarget.value || null) as CatalogFilters['muscle'])}
              />
              <NativeSelect
                label="Оборудование" data={equipmentOptions} size="md" value={filters.equipment ?? ''}
                onChange={(event) => setFilter('equipment', (event.currentTarget.value || null) as CatalogFilters['equipment'])}
              />
              <NativeSelect
                label="Отметки" data={[{ value: '', label: 'Любые отметки' }, ...preferenceOptions]}
                size="md" disabled={!preferences.known} value={filters.preference ?? ''}
                onChange={(event) => setFilter('preference', (event.currentTarget.value || null) as CatalogFilters['preference'])}
              />
            </div>
          </details>
          <ExercisePreferenceStatus preferences={preferences} />
          <Group justify="space-between" gap={4}>
            {resultsReady && (
              <Text size="sm" className={layout.muted} role="status">{found.length ? `Найдено упражнений · ${found.length}` : 'Ничего не найдено'}</Text>
            )}
            {hasFilters && (
              <Button size="sm" variant="subtle" onClick={(event) => {
                if (event.detail === 0) searchInput.current?.focus({ preventScroll: true });
                void navigate({ to: '/exercises', search: {}, replace: true, resetScroll: false });
              }}>Сбросить фильтры</Button>
            )}
          </Group>
          {resultsReady && (found.length ? (
            <ul className={styles.list} aria-label="Результаты поиска" role="list">
              {found.map((exercise) => <li key={exercise.id}><ExerciseLink exercise={exercise} search={search} /></li>)}
            </ul>
          ) : (
            <div className={layout.section}>
              <Text>Попробуй изменить поиск или сбросить фильтры.</Text>
            </div>
          ))}
        </>
      )}
    </Stack>
  );
}

export function ExerciseDetailScreen({ id }: { id: string }) {
  const preferences = useExercisePreferences();
  const { preview } = useWorkoutContext();
  const { planPhase, programId, ...catalogFilters } = useSearch({ from: '/private/exercises/$id' });
  const exercise = exercises.find((candidate) => candidate.id === id);
  const back = programId ? (
    <Link to="/workouts/$id" params={{ id: programId }} search={{ phase: planPhase }} className={styles.back}>
      <ArrowLeft size={18} aria-hidden="true" />
      К программе
    </Link>
  ) : planPhase && preview ? (
    <Link to="/workout/preview" search={{ phase: planPhase }} className={styles.back}>
      <ArrowLeft size={18} aria-hidden="true" />
      К плану тренировки
    </Link>
  ) : (
    <Link to="/exercises" search={catalogFilters} className={styles.back}>
      <ArrowLeft size={18} aria-hidden="true" />
      К упражнениям
    </Link>
  );

  if (!exercise) {
    return (
      <Stack align="start" gap="lg">
        {back}
        <Title order={1} className={layout.title}>Упражнение недоступно</Title>
        <Text>Открой каталог, чтобы выбрать упражнение.</Text>
      </Stack>
    );
  }

  const alternatives = exercises.filter((candidate) => exercise.alternativeIds.includes(candidate.id));
  const preference = preferences.values.get(exercise.id) ?? 'neutral';

  return (
    <Stack gap="lg">
      <div>{back}</div>
      <Stack gap="xs">
        <Title order={1} className={layout.title}>{exercise.name}</Title>
        <Text size="lg">{exercise.description}</Text>
        <Text size="sm" className={layout.muted}>{exerciseTypeLabels[exercise.type]}</Text>
      </Stack>
      {__MNLO_DEV_MOCK__ && !isApproved(exercise) && (
        <Alert color="lavender" title="Черновик">Карточка для ручной проверки тренером.</Alert>
      )}
      {exercise.imageReviewStatus === 'approved' && exercise.image ? (
        <img className={styles.picture} src={import.meta.env.BASE_URL + exercise.image} alt={exercise.imageAlt} />
      ) : __MNLO_DEV_MOCK__ && (
        <div className={styles.placeholder}>Иллюстрация ожидает утверждения</div>
      )}

      <Stack className={layout.section} gap="sm">
        <Text><strong>Основные мышцы</strong> · {exercise.primaryMuscles.map((muscle) => muscleLabels[muscle]).join(', ')}</Text>
        <Text><strong>Оборудование</strong> · {exercise.equipment.map((item) => equipmentLabels[item]).join(', ')}</Text>
        <NativeSelect
          label="Личная отметка" size="md" data={preferenceOptions}
          value={preference} disabled={!preferences.known}
          onChange={(event) => preferences.change(exercise.id, event.currentTarget.value as typeof preference)}
        />
        {preference === 'excluded' && (
          <Text size="sm" className={layout.muted}>Мило пропустит упражнение при подборе тренировок.</Text>
        )}
        <ExercisePreferenceStatus preferences={preferences} />
      </Stack>

      <Stack className={layout.section} gap="md">
        <ExerciseTechnique exercise={exercise} />
      </Stack>

      <Stack gap="sm">
        <Title order={2}>Альтернативы</Title>
        {alternatives.length ? (
          <ul className={styles.list} role="list">
            {alternatives.map((alternative) => <li key={alternative.id}>
              <ExerciseLink exercise={alternative} search={{ ...catalogFilters, planPhase, programId }} />
            </li>)}
          </ul>
        ) : <Text className={layout.muted}>В каталоге пока нет альтернатив.</Text>}
      </Stack>

      <Stack gap="xs">
        <Title order={2}>Источники</Title>
        {exercise.sources.map(({ title, url }) => <Anchor key={title} href={url}>{title}</Anchor>)}
      </Stack>
    </Stack>
  );
}
