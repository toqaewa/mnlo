import { Alert, Button, PasswordInput, Stack, Text, TextInput, Title } from '@mantine/core';
import { type SubmitEvent, useRef, useState } from 'react';
import styles from '../app/layout.module.css';
import { StandaloneScreen } from '../app/screen';
import type { ReadyAuth } from '../auth/use-auth';

export function LoginScreen({ auth }: { auth: ReadyAuth }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const passwordInput = useRef<HTMLInputElement>(null);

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
      setError(failure instanceof Error ? failure.message : 'Не удалось войти. Попробуй ещё раз.');
    } finally {
      setPending(false);
    }
  }

  return (
    <StandaloneScreen>
      <Stack gap={6}>
        <Title order={1} className={styles.title}>Мило</Title>
        <Text size="lg" className={styles.muted}>Двигайся в своём темпе</Text>
      </Stack>

      {__MNLO_DEV_MOCK__ && (
        <Alert color="lavender" title="Режим разработки">
          Локальный вход без аккаунта Supabase.
        </Alert>
      )}

      <form onSubmit={submit} onChange={() => { if (error) setError(''); }} aria-busy={pending}>
        <Stack gap="sm">
          {!__MNLO_DEV_MOCK__ && (
            <>
              <TextInput name="email" label="Электронная почта" type="email" size="md"
                autoComplete="username" autoCapitalize="none" spellCheck={false} enterKeyHint="next" required
                onKeyDown={(event) => {
                  if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
                  event.preventDefault();
                  if (event.currentTarget.reportValidity()) passwordInput.current?.focus();
                }} />
              <PasswordInput ref={passwordInput} name="password" label="Пароль" size="md"
                autoComplete="current-password" enterKeyHint="go"
                visible={passwordVisible} onVisibilityChange={setPasswordVisible}
                visibilityToggleButtonProps={{ 'aria-label': passwordVisible ? 'Скрыть пароль' : 'Показать пароль' }} required />
            </>
          )}
          {error && <Alert color="red" role="alert">{error}</Alert>}
          <Button type="submit" size="md" loading={pending} fullWidth>
            {__MNLO_DEV_MOCK__ ? 'Войти в тестовый аккаунт' : 'Войти'}
          </Button>
        </Stack>
      </form>
    </StandaloneScreen>
  );
}
