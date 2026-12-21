import { Alert, Button, Group, Modal, Progress, Stack, Switch, Text, Title } from '@mantine/core';
import { useLocalStorage } from '@mantine/hooks';
import { Link, useNavigate } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import layout from '../app/layout.module.css';
import { approvedExercises, exerciseCatalog } from '../data/catalog';
import { playerReplacementOptions } from '../domain/player/replacement';
import { currentRestHint } from '../domain/player/rest-hints';
import {
  remainingTime,
  sessionPlanSteps,
  sessionStats,
  type PlayerAction,
  type SessionStep,
  type WorkoutSession,
} from '../domain/player/session';
import { workoutPhases, yogaSections } from '../domain/workout';
import { isShavasana, yogaSectionLabels } from '../domain/yoga';
import { useExercisePreferences } from './exercise-preference-context';
import { useWorkoutContext, useWorkoutSession, workoutPreferences } from './workout-context';
import { WorkoutPainModal } from './workout-pain-modal';
import styles from './workout-player.module.css';
import { formatWorkoutTime, formatYogaDose, phaseLabels } from './workout-plan';

type Send = (action: PlayerAction) => Promise<boolean>;

function useClock(running: boolean) {
  const [, redraw] = useState(0);
  useEffect(() => {
    if (!running) return;
    const update = () => redraw((value) => value + 1);
    // The interval only redraws the display. The saved deadline drives the timer.
    const interval = window.setInterval(update, 250);
    document.addEventListener('visibilitychange', update);
    window.addEventListener('pageshow', update);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', update);
      window.removeEventListener('pageshow', update);
    };
  }, [running]);
  return Date.now();
}

