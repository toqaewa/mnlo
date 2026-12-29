import { Alert, Button, Modal, Stack, Switch, Text, TextInput, Title } from '@mantine/core';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { ArrowLeft } from 'lucide-react';
import { useMemo, useState } from 'react';
import layout from '../app/layout.module.css';
import { approvedExercises, exerciseCatalog } from '../data/catalog';
import { workoutDurations, type WorkoutItem } from '../domain/workout';
import { postponeWorkoutMessage, workoutMode, type WorkoutCheckIn } from '../domain/workout-check-in';
import { generateWorkout, workoutPhaseBudgets, workoutWarnings } from '../domain/workout-engine/generate-workout';
import { replacementOptions } from '../domain/workout-engine/replace-exercise';
import { createYogaPlan, shavasanaSeconds, yogaCatalogIds } from '../domain/yoga';
import { useExercisePreferences } from './exercise-preference-context';
import { ExercisePreferenceStatus } from './exercise-preference-status';
import { SavedProgramsStatus } from './saved-programs';
import { newWorkoutSeed, useSavedPrograms, useWorkoutContext, useWorkoutSession, workoutPreferences, type WorkoutPreview } from './workout-context';
import { WorkoutCheckInFields } from './workout-check-in-fields';
import { WorkoutPainModal } from './workout-pain-modal';
import { formatWorkoutTime, WorkoutPlanSections } from './workout-plan';
import previewStyles from './workout-preview.module.css';
import styles from './workout.module.css';

