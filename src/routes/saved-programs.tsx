import { Alert, Button, Group, Modal, NativeSelect, Stack, Text, TextInput, Title } from '@mantine/core';
import { Link, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import layout from '../app/layout.module.css';
import { approvedExercises, exerciseCatalog } from '../data/catalog';
import type { WorkoutItem } from '../domain/workout';
import { replacementOptions } from '../domain/workout-engine/replace-exercise';
import { planExercise } from '../domain/workout-engine/workout-item';
import { useExercisePreferences } from './exercise-preference-context';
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
        <ul className={`${styles.list} ${styles.programs}`} role="list">
          {visible.map(({ workout, pending, conflict }) => (
            <li key={workout.id}>
              <Link className={styles.programLink} to="/workouts/$id" params={{ id: workout.id }}>
                <Text fw={650}>{workout.name}</Text>
                <Text size="sm" className={layout.muted}>
                  {formatWorkoutTime(workout.plan.estimatedSeconds)}
                  {conflict ? ' · Есть две версии' : pending ? ' · Ожидает синхронизации' : ''}
                </Text>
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
              const next = planExercise(exercise, item.phase, Number(event.currentTarget.value));
              changeItems(plan.items.map((old) => old.id === item.id ? { ...next, id: old.id } : old));
            }} />
        )}
        <Group gap="xs">
          <Button size="sm" variant="subtle" disabled={!preferences.known} aria-expanded={replace}
            onClick={() => setReplacementFor(replace ? null : item.id)}>Заменить</Button>
          <Button size="sm" variant="subtle" disabled={plan.items.length === 1 || leaveMain}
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
      <Stack gap="lg">
        <TextInput label="Название программы" value={name} onChange={(event) => setName(event.currentTarget.value)} required size="md" />
        <Text>Оценка · {formatWorkoutTime(plan.estimatedSeconds)}</Text>
        <WorkoutPlanSections plan={plan} actions={actions} />
        {error && <Alert color="red" role="alert">{error}</Alert>}
        <Group>
          <Button type="submit" size="md" loading={saving} disabled={!name.trim()}>Сохранить изменения</Button>
          <Button type="button" size="sm" variant="subtle" onClick={close}>Отмена</Button>
        </Group>
      </Stack>
    </form>
  );
}

export function SavedProgramScreen({ id }: { id: string }) {
  const { programs, status } = useSavedPrograms();
  const { programs: store, setPreview } = useWorkoutContext();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');
  const entry = programs.find(({ workout }) => workout.id === id);
  const deletingOnServer = entry?.operation === 'delete';

  return (
    <Stack gap="lg">
      <div><Button component={Link} to="/workouts" size="sm" variant="subtle">К моим программам</Button></div>
      <Title order={1} className={layout.title}>{entry?.workout.name ?? 'Программа'}</Title>
      <SavedProgramsStatus />
      {entry && (
        <>
          <ProgramConflict entry={entry} />
          {deletingOnServer ? <Text size="sm">Программа ожидает удаления.</Text> : editing ? (
            <ProgramEditor entry={entry} close={() => setEditing(false)} />
          ) : (
            <>
              <Text size="lg">Оценка · {formatWorkoutTime(entry.workout.plan.estimatedSeconds)}</Text>
              {entry.pending && <Text size="sm" className={layout.muted}>Сохранена на устройстве. Ожидает синхронизации.</Text>}
              <Group gap="xs">
                <Button size="md" onClick={() => {
                  setPreview({
                    plan: { ...entry.workout.plan, title: entry.workout.name },
                    sourceWorkoutId: entry.workout.id, saveId: crypto.randomUUID(),
                  });
                  void navigate({ to: '/workout/preview' });
                }}>К запуску тренировки</Button>
                <Button size="sm" variant="light" onClick={() => setEditing(true)}>Редактировать</Button>
              </Group>
              <WorkoutPlanSections plan={entry.workout.plan} />
              <div><Button size="sm" variant="subtle" onClick={() => { setError(''); setDeleting(true); }}>
                Удалить программу
              </Button></div>
            </>
          )}
          <Modal opened={deleting} onClose={() => setDeleting(false)} title="Удалить программу?">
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
      {!entry && status === 'idle' && <Text>Программа недоступна. Открой список, чтобы выбрать другую.</Text>}
    </Stack>
  );
}
