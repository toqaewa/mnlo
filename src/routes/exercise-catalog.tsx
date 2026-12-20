import { Alert, Anchor, Button, NativeSelect, Stack, Text, TextInput, Title } from '@mantine/core';
import { Link } from '@tanstack/react-router';
import { ArrowLeft, ChevronRight, Search } from 'lucide-react';
import { useState } from 'react';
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
import layout from '../app/layout.module.css';
import styles from './exercise-catalog.module.css';
import { useExercisePreferences } from './exercise-preference-context';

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

function PreferenceStatus({ preferences }: { preferences: ReturnType<typeof useExercisePreferences> }) {
  if (preferences.status === 'sync-error' || preferences.status === 'storage-error') {
    return (
      <Alert color="red" role="alert">
        <Stack gap="xs" align="start">
          <Text size="sm">
            {preferences.status === 'storage-error'
              ? 'Не удалось прочитать или сохранить отметки на этом устройстве.'
              : preferences.unsynced
                ? 'Отметки сохранены на устройстве. Синхронизация пока недоступна.'
                : 'Не удалось загрузить отметки. Проверь интернет.'}
          </Text>
          <Button size="sm" variant="subtle" onClick={preferences.refresh}>Повторить</Button>
        </Stack>
      </Alert>
    );
  }
  if (preferences.status === 'loading') return <Text role="status" size="sm">Загружаем отметки…</Text>;
  if (preferences.status === 'saving' && preferences.unsynced) {
    return <Text role="status" size="sm">Сохраняем отметки…</Text>;
  }
  return null;
}

function ExerciseLink({ exercise }: { exercise: Exercise }) {
  const { values } = useExercisePreferences();
  const preference = values.get(exercise.id);
  return (
    <Link className={styles.exerciseLink} to="/exercises/$id" params={{ id: exercise.id }}>
      <div>
        <div className={styles.exerciseTitle}>{exercise.name}</div>
        <Text size="sm" className={layout.muted}>
          {exercise.equipment.map((item) => equipmentLabels[item]).join(', ')}
        </Text>
        {preference && <Text size="sm" className={styles.indicator}>{preferenceLabels[preference]}</Text>}
      </div>
      <ChevronRight size={20} aria-hidden="true" />
    </Link>
  );
}

export function ExerciseCatalogScreen() {
  const [filters, setFilters] = useState(emptyCatalogFilters);
  const preferences = useExercisePreferences();
  const found = filterExercises(exercises, filters, preferences.values);
  const hasFilters = Boolean(filters.query || filters.muscle || filters.equipment || filters.preference);

  function setFilter<K extends keyof CatalogFilters>(name: K, value: CatalogFilters[K]) {
    setFilters((current) => ({ ...current, [name]: value }));
  }

  return (
    <Stack gap="lg">
      <Title order={1} className={layout.title}>Упражнения</Title>
      {!exercises.length ? (
        <div className={layout.section}>
          <Text className={layout.muted}>Упражнения появятся после проверки техники и иллюстраций.</Text>
        </div>
      ) : (
        <>
          {__MNLO_DEV_MOCK__ && (
            <Alert color="lavender" title="Проверка каталога">
              Пилотные карточки доступны для просмотра. Технику и иллюстрации предстоит утвердить.
            </Alert>
          )}
          <Stack className={styles.filters} gap="sm">
            <TextInput
              type="search" label="Поиск упражнений" placeholder="Например, тяга"
              value={filters.query} onChange={(event) => setFilter('query', event.currentTarget.value)}
              size="md" leftSection={<Search size={18} aria-hidden="true" />}
            />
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
            {hasFilters && (
              <Button size="sm" variant="subtle" onClick={() => setFilters(emptyCatalogFilters)}>
                Сбросить фильтры
              </Button>
            )}
          </Stack>
          <PreferenceStatus preferences={preferences} />
          {found.length ? (
            <ul className={styles.list} aria-label="Результаты поиска" role="list">
              {found.map((exercise) => <li key={exercise.id}><ExerciseLink exercise={exercise} /></li>)}
            </ul>
          ) : (
            <div className={layout.section}>
              <Text role="status">Ничего не найдено. Попробуй изменить поиск или фильтры.</Text>
            </div>
          )}
        </>
      )}
    </Stack>
  );
}

export function ExerciseDetailScreen({ id }: { id: string }) {
  const preferences = useExercisePreferences();
  const exercise = exercises.find((candidate) => candidate.id === id);
  const back = (
    <Button component={Link} to="/exercises" size="md" variant="subtle" leftSection={<ArrowLeft size={18} aria-hidden="true" />}>
      К упражнениям
    </Button>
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
        <PreferenceStatus preferences={preferences} />
      </Stack>

      <Stack className={layout.section} gap="md">
        <Title order={2}>Техника</Title>
        <ol className={styles.steps}>{exercise.instructions.map((step) => <li key={step}>{step}</li>)}</ol>
        <Title order={2}>Дыхание</Title>
        <Text>{exercise.breathing}</Text>
        <Title order={2}>Частые ошибки</Title>
        <ul className={styles.steps}>
          {exercise.commonMistakes.map((mistake) => <li key={mistake}>{mistake}</li>)}
        </ul>
      </Stack>

      <Stack gap="sm">
        <Title order={2}>Альтернативы</Title>
        {alternatives.length ? (
          <ul className={styles.list} role="list">
            {alternatives.map((alternative) => <li key={alternative.id}><ExerciseLink exercise={alternative} /></li>)}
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
