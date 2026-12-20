import { createMemoryHistory } from '@tanstack/react-router';
import { createRequestHandler } from '@tanstack/react-router/ssr/server';
import { describe, expect, it } from 'vitest';
import type { ReadyAuth } from '../auth/use-auth';
import { createAppRouter } from './router';

const guest: ReadyAuth = {
  status: 'ready',
  user: null,
  signIn: async () => {},
  signOut: async () => {},
};

function resolveRoute(path: string, auth: ReadyAuth) {
  const handle = createRequestHandler({
    request: new Request(`https://mnlo.example${path}`),
    createRouter: () => createAppRouter(createMemoryHistory(), auth),
  });
  return handle(({ router }) => Response.json(router.state.matches.at(-1)?.params));
}

describe('private routes', () => {
  it.each([
    '/', '/workout/preview', '/workout/active', '/workouts', '/workouts/one',
    '/exercises', '/exercises/one', '/history', '/history/one',
  ])('requires an active account for %s', async (path) => {
    const response = await resolveRoute(path, guest);
    expect(response.headers.get('Location')).toBe('/login');
  });

  it('allows a signed-in account to open a deep link', async () => {
    const response = await resolveRoute('/workouts/one', { ...guest, user: { id: 'one' } });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ id: 'one' });
  });

  it('returns a signed-in account from login to Today', async () => {
    const response = await resolveRoute('/login', { ...guest, user: { id: 'one' } });
    expect(response.headers.get('Location')).toBe('/');
  });
});