function clockText(milliseconds: number) {
  const seconds = Math.ceil(milliseconds / 1000);
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

function StepTimer({ timer, paused, now, send, yoga = false }: {
  timer: NonNullable<SessionStep['timer']>;
  paused: boolean;
  now: number;
  send: Send;
  yoga?: boolean;
}) {
  const secondsLeft = remainingTime(timer.clock, now);
  const title = timer.kind === 'rest' ? 'Отдых' : 'Таймер упражнения';

  return (
    <Stack gap="xs" align="start">
      <Title order={3}>{title}</Title>
      <Text className={styles.timer} role="timer" aria-label={title} aria-live="off">{clockText(secondsLeft)}</Text>
      {secondsLeft === 0 && <Text role="status">Отсчёт завершён</Text>}
      {!paused && (
        <Group gap="xs">
          {secondsLeft > 0 && (
            <>
              <Button size="sm" variant="light" onClick={() => void send({
                type: timer.clock.state === 'running' ? 'pause-timer' : 'resume-timer',
              })}>
                {timer.clock.state === 'running' ? 'Пауза таймера' : 'Продолжить отсчёт'}
              </Button>
              {!yoga && <Button size="sm" variant="subtle" onClick={() => void send({ type: 'skip-timer' })}>
                Пропустить отсчёт
              </Button>}
            </>
          )}
          {!yoga && <Button size="sm" variant="subtle" onClick={() => void send({ type: 'extend-timer' })}>Ещё 15 сек</Button>}
        </Group>
      )}
    </Stack>
  );
}

function CurrentExercise({ session, step, send, restHint }: {
  session: WorkoutSession;
  step: SessionStep;
  send: Send;
  restHint?: string;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [replacing, setReplacing] = useState(false);
  const { item, timer } = step;
  const { dose, yoga } = item;
  const paused = session.status === 'paused';
  const now = useClock(timer?.clock.state === 'running');
  const remaining = timer ? remainingTime(timer.clock, now) : 0;
  const exercise = approvedExercises.get(item.exerciseId);
  const preferences = useExercisePreferences();
  const options = !yoga && replacing && preferences.known
    ? playerReplacementOptions(session, step, exerciseCatalog, workoutPreferences(preferences.values), now)
    : [];

  useEffect(() => {
    heading.current?.focus();
  }, [restHint]);

  if (restHint) {
    const restEnded = timer?.kind === 'rest' && remaining === 0;
    return (
      <Stack className={layout.section} gap="md" align="start">
        <Title ref={heading} tabIndex={-1} order={1} className={layout.title}>Между подходами</Title>
        {timer?.kind === 'rest' && <StepTimer timer={timer} paused={paused} now={now} send={send} />}
        <Text>{restHint}</Text>
        <Button size="md" onClick={() => void send({ type: restEnded ? 'continue-after-rest' : 'dismiss-rest-hint' })}>
          {restEnded ? 'К следующему подходу' : 'К тренировке'}
        </Button>
      </Stack>
    );
  }

  return (
    <Stack className={layout.section} gap="md">
      <Text className={layout.muted} size="sm">{yoga ? yogaSectionLabels[yoga.section] : phaseLabels[item.phase]}</Text>
      <Title ref={heading} tabIndex={-1} order={1} className={layout.title}>{item.nameSnapshot}</Title>
      {exercise?.image && <img className={styles.figure} src={import.meta.env.BASE_URL + exercise.image} alt={exercise.imageAlt} />}
      <Text size="lg" fw={650}>
        {yoga ? formatYogaDose(item) : dose.kind === 'reps'
          ? step.status !== 'pending'
            ? `${dose.sets} × ${dose.reps} повторений${step.unilateral ? ' на сторону' : ''}`
            : timer
            ? `Выполнено подходов · ${step.completedSets} из ${dose.sets}`
            : `Подход ${step.completedSets + 1} из ${dose.sets} · ${dose.reps} повторений${step.unilateral ? ' на сторону' : ''}`
          : formatWorkoutTime(dose.durationSeconds)}
      </Text>

      {yoga ? <Text>{yoga.instructions}</Text> : exercise ? (
        <details className={styles.technique}>
          <summary>Техника</summary>
          <Stack gap="xs" mt="xs">
            <ol>
              {exercise.instructions.map((instruction) => <li key={instruction}>{instruction}</li>)}
            </ol>
            <Text><strong>Дыхание</strong> · {exercise.breathing}</Text>
          </Stack>
        </details>
      ) : <Text size="sm" className={layout.muted}>Карточка техники сейчас недоступна.</Text>}

      {timer && <StepTimer timer={timer} paused={paused} now={now} send={send} yoga={Boolean(yoga)} />}
      {step.status !== 'pending' ? (
        <Text role="status">{stepStatus(step)}</Text>
      ) : paused ? (
        <Text role="status">Тренировка на паузе</Text>
      ) : (
        <>
          {timer?.kind === 'rest' && remaining === 0 && (
            <Button size="md" onClick={() => void send({ type: 'continue-after-rest' })}>К следующему подходу</Button>
          )}
          {!timer && dose.kind === 'timed' && !yoga?.transition && (
            <Button size="md" onClick={() => void send({ type: 'start-timer' })}>Начать отсчёт</Button>
          )}
          {(yoga?.transition || (dose.kind === 'reps' && !timer) || (timer?.kind === 'work' && (yoga || remaining === 0))) && (
            <Button size="md" variant={yoga && timer && remaining > 0 ? 'light' : 'filled'} onClick={() => void send({ type: 'confirm' })}>
              {yoga
                ? (timer && remaining > 0 ? 'Закончить раньше' : 'Готово')
                : (dose.kind === 'reps' ? 'Подход выполнен' : 'Подтвердить выполнение')}
            </Button>
          )}
          <Group gap="xs">
            <Button size="sm" variant="subtle" onClick={() => void send({ type: 'skip-exercise' })}>
              {yoga ? 'Пропустить шаг' : 'Пропустить упражнение'}
            </Button>
            {!yoga && <Button size="sm" variant="subtle" disabled={!preferences.known} aria-expanded={replacing}
              onClick={() => setReplacing((value) => !value)}>{replacing ? 'Скрыть замены' : 'Заменить упражнение'}</Button>}
          </Group>
          {replacing && (
            <Stack gap="sm">
              <Title order={3}>Варианты замены</Title>
              {options.length === 0 && <Text size="sm">Подходящих замен пока нет.</Text>}
              {options.map((option) => {
                const replacement = option.plan.items.find((candidate) => candidate.id === item.id);
                if (!replacement) return null;
                return (
                  <Stack key={option.exercise.id} className={styles.row} gap="xs" align="start">
                    <Text fw={650}>{option.exercise.name}</Text>
                    {option.shortened && <Text size="sm">Подходов меньше, чтобы уложиться во время.</Text>}
                    {option.overBudgetSeconds > 0 && (
                      <Text size="sm">По оценке понадобится ещё {formatWorkoutTime(option.overBudgetSeconds)} сверх выбранного времени.</Text>
                    )}
                    <Button size="sm" variant="light"
                      onClick={() => void send({
                        type: 'replace',
                        item: { ...replacement, id: crypto.randomUUID() },
                        unilateral: option.exercise.unilateral,
                      })}>
                      {option.overBudgetSeconds ? 'Заменить с превышением' : 'Подтвердить замену'}
                    </Button>
                  </Stack>
                );
              })}
            </Stack>
          )}
        </>
      )}
    </Stack>
  );
}

function stepStatus(step: SessionStep) {
  const { dose } = step.item;
  const sets = dose.kind === 'reps' ? `${step.completedSets} из ${dose.sets} подходов` : '';
  switch (step.status) {
    case 'completed': return sets ? `Выполнено · ${sets}` : 'Выполнено';
    case 'skipped': return step.completedSets ? `Пропущено · ${sets}` : 'Пропущено';
    case 'replaced': return step.completedSets ? `Заменено · ${sets}` : 'Заменено';
    case 'pending': return step.completedSets ? sets : 'В плане';
  }
}

function SessionPlan({ session, select, leave }: {
  session: WorkoutSession;
  select: (id: string) => void;
  leave: () => void;
}) {
  const steps = sessionPlanSteps(session);
  const sections = session.plan.yoga
    ? yogaSections.map((section) => ({ label: yogaSectionLabels[section], steps: steps.filter(({ item }) => item.yoga?.section === section) }))
      .filter((section) => section.steps.length > 0)
    : workoutPhases.map((phase) => ({ label: phaseLabels[phase], steps: steps.filter(({ item }) => item.phase === phase) }));

  return (
    <Stack gap="md">
      <Title order={1} className={layout.title}>План тренировки</Title>
      {sections.map(({ label, steps: sectionSteps }) => (
          <Stack className={layout.section} key={label} gap="xs">
            <Title order={2}>{label}</Title>
            <ol className={styles.list} role="list">
              {sectionSteps.map((step) => (
                <li className={styles.row} key={step.item.id}>
                  <Group justify="space-between">
                    <div>
                      <Text fw={650}>{step.item.nameSnapshot}</Text>
                      <Text size="sm" className={layout.muted}>{stepStatus(step)}</Text>
                    </div>
                    {(session.plan.yoga ? step.status === 'pending' : step.status !== 'replaced') && (
                      <Button size="sm" variant="subtle" onClick={() => select(step.item.id)}
                        aria-label={`Перейти · ${step.item.nameSnapshot}`}
                        aria-current={step.item.id === session.progress.currentId ? 'step' : undefined}>Перейти</Button>
                    )}
                  </Group>
                </li>
              ))}
            </ol>
          </Stack>
      ))}
      <Button size="md" variant="subtle" onClick={leave}>На сегодня</Button>
    </Stack>
  );
}

export function SessionResult({ session, history = false }: { session: WorkoutSession; history?: boolean }) {
  const stats = sessionStats(session);
  const completed = session.status === 'completed';
  const yoga = Boolean(session.plan.yoga);
  const steps = sessionPlanSteps(session);
  const recorded = history ? steps : steps.filter((step) =>
    step.status === 'completed' || step.status === 'skipped' || step.completedSets > 0);
  return (
    <Stack gap="lg">
      <Title order={1} className={layout.title}>{yoga ? (completed ? 'Практика завершена' : 'Практика отменена')
        : (completed ? 'Тренировка завершена' : 'Тренировка отменена')}</Title>
      <Stack className={layout.section} gap="xs">
        <Title order={2}>{session.plan.title}</Title>
        {session.progress.earlyFinish && <Text size="sm" className={layout.muted}>Досрочное завершение</Text>}
        <Text>Время без пауз · {formatWorkoutTime(Math.floor(session.progress.elapsedMs / 1000))}</Text>
        <Text>{yoga ? 'Выполнено поз и упражнений' : 'Выполнено упражнений'} · {stats.exercises}</Text>
        {!yoga && <Text>Выполнено подходов · {stats.sets}</Text>}
        <Text>{yoga ? 'Пропущено шагов' : 'Пропущено упражнений'} · {stats.skipped}</Text>
      </Stack>
      {recorded.length > 0 && (
        <Stack className={layout.section} gap="sm">
          <Title order={2}>{history ? 'Ход тренировки' : 'Что получилось сделать'}</Title>
          <ul className={styles.list} role="list">
            {recorded.map((step) => (
              <li key={step.item.id} className={styles.row}>
                <Text fw={650}>{step.item.nameSnapshot}</Text>
                <Text size="sm" className={layout.muted}>{stepStatus(step)}</Text>
              </li>
            ))}
          </ul>
        </Stack>
      )}
      {!history && <div><Button component={Link} to="/" size="md">На сегодня</Button></div>}
    </Stack>
  );
}

export function WorkoutPlayerScreen() {
  const { player } = useWorkoutContext();
  const { active, finished, status } = useWorkoutSession();
  const [showPlan, setShowPlan] = useState(false);
  const [confirmation, setConfirmation] = useState<'finish' | 'cancel' | null>(null);
  const [painSessionId, setPainSessionId] = useState<string | null>(null);
  const [painAction, setPainAction] = useState<'pausing' | 'finishing' | 'finish-error' | null>(null);
  const [restHintsEnabled, setRestHintsEnabled] = useLocalStorage({
    key: `${player.key}:rest-hints`, defaultValue: true, getInitialValueInEffect: false,
    deserialize: (value) => value !== 'false',
  });
  const navigate = useNavigate();

  const storageError = status === 'storage-error' && (
    <Alert color="red" role="alert">
      <Text size="sm">Не удалось прочитать или сохранить прогресс на этом устройстве.</Text>
      <Button size="sm" variant="subtle" onClick={player.reload}>Повторить</Button>
    </Alert>
  );

  if (!active) {
    const last = finished[0];
    return (
      <Stack gap="md" align="stretch">
        {storageError}
        {status === 'loading' ? <Text role="status">Проверяем сохранённый прогресс…</Text> : last ? (
          <SessionResult session={last} />
        ) : (
          <Stack align="start" gap="md">
            <Title order={1} className={layout.title}>Тренировка</Title>
            {status !== 'storage-error' && <Text>Начни тренировку из предпросмотра, чтобы открыть плеер.</Text>}
            <Button component={Link} to="/" size="md">На сегодня</Button>
          </Stack>
        )}
      </Stack>
    );
  }

  const session: WorkoutSession = active;
  const { steps, currentId } = session.progress;
  const current = steps.find(({ item }) => item.id === currentId);
  const yoga = Boolean(session.plan.yoga);
  const planSteps = sessionPlanSteps(session).filter((step) => step.status !== 'replaced');
  const firstShavasanaStep = steps.find(({ item }) => isShavasana(item));
  const position = planSteps.findIndex(({ item }) => item.id === currentId) + 1;
  const stats = sessionStats(session);
  const progress = 100 * (planSteps.length - stats.pending) / planSteps.length;
  const paused = session.status === 'paused';
  const painOpen = painSessionId === session.id;
  const painBusy = painAction === 'pausing' || painAction === 'finishing';
  const hasWork = stats.exercises > 0 || stats.sets > 0;
  const restHint = !yoga && restHintsEnabled && !paused && !painOpen && confirmation === null
    ? currentRestHint(session.progress.restHints) : undefined;

  const send: Send = (action) => player.act(session.id, session.version,
    action.type === 'confirm' ? { ...action, restHintsEnabled: restHintsEnabled && !yoga } : action);

  async function leave() {
    if (paused || await send({ type: 'pause' })) void navigate({ to: '/' });
  }

  async function finish(cancel: boolean) {
    const updated = await send({ type: 'finish', cancel });
    if (updated) {
      setConfirmation(null);
      setPainSessionId(null);
      setShowPlan(false);
    }
    return updated;
  }

  async function pauseForPain() {
    setPainAction('pausing');
    await send({ type: 'pause' });
    setPainAction(null);
  }

  function reportPain() {
    setPainSessionId(session.id);
    setPainAction(null);
    if (!paused) void pauseForPain();
  }

  function closePain() {
    setPainSessionId(null);
    if (paused) void navigate({ to: '/' });
  }

  async function finishAfterPain() {
    setPainAction('finishing');
    const updated = await finish(false);
    setPainAction(updated ? null : 'finish-error');
  }

  return (
    <Stack gap="lg">
      <div className={styles.header}>
        <Button size="md" variant="subtle" onClick={() => setShowPlan((value) => !value)}>
          {showPlan ? (yoga ? 'К практике' : 'К упражнению') : 'Весь план'}
        </Button>
        <Button size="md" variant={paused ? 'filled' : 'light'}
          onClick={() => void send({ type: paused ? 'resume' : 'pause' })}>
          {paused ? 'Продолжить тренировку' : 'Пауза тренировки'}
        </Button>
        <Button size="md" variant="light" onClick={reportPain}>Мне больно</Button>
      </div>
      {storageError}
      {showPlan ? (
        <SessionPlan session={session} leave={() => void leave()} select={(id) => {
          if (id === currentId) setShowPlan(false);
          else void send({ type: 'go-to', itemId: id }).then((updated) => { if (updated) setShowPlan(false); });
        }} />
      ) : current ? (
        <>
          <Stack gap="xs">
            <Text className={layout.muted} size="sm">{yoga ? 'Шаг' : 'Упражнение'} {position} из {planSteps.length}</Text>
            <Progress value={progress} aria-label="Прогресс по плану" />
          </Stack>
          <CurrentExercise key={current.item.id} session={session} step={current} send={send} restHint={restHint} />
          {current === firstShavasanaStep && current.status === 'pending' && (
            <div><Button size="md" variant="light" onClick={() => void finish(false)}>Завершить стоя</Button></div>
          )}
        </>
      ) : yoga && firstShavasanaStep && !session.progress.shavasanaStarted ? (
        <Stack className={layout.section} align="start">
          <Title order={1} className={layout.title}>Шавасана по желанию</Title>
          <Text>Можно завершить практику стоя или добавить отдых на коврике, если тебе удобно самостоятельно опуститься на него.</Text>
          <Button size="md" variant="light" disabled={paused} onClick={() => void send({ type: 'start-shavasana' })}>Перейти к шавасане</Button>
        </Stack>
      ) : (
        <Stack className={layout.section}>
          <Title order={1} className={layout.title}>{yoga ? 'Все шаги отмечены' : 'Все упражнения отмечены'}</Title>
          {!yoga && <Text>Можно завершить тренировку и посмотреть итог.</Text>}
        </Stack>
      )}
      {!yoga && <Switch size="md" label="Подсказки между подходами" className={styles.hintToggle} checked={restHintsEnabled}
        onChange={(event) => {
          const enabled = event.currentTarget.checked;
          setRestHintsEnabled(enabled);
          if (!enabled && session.progress.restHints?.open) void send({ type: 'dismiss-rest-hint' });
        }} />}
      <div className={styles.footer}>
        <Button size="md" variant={current ? 'subtle' : 'filled'}
          onClick={() => { if (stats.pending > 0) setConfirmation('finish'); else void finish(false); }}>
          {yoga ? 'Завершить практику' : 'Завершить тренировку'}
        </Button>
        <Button size="sm" variant="subtle" onClick={() => setConfirmation('cancel')}>Отказаться от тренировки</Button>
      </div>
      <Modal opened={confirmation !== null} onClose={() => setConfirmation(null)} closeButtonProps={{ 'aria-label': 'Закрыть' }}
        title={confirmation === 'cancel' ? 'Отказаться от тренировки?' : 'Завершить тренировку сейчас?'}>
        <Stack gap="sm">
          {storageError}
          <Text>
            {confirmation === 'cancel' || !hasWork
              ? 'Сессия будет отмечена как отменённая.'
              : 'Выполненная работа сохранится. Оставшиеся упражнения будут видны в плане сессии.'}
          </Text>
          <Group gap="xs">
            <Button size="md" onClick={() => void finish(confirmation === 'cancel')}>
              {confirmation === 'cancel' ? 'Отменить тренировку' : 'Завершить сейчас'}
            </Button>
            <Button size="sm" variant="subtle" onClick={() => setConfirmation(null)}>Вернуться</Button>
          </Group>
        </Stack>
      </Modal>
      <WorkoutPainModal opened={painOpen} onClose={closePain} message="Останови упражнение." busy={painBusy}>
        {paused ? (
          <Text role="status" size="sm">Тренировка на паузе. Прогресс сохранён.</Text>
        ) : painAction === 'pausing' ? (
          <Text role="status" size="sm">Ставим тренировку на паузу…</Text>
        ) : (
          <Alert color="red" role="alert">Не удалось поставить тренировку на паузу.</Alert>
        )}
        {painAction === 'finish-error' && (
          <Alert color="red" role="alert">Не удалось завершить тренировку. Попробуй ещё раз.</Alert>
        )}
        <Text size="sm">
          {hasWork ? 'При завершении выполненные подходы и упражнения сохранятся.'
            : 'Если завершишь сейчас, в истории появится отменённая сессия.'}
        </Text>
        <Group gap="xs">
          <Button size="md" onClick={() => void finishAfterPain()} disabled={painBusy}
            loading={painAction === 'finishing'}>Завершить тренировку</Button>
          {paused ? (
            <Button size="md" variant="light" onClick={closePain} disabled={painBusy}>Оставить на паузе</Button>
          ) : (
            <Button size="md" variant="light" onClick={() => void pauseForPain()} disabled={painBusy}>Повторить паузу</Button>
          )}
        </Group>
      </WorkoutPainModal>
    </Stack>
  );
}
