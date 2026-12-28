import { Alert, Button, Group, Stack, Text } from '@mantine/core';
import { useNavigate } from '@tanstack/react-router';
import { elapsedWorkoutTime, sessionStats, type WorkoutSession } from '../domain/player/session';
import { useWorkoutContext, useWorkoutSession } from './workout-context';
import { formatWorkoutTime } from './workout-plan';

function description(session: WorkoutSession) {
  const { exercises, sets } = sessionStats(session);
  const duration = formatWorkoutTime(Math.floor(elapsedWorkoutTime(session, Date.now()) / 1000));
  const status = { active: 'В процессе', paused: 'На паузе', completed: 'Завершена', cancelled: 'Отменена' };
  return `${session.plan.title} · ${status[session.status]} · ${duration} · Упражнений ${exercises}, подходов ${sets}`;
}

export function SessionSyncStatus() {
  const state = useWorkoutSession();
  const { player } = useWorkoutContext();
  const navigate = useNavigate();
  const conflicts = state.syncEntries.filter(({ conflict }) => conflict);
  const pending = state.syncEntries.some((entry) => entry.pending && !entry.conflict);
  const unavailable = state.syncStatus === 'error';

  return (
    <>
      {unavailable && (
        <Alert color="red" role="alert" mb="md">
          <Text size="sm">Не удалось синхронизировать тренировки. Доступен прогресс с этого устройства.</Text>
          <Button size="sm" variant="subtle" onClick={player.refresh}>Повторить</Button>
        </Alert>
      )}
      {!unavailable && state.overviewError && (
        <Alert color="red" role="alert" mb="md">
          <Text size="sm">Не удалось обновить сведения о прошлых тренировках.</Text>
          <Button size="sm" variant="subtle" onClick={player.refresh}>Повторить</Button>
        </Alert>
      )}
      {!unavailable && pending && <Text mb="sm" size="sm" role="status">Тренировки ожидают синхронизации</Text>}
      {conflicts.map(({ id, conflict }) => {
        if (!conflict) return null;
        const local = [state.active, ...state.finished].find((item) => item?.id === id);
        if (!local) return null;
        const remote = conflict.remote.session;
        const other = conflict.kind === 'other-active';
        const remoteEditable = remote.status === 'active' || remote.status === 'paused';
        const canTakeRemote = other || !remoteEditable || !state.active || state.active.id === remote.id;
        return (
          <Alert key={id} color="lavender" title={other ? 'На сервере уже есть начатая тренировка' : 'Есть две версии тренировки'} mb="md">
            <Stack gap="xs">
              <Text size="sm">На устройстве · {description(local)}</Text>
              <Text size="sm">На сервере · {description(remote)}</Text>
              {!other && !remoteEditable && <Text size="sm">Серверная сессия уже закрыта. Её итог защищён от изменений.</Text>}
              {other && <Text size="sm">Чтобы синхронизировать локальную тренировку, сначала заверши текущую на сервере.</Text>}
              {!canTakeRemote && <Text size="sm">Заверши текущую тренировку на этом устройстве, чтобы открыть серверную.</Text>}
              <Group gap="xs">
                {canTakeRemote && (
                  <Button size="sm" variant="light" onClick={() => void player.resolve(id, 'remote').then((resolved) => {
                    if (other && resolved) void navigate({ to: '/workout/active' });
                  })}>
                    {other ? 'Открыть серверную тренировку' : 'Выбрать серверную версию'}
                  </Button>
                )}
                {!other && remoteEditable && (
                  <Button size="sm" variant="light" onClick={() => void player.resolve(id, 'local')}>
                    Оставить мою версию
                  </Button>
                )}
                {other && <Button size="sm" variant="subtle" onClick={player.refresh}>Проверить ещё раз</Button>}
              </Group>
              {other && state.active?.id === id && <Text size="sm">При открытии серверной тренировки локальный незавершённый вариант будет удалён.</Text>}
            </Stack>
          </Alert>
        );
      })}
    </>
  );
}
