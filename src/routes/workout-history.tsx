import { Alert, Button, Stack, Text, Title } from '@mantine/core';
import { Link, useNavigate } from '@tanstack/react-router';
import layout from '../app/layout.module.css';
import { useWorkoutContext, useWorkoutSession } from './workout-context';
import { formatWorkoutTime } from './workout-plan';
import styles from './workout.module.css';
import { SessionResult } from './workout-player';

const dateFormat = new Intl.DateTimeFormat('ru', { dateStyle: 'medium', timeStyle: 'short' });
const statusLabels = { completed: 'Завершена', cancelled: 'Отменена' };

function HistoryStorageStatus() {
  const { finished, status, syncStatus } = useWorkoutSession();
  const { player } = useWorkoutContext();
  if (status === 'loading' || (syncStatus === 'syncing' && !finished.length)) {
    return <Text role="status">Загружаем историю…</Text>;
  }
  if (status !== 'storage-error') return null;
  return (
    <Alert color="red" role="alert">
      <Text size="sm">Не удалось прочитать историю на этом устройстве.</Text>
      <Button size="sm" variant="subtle" onClick={player.refresh}>Повторить</Button>
    </Alert>
  );
}

export function WorkoutHistoryScreen() {
  const { finished, status, syncStatus } = useWorkoutSession();
  return (
    <Stack gap="lg">
      <Title order={1} className={layout.title}>История</Title>
      <HistoryStorageStatus />
      {finished.length > 0 ? (
        <ul className={`${styles.list} ${styles.programs}`} role="list">
          {finished.map((session) => (
            <li key={session.id}>
              <Link className={styles.programLink} to="/history/$id" params={{ id: session.id }}>
                <Text fw={650}>{session.plan.title}</Text>
                <Text size="sm" className={layout.muted}>{dateFormat.format(session.startedAtMs)}</Text>
                <Text size="sm">
                  {session.status === 'completed' ? statusLabels.completed : statusLabels.cancelled}
                  {' · '}{formatWorkoutTime(Math.floor(session.progress.elapsedMs / 1000))}
                  {session.progress.earlyFinish && ' · Досрочно'}
                </Text>
              </Link>
            </li>
          ))}
        </ul>
      ) : status === 'ready' && syncStatus !== 'error' && syncStatus !== 'syncing' && (
        <div className={layout.section}><Text>Здесь появятся итоги твоих тренировок.</Text></div>
      )}
    </Stack>
  );
}

export function WorkoutHistoryDetail({ id }: { id: string }) {
  const { finished, status, syncStatus } = useWorkoutSession();
  const { setPreview } = useWorkoutContext();
  const navigate = useNavigate();
  const session = finished.find((entry) => entry.id === id);

  return (
    <Stack gap="lg" align="stretch">
      <div><Button component={Link} to="/history" variant="subtle">К истории</Button></div>
      <HistoryStorageStatus />
      {session ? (
        <>
          <Text className={layout.muted}>{dateFormat.format(session.startedAtMs)}</Text>
          <SessionResult session={session} history />
          <div>
            <Button size="md" onClick={() => {
              setPreview({ plan: session.plan, sourceWorkoutId: session.sourceWorkoutId, saveId: crypto.randomUUID() });
              void navigate({ to: '/workout/preview' });
            }}>Повторить тренировку</Button>
          </div>
        </>
      ) : status === 'ready' && syncStatus !== 'error' && syncStatus !== 'syncing' && <Text>Эта тренировка недоступна.</Text>}
    </Stack>
  );
}
