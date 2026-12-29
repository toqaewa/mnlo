import { Alert, Button, Group, Modal, NativeSelect, Stack, Text, TextInput, Title } from '@mantine/core';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import layout from '../app/layout.module.css';
import { approvedExercises, exerciseCatalog } from '../data/catalog';
import type { Exercise } from '../domain/exercise';
import type { WorkoutItem } from '../domain/workout';
import { replacementOptions } from '../domain/workout-engine/replace-exercise';
import { keepTimers, planExercise } from '../domain/workout-engine/workout-item';
import { useExercisePreferences } from './exercise-preference-context';
import { ExerciseTechnique } from './exercise-technique';
import { useSavedPrograms, useWorkoutContext, workoutPreferences } from './workout-context';
import { formatWorkoutTime, WorkoutPlanSections } from './workout-plan';
import styles from './workout.module.css';

type ProgramEntry = ReturnType<typeof useSavedPrograms>['programs'][number];

export function SavedProgramsStatus() {
  const { programs } = useWorkoutContext();
  const { status } = useSavedPrograms();
  if (status === 'loading') return <Text size="sm" role="status">Загружаем программы…</Text>;
  if (status === 'syncing') return <Text size="sm" role="status">Синхронизируем программы…</Text>;
  if (status === 'sync-error' || status === 'storage-error') {
    return (
      <Alert color="red" role="alert">
        <Text size="sm">
          {status === 'storage-error'
            ? 'Не удалось прочитать или сохранить программы на этом устройстве.'
            : 'Не удалось синхронизировать программы. Проверь интернет.'}
        </Text>
        <Button size="sm" variant="subtle" onClick={programs.refresh}>Повторить</Button>
      </Alert>
    );
  }
  return null;
}

