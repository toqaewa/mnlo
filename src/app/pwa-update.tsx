import { Alert, Button, Group, Text } from '@mantine/core';
import { useEffect, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import styles from './layout.module.css';

// Workbox only reloads tabs that already had a controller at registration.
export function watchFirstInstall() {
  const workers = navigator.serviceWorker;
  if (!workers || workers.controller) return;

  let first: ServiceWorker | null = null;
  function onChange() {
    if (!workers.controller) return;
    first ??= workers.controller;
    if (workers.controller !== first) {
      workers.removeEventListener('controllerchange', onChange);
      window.location.reload();
    }
  }
  workers.addEventListener('controllerchange', onChange);
  return () => workers.removeEventListener('controllerchange', onChange);
}

export function PwaUpdate() {
  useEffect(watchFirstInstall, []);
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
