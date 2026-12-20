import { Alert, Button, Group, Text } from '@mantine/core';
import { useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import styles from './layout.module.css';

export function PwaUpdate() {
  const [unavailable, setUnavailable] = useState(false);
  const [updateFailed, setUpdateFailed] = useState(false);
  const [updating, setUpdating] = useState(false);
  const { needRefresh: [needRefresh, setNeedRefresh], updateServiceWorker } = useRegisterSW({
    onRegisterError: () => setUnavailable(true),
  });

  if (!needRefresh && !unavailable) return null;

  async function update() {
    setUpdating(true);
    setUpdateFailed(false);
    try {
      await updateServiceWorker(true);
    } catch {
      setUpdateFailed(true);
    } finally {
      setUpdating(false);
    }
  }

  return (
    <aside className={styles.pwaNotice} aria-label="Приложение Мило">
      <Alert color={updateFailed || unavailable ? 'red' : 'lavender'}>
        <Text role="status" size="sm">
          {unavailable ? 'Не удалось подготовить приложение для работы без сети.'
            : updateFailed ? 'Не удалось обновить приложение. Попробуй ещё раз.'
            : 'Доступно обновление Мило.'}
        </Text>
        <Group gap="xs" mt={4}>
          {needRefresh && <Button size="sm" loading={updating} onClick={() => void update()}>Обновить</Button>}
          <Button size="sm" variant="subtle" disabled={updating} onClick={() => {
            setNeedRefresh(false);
            setUnavailable(false);
            setUpdateFailed(false);
          }}>{needRefresh ? 'Позже' : 'Закрыть'}</Button>
        </Group>
      </Alert>
    </aside>
  );
}
