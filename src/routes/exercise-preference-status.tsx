import { Alert, Button, Stack, Text } from '@mantine/core';
import type { useExercisePreferences } from './exercise-preference-context';

export function ExercisePreferenceStatus({ preferences }: { preferences: ReturnType<typeof useExercisePreferences> }) {
  const { status, known, unsynced, refresh } = preferences;

  if (status === 'storage-error' || status === 'sync-error') {
    const message = status === 'storage-error'
      ? 'Не удалось прочитать или сохранить отметки на этом устройстве.'
      : unsynced
        ? 'Отметки сохранены на устройстве. Синхронизация пока недоступна.'
        : known
          ? 'Не удалось обновить отметки. Используем сохранённые на этом устройстве.'
          : 'Не удалось загрузить отметки. Проверь интернет.';

    return (
      <Alert color="red" role="alert">
        <Stack gap="xs" align="start">
          <Text size="sm">{message}</Text>
          <Button size="sm" variant="subtle" onClick={refresh}>Повторить</Button>
        </Stack>
      </Alert>
    );
  }
  if (status === 'loading') return <Text role="status" size="sm">Загружаем отметки…</Text>;
  if (status === 'saving' && unsynced) return <Text role="status" size="sm">Сохраняем отметки…</Text>;
  return null;
}
