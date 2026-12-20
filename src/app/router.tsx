import { Button, Text, Title } from '@mantine/core';
import {
  createRootRouteWithContext,
  createRoute,
  createRouter,
  lazyRouteComponent,
  Link,
  Outlet,
  redirect,
  type RouterHistory,
} from '@tanstack/react-router';
import type { ReadyAuth } from '../auth/use-auth';
import { LoginScreen } from '../routes/login';
import { StandaloneScreen } from './screen';

const PrivateLayout = lazyRouteComponent(() => import('../routes/private-layout'), 'PrivateLayout');
const ExerciseDetailScreen = lazyRouteComponent(() => import('../routes/exercise-catalog'), 'ExerciseDetailScreen');
const SavedProgramScreen = lazyRouteComponent(() => import('../routes/saved-programs'), 'SavedProgramScreen');
const WorkoutHistoryDetail = lazyRouteComponent(() => import('../routes/workout-history'), 'WorkoutHistoryDetail');

const rootRoute = createRootRouteWithContext<{ auth: ReadyAuth }>()({
  component: Outlet,
  notFoundComponent: () => (
    <StandaloneScreen>
      <Title order={1}>Страница не найдена</Title>
      <Button component={Link} to="/" size="md">На главную</Button>
    </StandaloneScreen>
  ),
});

const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/login',
  beforeLoad: ({ context }) => {
    if (context.auth.user) throw redirect({ to: '/', replace: true });
  },
  component: function Login() {
    const { auth } = loginRoute.useRouteContext();
    return <LoginScreen auth={auth} />;
  },
});

const privateRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: 'private',
  wrapInSuspense: true,
  beforeLoad: ({ context }) => {
    if (!context.auth.user) throw redirect({ to: '/login', replace: true });
    return { userId: context.auth.user.id };
  },
  component: function Private() {
    const { auth, userId } = privateRoute.useRouteContext();
    return <PrivateLayout auth={auth} userId={userId} />;
  },
});

const exercisesRoute = createRoute({
  getParentRoute: () => privateRoute,
  path: '/exercises',
  component: lazyRouteComponent(() => import('../routes/exercise-catalog'), 'ExerciseCatalogScreen'),
});

const exerciseRoute = createRoute({
  getParentRoute: () => privateRoute,
  path: '/exercises/$id',
  wrapInSuspense: true,
  component: function Exercise() {
    const { id } = exerciseRoute.useParams();
    return <ExerciseDetailScreen id={id} />;
  },
});

const savedProgramRoute = createRoute({
  getParentRoute: () => privateRoute,
  path: '/workouts/$id',
  wrapInSuspense: true,
  component: function SavedProgram() {
    const { id } = savedProgramRoute.useParams();
    return <SavedProgramScreen id={id} />;
  },
});

const historyDetailRoute = createRoute({
  getParentRoute: () => privateRoute,
  path: '/history/$id',
  wrapInSuspense: true,
  component: function HistoryDetail() {
    const { id } = historyDetailRoute.useParams();
    return <WorkoutHistoryDetail id={id} />;
  },
});

const routeTree = rootRoute.addChildren([
  loginRoute,
  privateRoute.addChildren([
    createRoute({
      getParentRoute: () => privateRoute, path: '/',
      component: lazyRouteComponent(() => import('../routes/today'), 'TodayScreen'),
    }),
    createRoute({
      getParentRoute: () => privateRoute, path: '/workout/preview',
      component: lazyRouteComponent(() => import('../routes/workout-preview'), 'WorkoutPreviewScreen'),
    }),
    createRoute({
      getParentRoute: () => privateRoute, path: '/workout/active',
      component: lazyRouteComponent(() => import('../routes/workout-player'), 'WorkoutPlayerScreen'),
    }),
    createRoute({
      getParentRoute: () => privateRoute, path: '/workouts',
      component: lazyRouteComponent(() => import('../routes/saved-programs'), 'SavedProgramsScreen'),
    }),
    savedProgramRoute,
    exercisesRoute,
    exerciseRoute,
    createRoute({
      getParentRoute: () => privateRoute, path: '/history',
      component: lazyRouteComponent(() => import('../routes/workout-history'), 'WorkoutHistoryScreen'),
    }),
    historyDetailRoute,
  ]),
]);

export function createAppRouter(history: RouterHistory, auth: ReadyAuth) {
  return createRouter({
    routeTree, history, context: { auth },
    defaultPendingComponent: () => <Text role="status" m="md">Загружаем раздел…</Text>,
    defaultErrorComponent: () => (
      <StandaloneScreen>
        <Title order={1}>Не удалось открыть раздел</Title>
        <Text>Проверь подключение к интернету и попробуй снова.</Text>
        <Button size="md" onClick={() => window.location.reload()}>Повторить</Button>
      </StandaloneScreen>
    ),
  });
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof createAppRouter>;
  }
}
