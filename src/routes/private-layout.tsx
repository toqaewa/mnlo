import { Alert, Button, Text } from '@mantine/core';
import { Link, Outlet, useMatchRoute, useRouterState } from '@tanstack/react-router';
import { CalendarDays, Dumbbell, History, LayoutList } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import styles from '../app/layout.module.css';
import type { ReadyAuth } from '../auth/use-auth';
import { exerciseCatalog } from '../data/catalog';
import { createPreferenceStore } from '../data/exercise-preferences';
import { createSavedWorkoutsStore } from '../data/saved-workouts';
import { createSessionRepository } from '../data/session-repository';
import { supabase } from '../data/supabase';
import { createUserRepository } from '../data/user-repository';
import { createWorkoutPlayer } from '../data/workout-player';
import { ExercisePreferenceContext } from './exercise-preference-context';
import { WorkoutContext, type WorkoutPreview } from './workout-context';
import { SessionSyncStatus } from './session-sync';

const tabs = [
  { to: '/', label: 'Сегодня', Icon: CalendarDays },
  { to: '/workouts', label: 'Мои программы', Icon: LayoutList },
  { to: '/exercises', label: 'Упражнения', Icon: Dumbbell },
  { to: '/history', label: 'История', Icon: History },
] as const;

export function PrivateLayout({ auth, userId }: { auth: ReadyAuth; userId: string }) {
  const matchRoute = useMatchRoute();
  const path = useRouterState({ select: (state) => state.resolvedLocation?.pathname });
  const previousPath = useRef(path);
  const content = useRef<HTMLElement>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState<WorkoutPreview | null>(null);
  const [repository] = useState(() => supabase && createUserRepository(supabase, userId));
  const [preferences] = useState(() => createPreferenceStore(
    userId,
    repository,
    {
      getItem: (key) => window.localStorage.getItem(key),
      setItem: (key, value) => window.localStorage.setItem(key, value),
      removeItem: (key) => window.localStorage.removeItem(key),
    },
  ));
  const [programs] = useState(() => createSavedWorkoutsStore(userId, repository, () => window.localStorage));
  const [player] = useState(() => createWorkoutPlayer(userId, __MNLO_DEV_MOCK__, {
    getItem: (key) => window.localStorage.getItem(key),
    setItem: (key, value) => window.localStorage.setItem(key, value),
    removeItem: (key) => window.localStorage.removeItem(key),
  }, supabase && createSessionRepository(supabase, userId)));
  const showTabs = !matchRoute({ to: '/workout/active' });
  const previewTab = path === '/workout/preview' && preview
    ? preview.returnTo?.kind === 'program' ? '/workouts' : preview.returnTo?.kind === 'history' ? '/history' : '/'
    : undefined;

  useEffect(() => {
    if (!path) return;
    if (previousPath.current && previousPath.current !== path) content.current?.focus({ preventScroll: true });
    previousPath.current = path;
  }, [path]);

  useEffect(() => {
    const disconnect = player.connect();
    function reload(event: StorageEvent) {
      if (event.key !== player.key && event.key !== null) return;
      const before = player.getSnapshot();
      player.reload();
      const after = player.getSnapshot();
      // Another tab can remove an uploaded result from the shared queue.
      if (event.newValue && (after.finished.length < before.finished.length ||
        (before.active && !after.active && after.finished.length === before.finished.length))) player.refresh();
    }

    window.addEventListener('storage', reload);
    window.addEventListener('online', player.refresh);
    window.addEventListener('focus', player.refresh);
    return () => {
      disconnect();
      window.removeEventListener('storage', reload);
      window.removeEventListener('online', player.refresh);
      window.removeEventListener('focus', player.refresh);
    };
  }, [player]);

  useEffect(() => {
    const stop = programs.start();
    function reload(event: StorageEvent) {
      if (event.key === null || event.key.startsWith(programs.prefix)) programs.reload();
    }

    window.addEventListener('online', programs.refresh);
    window.addEventListener('focus', programs.refresh);
    window.addEventListener('storage', reload);
    return () => {
      stop();
      window.removeEventListener('online', programs.refresh);
      window.removeEventListener('focus', programs.refresh);
      window.removeEventListener('storage', reload);
    };
  }, [programs]);

  useEffect(() => {
    if (!exerciseCatalog.exercises.length) return;
    const stop = preferences.start();
    function reload(event: StorageEvent) {
      if (event.key === preferences.key || event.key === null) preferences.reload();
    }

    window.addEventListener('online', preferences.refresh);
    window.addEventListener('storage', reload);
    return () => {
      stop();
      window.removeEventListener('online', preferences.refresh);
      window.removeEventListener('storage', reload);
    };
  }, [preferences]);

  async function signOut() {
    preferences.reload();
    programs.reload();
    player.reload();
    if ((preferences.getSnapshot().unsynced || programs.getSnapshot().programs.some((entry) => entry.pending) ||
      player.getSnapshot().unsynced) &&
      !window.confirm('Есть данные, которые ещё не синхронизированы. Выйти и удалить их с этого устройства?')) return;

    setPending(true);
    setError('');
    preferences.stop();
    programs.stop();
    player.disconnect();

    try {
      await auth.signOut();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Не удалось выйти. Попробуйте ещё раз.');
      setPending(false);
      if (exerciseCatalog.exercises.length) preferences.start();
      programs.start();
      player.connect();
      return;
    }
    programs.clear();
    await preferences.clear();
    await player.clear();
  }

  return (
    <div className={showTabs ? `${styles.shell} ${styles.withTabs}` : styles.shell}>
      <button className={styles.skip} onClick={() => content.current?.focus()}>
        К содержимому
      </button>
      <div id="app-scroll-pane" className={styles.scrollPane}>
        <header className={styles.header}>
          <span className={styles.brand} role="img" aria-label="Мило">MNLO</span>
          {showTabs && <Button size="md" variant="subtle" loading={pending} onClick={signOut}>Выйти</Button>}
        </header>

        <main ref={content} id="main-content" className={styles.content} tabIndex={-1}>
          {__MNLO_DEV_MOCK__ && <Text mb="md" className={styles.muted}>Режим разработки</Text>}
          {error && <Alert mb="md" color="red" role="alert">{error}</Alert>}
          <ExercisePreferenceContext.Provider value={preferences}>
            <WorkoutContext.Provider value={{ preview, setPreview, programs, player }}>
              <SessionSyncStatus />
              <Outlet />
            </WorkoutContext.Provider>
          </ExercisePreferenceContext.Provider>
        </main>
      </div>

      {showTabs && (
        <div className={styles.tabBar}>
          <nav className={styles.tabs} aria-label="Основная навигация">
            {tabs.map(({ to, label, Icon }) => (
              <Link key={to} to={to} className={styles.tab} activeOptions={{ exact: to === '/' }}
                aria-current={previewTab === to ? 'location' : undefined}>
                <Icon size={18} strokeWidth={1.6} aria-hidden="true" />
                <span>{label}</span>
              </Link>
            ))}
          </nav>
        </div>
      )}
    </div>
  );
}
