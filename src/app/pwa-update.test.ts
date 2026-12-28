import { afterEach, expect, it, vi } from 'vitest';
import { watchFirstInstall } from './pwa-update';

afterEach(() => vi.unstubAllGlobals());

function setup(controller: object | null = null) {
  const workers = Object.assign(new EventTarget(), { controller });
  const reload = vi.fn();
  vi.stubGlobal('navigator', { serviceWorker: workers });
  vi.stubGlobal('window', { location: { reload } });
  const stop = watchFirstInstall();
  function change(next: object) {
    workers.controller = next;
    workers.dispatchEvent(new Event('controllerchange'));
  }
  return { change, reload, stop };
}

it('reloads the first tab once when another tab activates an update', () => {
  const { change, reload } = setup();
  const initial = {};
  change(initial);
  change(initial);
  expect(reload).not.toHaveBeenCalled();
  change({});
  expect(reload).toHaveBeenCalledTimes(1);
  change({});
  expect(reload).toHaveBeenCalledTimes(1);
});

it('leaves already controlled tabs to Workbox', () => {
  const { change, reload } = setup({});
  change({});
  expect(reload).not.toHaveBeenCalled();
});

it('stops listening on unmount', () => {
  const { change, reload, stop } = setup();
  change({});
  stop?.();
  change({});
  expect(reload).not.toHaveBeenCalled();
});