export function SavedProgramsScreen() {
  const { programs, status } = useSavedPrograms();
  const visible = programs.filter((entry) => entry.operation !== 'delete' || entry.conflict);
  return (
    <Stack gap="lg">
      <Title order={1} className={layout.title}>Мои программы</Title>
      <SavedProgramsStatus />
      {visible.length > 0 ? (
        <ul className={`${styles.list} ${styles.workoutList}`} role="list">
          {visible.map(({ workout, pending, conflict }) => (
            <li key={workout.id}>
              <Link className={styles.workoutLink} to="/workouts/$id" params={{ id: workout.id }}>
                <Stack gap={4}>
                  <Text fw={650}>{workout.name}</Text>
                  <Text size="sm" className={layout.muted}>Около {formatWorkoutTime(workout.plan.estimatedSeconds)}</Text>
                  {conflict ? <Text size="sm">Есть две версии</Text>
                    : pending && <Text size="sm">Ожидает синхронизации</Text>}
                </Stack>
                <ChevronRight size={20} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      ) : status === 'idle' && (
        <Stack className={layout.section} align="start">
          <Text>Здесь появятся тренировки, которые ты сохранишь из плана.</Text>
          <Button component={Link} to="/" size="md">К подбору тренировки</Button>
        </Stack>
      )}
    </Stack>
  );
}

function ProgramConflict({ entry }: { entry: ProgramEntry }) {
  const { programs } = useWorkoutContext();
  if (!entry.conflict) return null;
  const { remote } = entry.conflict;
  return (
    <Alert color="lavender" title="Программа изменилась на сервере">
      <Stack gap="xs">
        <Text size="sm">
          На устройстве · {entry.workout.name} · {entry.workout.plan.items.length} упражнений
          {entry.operation === 'delete' && ' · Запрошено удаление'}
        </Text>
        {remote ? (
          <details>
            <summary>На сервере · {remote.name} · {remote.plan.items.length} упражнений</summary>
            <ul>{remote.plan.items.map((item) => <li key={item.id}>
              {item.nameSnapshot} · {item.dose.kind === 'reps'
                ? `${item.dose.sets} × ${item.dose.reps}`
                : formatWorkoutTime(item.dose.durationSeconds)}
            </li>)}</ul>
          </details>
        ) : <Text size="sm">На сервере программа удалена.</Text>}
        <Group gap="xs">
          <Button size="sm" variant="light" onClick={() => void programs.resolve(entry.workout.id, 'remote')}>
            Принять серверную версию
          </Button>
          <Button size="sm" variant="light" onClick={() => void programs.resolve(entry.workout.id, 'local')}>
            {entry.operation === 'delete' ? 'Подтвердить удаление' : 'Оставить мою версию'}
          </Button>
        </Group>
      </Stack>
    </Alert>
  );
}

function ProgramEditor({ entry, close }: { entry: ProgramEntry; close: () => void }) {
  const { programs } = useWorkoutContext();
  const preferences = useExercisePreferences();
  const [base] = useState(entry);
  const [name, setName] = useState(base.workout.name);
  const [plan, setPlan] = useState(base.workout.plan);
  const [replacementFor, setReplacementFor] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [technique, setTechnique] = useState<Exercise | null>(null);

  function changeItems(items: WorkoutItem[]) {
    setPlan((current) => ({ ...current, items, estimatedSeconds: items.reduce((sum, item) => sum + item.estimatedSeconds, 0) }));
  }

  function actions(item: WorkoutItem) {
    const exercise = approvedExercises.get(item.exerciseId);
    const sets = item.dose.kind === 'reps' && exercise?.dose.kind === 'reps'
      ? Array.from({ length: exercise.dose.sets }, (_, index) => String(index + 1))
      : [];
    const replace = replacementFor === item.id;
    const options = replace ? replacementOptions(plan, item.id, exerciseCatalog, workoutPreferences(preferences.values)) : [];
    const leaveMain = item.phase === 'main' && plan.items.filter((entry) => entry.phase === 'main').length === 1;
    return (
      <Stack w="100%" gap="xs">
        {sets.length > 0 && exercise && item.dose.kind === 'reps' && (
          <NativeSelect label={`Подходы · ${item.nameSnapshot}`} size="sm" data={sets} value={String(item.dose.sets)}
            onChange={(event) => {
              const adjusted = keepTimers(exercise, item, plan.requestedMinutes);
              const next = planExercise(adjusted, item.phase, Number(event.currentTarget.value));
              changeItems(plan.items.map((old) => old.id === item.id ? { ...next, id: old.id } : old));
            }} />
        )}
        <Group gap="xs">
          <Button size="sm" variant="subtle" disabled={!preferences.known} aria-expanded={replace}
            aria-label={`Заменить · ${item.nameSnapshot}`}
            onClick={() => setReplacementFor(replace ? null : item.id)}>Заменить</Button>
          <Button size="sm" variant="subtle" disabled={plan.items.length === 1 || leaveMain}
            aria-label={`Убрать упражнение · ${item.nameSnapshot}`}
            onClick={() => changeItems(plan.items.filter((old) => old.id !== item.id))}>Убрать упражнение</Button>
        </Group>
        {replace && (
          <Stack gap="xs" align="start">
            {options.length === 0 && <Text size="sm">Подходящих замен пока нет.</Text>}
            {options.map((option) => (
              <Stack key={option.exercise.id} gap={2} align="start">
                {option.overBudgetSeconds > 0 && (
                  <Text size="sm">Выше выбранного времени на {formatWorkoutTime(option.overBudgetSeconds)}.</Text>
                )}
                <Button size="sm" variant="light" onClick={() => { setPlan(option.plan); setReplacementFor(null); }}>
                  {option.exercise.name}
                </Button>
              </Stack>
            ))}
          </Stack>
        )}
      </Stack>
    );
  }

  return (
    <form onSubmit={async (event) => {
      event.preventDefault();
      if (!name.trim() || saving) return;
      setSaving(true);
      const saved = await programs.edit(base.workout.id, base.change, base.workout.revision, name, plan);
      setSaving(false);
      if (saved) close();
      else setError('Не удалось сохранить изменения. Если программа обновилась, открой редактор заново.');
    }}>
      <Stack gap="sm">
        <TextInput label="Название программы" value={name} onChange={(event) => setName(event.currentTarget.value)} required size="md" />
        <Text className={layout.muted} size="sm">Около {formatWorkoutTime(plan.estimatedSeconds)}</Text>
        {error && <Alert color="red" role="alert">{error}</Alert>}
        <Group gap="xs" className={styles.editActions}>
          <Button type="submit" size="sm" loading={saving} disabled={!name.trim()}>Сохранить изменения</Button>
          <Button type="button" size="sm" variant="subtle" onClick={close}>Отмена</Button>
        </Group>
        <Stack gap="xs"><WorkoutPlanSections plan={plan} actions={actions} openTechnique={setTechnique} /></Stack>
      </Stack>
      <Modal opened={technique !== null} onClose={() => setTechnique(null)} title={technique?.name}
        closeButtonProps={{ 'aria-label': 'Закрыть' }}>
        {technique && <Stack gap="sm"><ExerciseTechnique exercise={technique} /></Stack>}
      </Modal>
    </form>
  );
}

export function SavedProgramScreen({ id }: { id: string }) {
  const { programs, status } = useSavedPrograms();
  const { programs: store, setPreview } = useWorkoutContext();
  const navigate = useNavigate();
  const { phase } = useSearch({ from: '/private/workouts/$id' });
  const [editing, setEditing] = useState(false);
  const previousEditing = useRef(editing);
  const heading = useRef<HTMLHeadingElement>(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');
  const entry = programs.find(({ workout }) => workout.id === id);
  const deletingOnServer = entry?.operation === 'delete';

  useEffect(() => {
    if (previousEditing.current !== editing) heading.current?.focus();
    previousEditing.current = editing;
  }, [editing]);

  return (
    <Stack gap="sm" className={styles.detailsScreen}>
      <Stack gap={6} align="start">
        <Button component={Link} to="/workouts" size="sm" variant="subtle" className={styles.backButton}
          leftSection={<ArrowLeft size={18} aria-hidden="true" />}>К моим программам</Button>
        <Title ref={heading} tabIndex={-1} order={1} className={`${layout.title} ${styles.compactTitle}`}>
          {entry ? (editing ? 'Редактирование программы' : entry.workout.name)
            : status === 'idle' ? 'Программа недоступна' : 'Программа'}
        </Title>
      </Stack>
      <SavedProgramsStatus />
      {entry && (
        <>
          <ProgramConflict entry={entry} />
          {deletingOnServer ? <Text size="sm">Программа ожидает удаления.</Text> : editing ? (
            <ProgramEditor entry={entry} close={() => setEditing(false)} />
          ) : (
            <>
              <Text size="lg" fw={650}>Около {formatWorkoutTime(entry.workout.plan.estimatedSeconds)}</Text>
              {entry.pending && <Text size="sm" className={layout.muted}>Сохранена на устройстве. Ожидает синхронизации.</Text>}
              <Group gap="xs">
                <Button size="md" onClick={() => {
                  setPreview({
                    plan: { ...entry.workout.plan, title: entry.workout.name },
                    sourceWorkoutId: entry.workout.id,
                    returnTo: { kind: 'program', id: entry.workout.id },
                    saveId: crypto.randomUUID(),
                  });
                  void navigate({ to: '/workout/preview' });
                }}>К запуску тренировки</Button>
                <Button size="sm" variant="light" onClick={() => setEditing(true)}>Редактировать</Button>
              </Group>
              <Stack gap="xs"><WorkoutPlanSections plan={entry.workout.plan} program={{ id, phase }} /></Stack>
              <div><Button size="sm" variant="subtle" onClick={() => { setError(''); setDeleting(true); }}>
                Удалить программу
              </Button></div>
            </>
          )}
          <Modal opened={deleting} onClose={() => setDeleting(false)} title="Удалить программу?"
            closeButtonProps={{ 'aria-label': 'Закрыть' }}>
            <Stack gap="sm">
              <Text>Из списка будет удалена программа «{entry.workout.name}». Проведённые тренировки останутся в истории.</Text>
              {error && <Alert color="red" role="alert">{error}</Alert>}
              <Group gap="xs">
                <Button size="sm" color="red" onClick={() => void store.remove(id, entry.change, entry.workout.revision).then((removed) => {
                  if (removed) void navigate({ to: '/workouts' });
                  else setError('Не удалось удалить программу. Попробуй ещё раз.');
                })}>Подтвердить удаление</Button>
                <Button size="sm" variant="subtle" onClick={() => setDeleting(false)}>Отмена</Button>
              </Group>
            </Stack>
          </Modal>
        </>
      )}
    </Stack>
  );
}
