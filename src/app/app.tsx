import { Button, Loader, Text, Title } from '@mantine/core';
import { createHashHistory, RouterProvider } from '@tanstack/react-router';
import { useState } from 'react';
import { useAuth, type ReadyAuth } from '../auth/use-auth';
import { createAppRouter } from './router';
import { StandaloneScreen } from './screen';

const history = createHashHistory();

function AppRouter({ auth }: { auth: ReadyAuth }) {
  const [router] = useState(() => createAppRouter(history, auth));
  return <RouterProvider router={router} context={{ auth }} />;
}

export function App() {
  const auth = useAuth();

  switch (auth.status) {
    case 'loading':
      return (
        <StandaloneScreen>
          <Text role="status"><Loader size="xs" mr="xs" />Проверяем вход…</Text>
        </StandaloneScreen>
      );
    case 'unconfigured':
      return (
        <StandaloneScreen>
          <Title order={1}>Вход недоступен</Title>
          <Text>Подключение к аккаунтам ещё не настроено. Обратитесь к владельцу приложения.</Text>
        </StandaloneScreen>
      );
    case 'error':
      return (
        <StandaloneScreen>
          <Title order={1}>Не удалось проверить вход</Title>
          <Text>Проверьте интернет и попробуйте ещё раз.</Text>
          <Button size="md" onClick={auth.retry}>Повторить</Button>
        </StandaloneScreen>
      );
    case 'ready':
      // Remount the route tree and discard its cache when the account changes.
      return <AppRouter key={auth.user?.id ?? 'guest'} auth={auth} />;
  }
}
