import { isAuthRetryableFetchError } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { supabase } from '../data/supabase';

type User = { id: string };
type Credentials = { email: string; password: string };

export type ReadyAuth = {
  status: 'ready';
  user: User | null;
  signIn: (credentials: Credentials) => Promise<void>;
  signOut: () => Promise<void>;
};

type AuthState =
  | { status: 'loading' }
  | { status: 'unconfigured' }
  | { status: 'error'; retry: () => void }
  | ReadyAuth;

const mockSessionKey = 'mnlo:dev-session';
const mockUser = { id: '00000000-0000-4000-8000-000000000001' };

export function useAuth(): AuthState {
  const [user, setUser] = useState<User | null | undefined>(() => {
    if (__MNLO_DEV_MOCK__) {
      return sessionStorage.getItem(mockSessionKey) === '1' ? mockUser : null;
    }
    return undefined;
  });
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!supabase) return;

    let disposed = false;
    let receivedAuthEvent = false;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'INITIAL_SESSION' || disposed) return;
      receivedAuthEvent = true;
      setUser(session?.user ?? null);
      setFailed(false);
    });

    void supabase.auth.getSession().then(({ data, error }) => {
      if (disposed || receivedAuthEvent) return;
      if (error) {
        setFailed(true);
        return;
      }
      setUser(data.session?.user ?? null);
    }).catch(() => {
      if (!disposed && !receivedAuthEvent) setFailed(true);
    });

    return () => {
      disposed = true;
      subscription.unsubscribe();
    };
  }, [attempt]);

  if (__MNLO_DEV_MOCK__) {
    return {
      status: 'ready',
      user: user ?? null,
      async signIn() {
        sessionStorage.setItem(mockSessionKey, '1');
        setUser(mockUser);
      },
      async signOut() {
        sessionStorage.removeItem(mockSessionKey);
        setUser(null);
      },
    };
  }

  if (!supabase) return { status: 'unconfigured' };
  const client = supabase;

  if (failed) {
    return {
      status: 'error',
      retry: () => {
        setFailed(false);
        setUser(undefined);
        setAttempt((value) => value + 1);
      },
    };
  }
  if (user === undefined) return { status: 'loading' };

  return {
    status: 'ready',
    user,
    async signIn({ email, password }) {
      const { error } = await client.auth.signInWithPassword({ email, password });
      if (error) {
        if (error.code === 'invalid_credentials') {
          throw new Error('Проверьте почту и пароль.');
        }
        if (isAuthRetryableFetchError(error)) {
          throw new Error('Не удалось подключиться. Проверьте интернет и попробуйте ещё раз.');
        }
        throw new Error('Не удалось войти. Попробуйте ещё раз.');
      }
    },
    async signOut() {
      const { error } = await client.auth.signOut({ scope: 'local' });
      if (error) throw new Error('Не удалось выйти. Проверьте соединение и попробуйте ещё раз.');
    },
  };
}
