import { Alert, Button, Stack, Text, Title } from '@mantine/core';
import { Link, useNavigate } from '@tanstack/react-router';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import { useEffect } from 'react';
import layout from '../app/layout.module.css';
import { FinishedSession, finishedSessionLabel, SessionResult } from './session-result';
import { useWorkoutContext, useWorkoutSession } from './workout-context';
import { formatWorkoutTime } from './workout-plan';
import styles from './workout.module.css';

const dateFormat = new Intl.DateTimeFormat('ru', { dateStyle: 'short', timeStyle: 'short' });

function HistoryStorageStatus() {
  const { status } = useWorkoutSession();
  const { player } = useWorkoutContext();
  if (status !== 'storage-error') return null;
  return (
    <Alert color="red" role="alert">
      <Text size="sm">Не удалось прочитать историю на этом устройстве.</Text>
      <Button size="sm" variant="subtle" onClick={player.refresh}>Повторить</Button>
    </Alert>
  );
}

export function WorkoutHistoryScreen() {
  const { player } = useWorkoutContext();
  const { finished, status, syncStatus, history, historyStatus, overview, overviewError } = useWorkoutSession();
  const needsPage = syncStatus !== 'local' && !history && (overviewError || overview?.total !== 0);
  useEffect(() => {
    if (needsPage && status === 'ready' && syncStatus === 'idle' && historyStatus === 'idle') {
      void player.loadHistory();
    }
  }, [player, needsPage, status, syncStatus, historyStatus]);

  const byId = new Map(history?.items.map((item) => [item.id, item]));
  for (const session of finished) byId.set(session.id, session);
  const items = [...byId.values()].sort((a, b) => (b.finishedAtMs ?? 0) - (a.finishedAtMs ?? 0));
  return (
    <Stack gap="lg">
      <Title order={1} className={layout.title}>История</Title>
      <HistoryStorageStatus />
      {items.length > 0 ? (
        <ul className={`${styles.list} ${styles.workoutList}`} role="list">
          {items.map((session) => (
            <li key={session.id}>
              <Link className={styles.workoutLink} to="/history/$id" params={{ id: session.id }}>
                <Stack gap={4}>
                  <Text fw={650}>{session.plan.title}</Text>
                  <Text component="time" dateTime={new Date(session.startedAtMs).toISOString()} size="sm" className={layout.muted}>
                    {dateFormat.format(session.startedAtMs)}
                  </Text>
                  <Text size="sm">
                    {finishedSessionLabel(session)} · {formatWorkoutTime(Math.floor(session.progress.elapsedMs / 1000))}
                  </Text>
                </Stack>
                <ChevronRight size={20} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      ) : status === 'ready' && !needsPage && syncStatus !== 'error' && (
        <Stack className={layout.section} align="start">
          <Text>Здесь появятся итоги твоих тренировок.</Text>
          <Button component={Link} to="/" size="md">К подбору тренировки</Button>
        </Stack>
      )}
      {syncStatus === 'error' ? (
        <Text role="status">Для загрузки всей истории нужен интернет.</Text>
      ) : historyStatus === 'error' ? (
        <Alert color="red" role="alert">
          <Text size="sm">Не удалось загрузить историю.</Text>
          <Button size="sm" variant="subtle" onClick={player.loadHistory}>Повторить</Button>
        </Alert>
      ) : history?.next ? (
        <Button size="md" variant="light" loading={historyStatus === 'loading'} onClick={player.loadHistory}>Показать ещё</Button>
      ) : needsPage && status !== 'storage-error' && <Text role="status">Загружаем историю…</Text>}
    </Stack>
  );
}

export function WorkoutHistoryDetail({ id }: { id: string }) {
  const { setPreview } = useWorkoutContext();
  const navigate = useNavigate();

  return (
    <Stack gap="sm" className={styles.detailsScreen}>
      <div>
        <Button component={Link} to="/history" size="sm" variant="subtle" className={styles.backButton}
          leftSection={<ArrowLeft size={18} aria-hidden="true" />}>К истории</Button>
      </div>
      <HistoryStorageStatus />
      <FinishedSession key={id} id={id}>{(session) => (
        <SessionResult session={session} history={{
          date: dateFormat.format(session.startedAtMs),
          repeat: () => {
            setPreview({
              plan: session.plan,
              sourceWorkoutId: session.sourceWorkoutId,
              returnTo: { kind: 'history', id: session.id },
              saveId: crypto.randomUUID(),
            });
            void navigate({ to: '/workout/preview' });
          },
        }} />
      )}</FinishedSession>
    </Stack>
  );
}