export function WorkoutPreviewScreen() {
  const { preview, setPreview, programs, player } = useWorkoutContext();
  const session = useWorkoutSession();
  const navigate = useNavigate();
  const { phase } = useSearch({ from: '/private/workout/preview' });
  const savedPrograms = useSavedPrograms();
  const preferences = useExercisePreferences();
  const personalPreferences = useMemo(() => workoutPreferences(preferences.values), [preferences.values]);
  const [replacementFor, setReplacementFor] = useState<string | null>(null);
  const [name, setName] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [starting, setStarting] = useState(false);
  const [failedStartId, setFailedStartId] = useState<string | null>(null);
  const [failedSaveId, setFailedSaveId] = useState<string | null>(null);
  const [painOpen, setPainOpen] = useState(false);
  const [answersDraft, setAnswersDraft] = useState<WorkoutCheckIn | null>(null);
  const request = preview?.request;
  const checkIn = request?.checkIn;
  const phaseBudgets = request && workoutMode(checkIn) === 'lighter' ? workoutPhaseBudgets(request.durationMinutes, true) : null;
  const usualMainCount = useMemo(() => {
    if (!request || workoutMode(request.checkIn) !== 'lighter' || !preferences.known) return null;
    const usual = generateWorkout({ ...request, checkIn: { mood: request.checkIn?.mood }, ...personalPreferences }, exerciseCatalog);
    return usual.ok ? usual.plan.items.filter(({ phase }) => phase === 'main').length : null;
  }, [request, personalPreferences, preferences.known]);

  if (!preview) {
    return (
      <Stack align="start" gap="md">
        <Title order={1} className={layout.title}>План тренировки</Title>
        <Text>Собери тренировку, чтобы посмотреть её план.</Text>
        <Button component={Link} to="/" size="md">На сегодня</Button>
      </Stack>
    );
  }

  const { plan, saveId, returnTo } = preview;
  const stored = savedPrograms.programs.find(({ workout }) => workout.id === saveId);
  const warnings = plan.yoga ? [] : workoutWarnings(plan, exerciseCatalog);
  const programName = name ?? plan.title;
  const excluded = new Set(personalPreferences.excludedIds);
  const conflicts = plan.items
    .filter((item) => !item.yoga || yogaCatalogIds.some((id) => id === item.exerciseId))
    .filter((item) => !approvedExercises.has(item.exerciseId) || excluded.has(item.exerciseId));
  const conflictNames = [...new Set(conflicts.map((item) => approvedExercises.get(item.exerciseId)?.name ?? item.nameSnapshot))];
  const openPhases = new Set(conflicts.map((item) => item.phase));
  if (phase) openPhases.add(phase);
  const postponeDraft = workoutMode(answersDraft ?? undefined) === 'postpone';
  const mainItems = plan.items.filter(({ phase }) => phase === 'main');
  const mainSeconds = mainItems.reduce((seconds, item) => seconds + item.estimatedSeconds, 0);
  const mood = checkIn?.mood;
  const moodDescription = mood === 'calm' ? 'При равных условиях в приоритете знакомые упражнения.'
    : mood === 'variety' ? 'При равных условиях в приоритете упражнения, которых ещё не было в твоих тренировках.' : null;

  async function startWorkout() {
    if (conflicts.length || !preferences.known || starting || painOpen || answersDraft || session.active || session.status !== 'ready') return;
    setStarting(true);
    setFailedStartId(null);
    const unilateralIds = new Set(plan.items.filter((item) => !item.yoga && approvedExercises.get(item.exerciseId)?.unilateral)
      .map((item) => item.exerciseId));
    const result = await player.start(plan, unilateralIds, preview?.sourceWorkoutId);
    setStarting(false);
    if (result === 'started') void navigate({ to: '/workout/active' });
    if (result === 'error') setFailedStartId(saveId);
  }

  function postponeWorkout() {
    setPainOpen(false);
    void navigate({ to: '/' });
  }

  function regenerate(next: NonNullable<WorkoutPreview['request']>) {
    const result = generateWorkout({ ...next, ...personalPreferences }, exerciseCatalog);
    if (!result.ok) {
      setError(result.message);
      return false;
    }
    setPreview({ ...preview, plan: result.plan, request: next, saveId: crypto.randomUUID() });
    setReplacementFor(null);
    setError('');
    return true;
  }

  function rebuild() {
    const durationMinutes = workoutDurations.find((minutes) => minutes === plan.requestedMinutes);
    if (!durationMinutes) return;
    regenerate({ ...request, categories: request?.categories ?? plan.categories, durationMinutes, seed: newWorkoutSeed(request?.seed) });
  }

  function closeAnswers() {
    setAnswersDraft(null);
    setError('');
  }

  function applyAnswers() {
    if (!answersDraft || !request) return;
    if (postponeDraft) {
      closeAnswers();
      setPreview(null);
      void navigate({ to: '/' });
      return;
    }
    if (regenerate({ ...request, checkIn: answersDraft })) closeAnswers();
  }

  function replacement(item: WorkoutItem) {
    if (replacementFor !== item.id) {
      return (
        <Button size="sm" variant="subtle" disabled={!preferences.known} onClick={() => setReplacementFor(item.id)}
          aria-label={`Заменить · ${item.nameSnapshot}`}>Заменить</Button>
      );
    }

    const options = replacementOptions(plan, item.id, exerciseCatalog, personalPreferences)
      .filter((option) => !phaseBudgets || (!option.shortened && option.plan.items
        .filter((entry) => entry.phase === item.phase)
        .reduce((seconds, entry) => seconds + entry.estimatedSeconds, 0) <= phaseBudgets[item.phase]));
    return (
      <Stack gap="xs" w="100%">
        <Title order={3}>Варианты замены</Title>
        {!options.length && <Text size="sm">{phaseBudgets
          ? 'Пока нет замен, которые укладываются в план полегче.' : 'Подходящих замен пока нет.'}</Text>}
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
    <Stack gap="sm" className={previewStyles.screen}>
      <Stack gap={6} align="start">
        <Button size="sm" variant="subtle" className={previewStyles.back}
          leftSection={<ArrowLeft size={18} aria-hidden="true" />}
          renderRoot={(props) => returnTo
            ? <Link {...props} to={returnTo.kind === 'program' ? '/workouts/$id' : '/history/$id'} params={{ id: returnTo.id }} />
            : <Link {...props} to="/" />}>
          {returnTo?.kind === 'program' ? 'К программе' : returnTo?.kind === 'history' ? 'К результату'
            : plan.yoga ? 'На сегодня' : 'К настройкам тренировки'}
        </Button>
        <Title order={1} className={`${layout.title} ${previewStyles.title}`}>{plan.title}</Title>
        <Text size="lg" fw={650}>Около {formatWorkoutTime(plan.estimatedSeconds)}</Text>
        {!plan.yoga && (
          <Text size="sm">
            Упражнений — {plan.items.length}, в основной части — {mainItems.length}.
            {' '}Подходов — {plan.items.reduce((sum, { dose }) => sum + (dose.kind === 'reps' ? dose.sets : 0), 0)}.
          </Text>
        )}
        {plan.yoga ? (
          <>
            <Text size="sm">С шавасаной · {formatWorkoutTime(plan.estimatedSeconds + shavasanaSeconds(plan))}. Выбор будет в конце.</Text>
            <Text>Подготовь коврик и свободное место у стены.</Text>
            <Switch size="md" label="Использовать йога-блок в Треугольнике"
              description="Вариант без блока — лёгкое касание голени."
              styles={{ description: { color: 'var(--mnlo-muted)' } }}
              checked={plan.yoga.useBlock} disabled={starting} onChange={(event) => {
                const next = createYogaPlan(exerciseCatalog.version, event.currentTarget.checked);
                setPreview({ ...preview, plan: { ...next, title: plan.title }, saveId: crypto.randomUUID() });
                setError('');
              }} />
          </>
        ) : <Text size="sm" className={layout.muted}>Выбрано {plan.requestedMinutes} мин</Text>}
      </Stack>
      {request && (phaseBudgets || moodDescription) && (
        <Alert color="lavender" title={phaseBudgets ? 'Сегодня полегче' : 'Учтено настроение'} role="status">
          <Stack gap="xs">
            {phaseBudgets && (
              <>
                <Text size="sm">
                  {checkIn?.wellbeing === 'easier' ? 'Ты отметила, что сегодня хочется полегче.' : 'Ты отметила, что энергии мало.'}
                  {' '}На основную часть выделено 80% обычного времени — до {formatWorkoutTime(phaseBudgets.main)}.
                </Text>
                <Text size="sm">
                  Основная часть · {formatWorkoutTime(mainSeconds)}. Упражнений — {mainItems.length}
                  {usualMainCount !== null && mainItems.length < usualMainCount ? ` (в обычном плане — ${usualMainCount})` : ''}.
                </Text>
                {plan.items.some((item) => item.exerciseProfile?.type === 'cardio') && (
                  <Text size="sm">Для кардио выбери спокойный темп, в котором легко говорить.</Text>
                )}
              </>
            )}
            {moodDescription && <Text size="sm">{moodDescription}</Text>}
          </Stack>
        </Alert>
      )}
      <Modal opened={answersDraft !== null} onClose={closeAnswers} title="Как ты сегодня?"
        closeButtonProps={{ 'aria-label': 'Закрыть' }}>
        {answersDraft && (
          <Stack gap="md">
            <WorkoutCheckInFields answers={answersDraft} onChange={(answers) => {
              setAnswersDraft(answers);
              setError('');
            }} />
            {postponeDraft && <Alert color="lavender" role="status">{postponeWorkoutMessage}</Alert>}
            {error && <Alert color="red" role="alert">{error}</Alert>}
            <div>
              <Button size="md" disabled={!postponeDraft && !preferences.known} onClick={applyAnswers}>
                {postponeDraft ? 'Отложить тренировку' : 'Пересчитать план'}
              </Button>
            </div>
          </Stack>
        )}
      </Modal>
      {session.active ? (
        <Alert color="lavender">
          <Text size="sm">У тебя уже есть начатая тренировка.</Text>
          <Button component={Link} to="/workout/active" variant="subtle">Открыть текущую тренировку</Button>
        </Alert>
      ) : (
        <Stack gap="xs">
          {conflicts.length > 0 && (
            <Alert color="lavender" role="status">
              {plan.yoga ? (
                <Stack gap="xs">
                  <Text size="sm">Для этой последовательности нужны упражнения, которые сейчас недоступны или исключены. {conflictNames.join(', ')}.</Text>
                  <Link className={styles.actionLink} to="/exercises">Открыть каталог</Link>
                </Stack>
              ) : <>Замени упражнения, которые сейчас недоступны или исключены. {conflictNames.join(', ')}.</>}
            </Alert>
          )}
          {(session.status === 'storage-error' || failedStartId === saveId) && (
            <Alert color="red" role="alert">
              <Text size="sm">{failedStartId === saveId ? 'Не удалось сохранить тренировку на этом устройстве.'
                : 'Не удалось прочитать данные тренировки на этом устройстве.'}</Text>
              <Button size="sm" variant="subtle" onClick={() => {
                player.reload();
                setFailedStartId(null);
              }}>Повторить проверку</Button>
            </Alert>
          )}
          <ExercisePreferenceStatus preferences={preferences} />
          <div className={previewStyles.launchActions}>
            <Button size="md" className={previewStyles.start} loading={starting}
              disabled={conflicts.length > 0 || !preferences.known || session.status !== 'ready' || painOpen || answersDraft !== null}
              onClick={() => void startWorkout()}>{plan.yoga ? 'Начать йогу' : 'Начать тренировку'}</Button>
            <Button size="sm" variant="light" className={previewStyles.pain} disabled={starting}
              onClick={() => setPainOpen(true)}>Мне больно</Button>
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
      <Stack gap="xs">
        <WorkoutPlanSections plan={plan} actions={plan.yoga ? undefined : replacement} preview={{ openPhases }} />
      </Stack>
      {!plan.yoga && <Text size="sm" className={layout.muted}>Ожидание тренажёров может добавить время.</Text>}
      {error && !answersDraft && <Alert color="red" role="alert">{error}</Alert>}
      {!plan.yoga && (
        <div className={styles.actions}>
          <Button size="sm" variant="light" disabled={!preferences.known} onClick={rebuild}>Пересобрать тренировку</Button>
          {request && (
            <Button size="sm" variant="subtle" disabled={!preferences.known || starting}
              onClick={() => { setError(''); setAnswersDraft(checkIn ?? {}); }}>Изменить ответы</Button>
          )}
        </div>
      )}
      <Stack gap="sm" className={layout.section} align="start">
        {stored ? (
          <>
            <Text role="status">{stored.pending ? 'Программа сохранена на устройстве.' : 'Программа сохранена.'}</Text>
            <Link className={styles.actionLink} to="/workouts/$id" params={{ id: saveId }}>Открыть программу</Link>
          </>
        ) : (
          <form className={previewStyles.saveForm} onSubmit={(event) => {
            event.preventDefault();
            setFailedSaveId(programs.save(saveId, programName, plan) ? null : saveId);
          }}>
            <Stack gap="sm" align="start">
              <TextInput label="Название программы" size="md" value={programName} required w="100%"
                onChange={(event) => setName(event.currentTarget.value)} />
              {failedSaveId === saveId && (
                <Alert color="red" role="alert">Не удалось сохранить программу на этом устройстве. Попробуй ещё раз.</Alert>
              )}
              <Button type="submit" size="md" disabled={!programName.trim()}>Сохранить программу</Button>
            </Stack>
          </form>
        )}
        {(failedSaveId !== saveId || savedPrograms.status !== 'storage-error') && <SavedProgramsStatus />}
      </Stack>
    </Stack>
  );
}
