import { Alert, Button, Group, Stack, Text, Title } from '@mantine/core';
import { Link } from '@tanstack/react-router';
import { ChevronDown } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import layout from '../app/layout.module.css';
import type { HistoryItem } from '../data/session-repository';
import { sessionPlanSteps, sessionStats, type SessionStep, type WorkoutSession } from '../domain/player/session';
import resultStyles from './session-result.module.css';
import { useWorkoutContext, useWorkoutSession } from './workout-context';
import { formatWorkoutTime } from './workout-plan';
import styles from './workout.module.css';

export function stepStatus(step: SessionStep) {
  const { dose } = step.item;
  const sets = dose.kind === 'reps' ? `${step.completedSets} из ${dose.sets} подходов` : '';
  switch (step.status) {
    case 'completed': return sets ? `Выполнено · ${sets}` : 'Выполнено';
    case 'skipped': return step.completedSets ? `Пропущено · ${sets}` : 'Пропущено';
    case 'replaced': return step.completedSets ? `Заменено · ${sets}` : 'Заменено';
    case 'pending': return step.completedSets ? sets : 'В плане';
  }
}

export function finishedSessionLabel(session: HistoryItem) {
  if (session.status === 'cancelled') return 'Отменена';
  return session.progress.earlyFinish ? 'Завершена досрочно' : 'Завершена';
}

export function FinishedSession({ id, children }: { id: string; children: (session: WorkoutSession) => ReactNode }) {
  const { player } = useWorkoutContext();
  const { finished, status, syncStatus } = useWorkoutSession();
  const local = finished.find((entry) => entry.id === id);
  const [result, setResult] = useState<WorkoutSession | null | 'error'>();

  useEffect(() => {
    if (local || !player.detail || result !== undefined || status !== 'ready') return;
    const controller = new AbortController();
    const { signal } = controller;
    void player.detail(id, signal).then(
      (session) => { if (!signal.aborted) setResult(session); },
      () => { if (!signal.aborted) setResult('error'); },
    );
    return () => controller.abort();
  }, [player, id, local, result, status]);

  if (local) return children(local);
  if (result === 'error') return (
    <Alert color="red" role="alert">
      <Text size="sm">Не удалось загрузить итог тренировки.</Text>
      <Button size="sm" variant="subtle" onClick={() => setResult(undefined)}>Повторить</Button>
    </Alert>
  );
  if (result) return children(result);
  if (status === 'storage-error') return null;
  if (status === 'loading' || (result === undefined && syncStatus !== 'local')) {
    return <Text role="status">Загружаем итог тренировки…</Text>;
  }
  return <Title order={1} className={`${layout.title} ${styles.compactTitle}`}>Тренировка недоступна</Title>;
}

export function SessionResult({ session, history }: {
  session: WorkoutSession;
  history?: { date: string; repeat: () => void };
}) {
  const stats = sessionStats(session);
  const completed = session.status === 'completed';
  const yoga = Boolean(session.plan.yoga);
  const steps = sessionPlanSteps(session);
  const recorded = steps.filter((step) =>
    step.status === 'completed' || step.status === 'skipped' || step.completedSets > 0 || (history && step.status === 'replaced'));
  const unmarked = history ? steps.filter((step) => step.status === 'pending' && step.completedSets === 0) : [];
  const resultTitle = yoga ? (completed ? 'Практика завершена' : 'Практика отменена')
    : (completed ? 'Тренировка завершена' : 'Тренировка отменена');

  return (
    <Stack gap="sm" className={styles.detailsScreen}>
      <Stack gap={6}>
        <Title order={1} className={`${layout.title} ${history ? resultStyles.historyTitle : styles.compactTitle}`}>
          {history ? session.plan.title : resultTitle}
        </Title>
        {history ? (
          <Group gap={6}>
            <Text size="sm" fw={650}>{finishedSessionLabel(session)}</Text>
            <Text component="time" dateTime={new Date(session.startedAtMs).toISOString()} className={layout.muted} size="sm">
              {history.date}
            </Text>
          </Group>
        ) : (
          <>
            <Text fw={650}>{session.plan.title}</Text>
            {session.progress.earlyFinish && <Text size="sm" className={layout.muted}>Досрочное завершение</Text>}
          </>
        )}
      </Stack>

      <dl className={resultStyles.metrics}>
        <div>
          <dt>Время без пауз</dt>
          <dd>{formatWorkoutTime(Math.floor(session.progress.elapsedMs / 1000))}</dd>
        </div>
        <div>
          <dt>{yoga ? 'Выполнено поз и упражнений' : 'Выполнено упражнений'}</dt>
          <dd>{stats.exercises}</dd>
        </div>
        {!yoga && <div><dt>Выполнено подходов</dt><dd>{stats.sets}</dd></div>}
        <div>
          <dt>{yoga ? 'Пропущено шагов' : 'Пропущено упражнений'}</dt>
          <dd>{stats.skipped}</dd>
        </div>
      </dl>

      {history ? (
        <div><Button size="md" onClick={history.repeat}>{yoga ? 'Повторить практику' : 'Повторить тренировку'}</Button></div>
      ) : (
        <Group gap="xs">
          <Button size="md" renderRoot={(props) => <Link {...props} to="/history/$id" params={{ id: session.id }} />}>
            Открыть в истории
          </Button>
          <Button component={Link} to="/" size="md" variant="subtle">На сегодня</Button>
        </Group>
      )}

      {recorded.length > 0 && (
        <Stack className={resultStyles.activity} gap="xs">
          <Title order={2}>{history ? 'Ход тренировки' : 'Что получилось сделать'}</Title>
          <ul className={styles.list} role="list">
            {recorded.map((step) => (
              <li key={step.item.id} className={styles.planItem}>
                <Text fw={650}>{step.item.nameSnapshot}</Text>
                <Text size="sm" className={layout.muted}>{stepStatus(step)}</Text>
              </li>
            ))}
          </ul>
        </Stack>
      )}

      {unmarked.length > 0 && (
        <details className={styles.planPhase}>
          <summary>
            <Title order={2} className={styles.phaseHeading}>
              <span>{yoga ? 'Шаги без отметки' : 'Упражнения без отметки'}</span>
              <Text component="span" size="sm" className={`${layout.muted} ${styles.phaseDuration}`}>{unmarked.length}</Text>
              <ChevronDown size={18} aria-hidden="true" />
            </Title>
          </summary>
          <ul className={`${styles.list} ${styles.phaseContent}`} role="list">
            {unmarked.map(({ item }) => <li key={item.id} className={styles.planItem}><Text>{item.nameSnapshot}</Text></li>)}
          </ul>
        </details>
      )}
    </Stack>
  );
}
