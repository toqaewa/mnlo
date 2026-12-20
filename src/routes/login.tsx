import { Alert, Button, PasswordInput, Stack, Text, TextInput, Title } from '@mantine/core';
import { type SubmitEvent, useState } from 'react';
import styles from '../app/layout.module.css';
import { StandaloneScreen } from '../app/screen';
import type { ReadyAuth } from '../auth/use-auth';

export function LoginScreen({ auth }: { auth: ReadyAuth }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget);
    setError('');
    setPending(true);

    try {
      await auth.signIn({
        email: String(form.get('email') ?? '').trim(),
        password: String(form.get('password') ?? ''),
      });
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Не удалось войти. Попробуйте ещё раз.');
    } finally {
      setPending(false);
    }
  }

  return (
    <StandaloneScreen>
      <Stack gap="xs">
        <Title order={1} className={styles.title}>Мило</Title>
        <Text size="lg" className={styles.muted}>Двигайся в своём темпе</Text>
      </Stack>

      {__MNLO_DEV_MOCK__ && (
        <Alert color="lavender" title="Режим разработки">
          Локальный вход без аккаунта Supabase.
        </Alert>
      )}

      <form onSubmit={submit}>
        <Stack gap="md">
          {error && <Alert color="red" role="alert">{error}</Alert>}
          {!__MNLO_DEV_MOCK__ && (
            <>
              <TextInput name="email" label="Электронная почта" type="email" size="md"
                autoComplete="username" autoCapitalize="none" spellCheck={false} required />
              <PasswordInput name="password" label="Пароль" size="md" autoComplete="current-password"
                visible={passwordVisible} onVisibilityChange={setPasswordVisible}
                visibilityToggleButtonProps={{ 'aria-label': passwordVisible ? 'Скрыть пароль' : 'Показать пароль' }} required />
            </>
          )}
          <Button type="submit" size="md" loading={pending} fullWidth>
            {__MNLO_DEV_MOCK__ ? 'Войти в тестовый аккаунт' : 'Войти'}
          </Button>
        </Stack>
      </form>
    </StandaloneScreen>
  );
}
