import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Metadata } from '../../src/modules/auth/session/coordinator';
import { BrowserCoordinator } from '../../src/modules/auth/session/coordinator';

class TestChannel extends EventTarget {
  static instances: TestChannel[] = [];
  readonly postMessage = vi.fn();
  readonly close = vi.fn();
  constructor(readonly name: string) {
    super();
    TestChannel.instances.push(this);
  }
}

const coordinators: BrowserCoordinator[] = [];
let stored: Metadata | undefined;
const store = {
  read: async () => (stored ? { ...stored } : undefined),
  write: async (value: Metadata) => {
    stored = { ...value };
  },
};
const secureDescriptor = Object.getOwnPropertyDescriptor(window, 'isSecureContext');
const locksDescriptor = Object.getOwnPropertyDescriptor(navigator, 'locks');
function coordinator() {
  const result = new BrowserCoordinator(store);
  coordinators.push(result);
  return result;
}

beforeEach(() => {
  localStorage.clear();
  stored = undefined;
  TestChannel.instances = [];
  vi.stubGlobal('BroadcastChannel', TestChannel);
  Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true });
});
afterEach(() => {
  for (const instance of coordinators.splice(0)) instance.dispose();
  if (secureDescriptor) Object.defineProperty(window, 'isSecureContext', secureDescriptor);
  else Reflect.deleteProperty(window, 'isSecureContext');
  if (locksDescriptor) Object.defineProperty(navigator, 'locks', locksDescriptor);
  else Reflect.deleteProperty(navigator, 'locks');
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('browser session coordinator', () => {
  it('uses one origin-wide native exclusive lock without stealing it', async () => {
    const request = vi.fn(
      async (_name: string, _options: LockOptions, callback: () => Promise<string>) => callback(),
    );
    Object.defineProperty(navigator, 'locks', { value: { request }, configurable: true });
    const work = vi.fn(async () => 'completed');

    await expect(coordinator().run(work)).resolves.toBe('completed');

    expect(request).toHaveBeenCalledExactlyOnceWith(
      'mtms.session',
      { mode: 'exclusive' },
      expect.any(Function),
    );
    expect(work).toHaveBeenCalledTimes(1);
  });

  it.each([false, true])(
    'fails closed if native locks are unavailable (secure context: %s)',
    async (secure) => {
      Object.defineProperty(window, 'isSecureContext', { value: secure, configurable: true });
      Object.defineProperty(navigator, 'locks', { value: undefined, configurable: true });
      const work = vi.fn(async () => undefined);

      await expect(coordinator().run(work)).rejects.toMatchObject({
        code: 'CAPABILITY_UNAVAILABLE',
      });

      expect(work).not.toHaveBeenCalled();
    },
  );

  it('does not attempt a cookie operation in an insecure non-local context', async () => {
    Object.defineProperty(window, 'isSecureContext', { value: false, configurable: true });
    const request = vi.fn();
    Object.defineProperty(navigator, 'locks', { value: { request }, configurable: true });

    await expect(coordinator().run(async () => undefined)).rejects.toMatchObject({
      code: 'CAPABILITY_UNAVAILABLE',
    });

    expect(request).not.toHaveBeenCalled();
  });

  it('preserves the durable in-flight marker across coordinator recreation', async () => {
    const metadata = { epoch: 9, blocked: true, inFlight: 'orphaned-operation' };
    const first = coordinator();
    await first.write(metadata);
    first.dispose();

    expect(coordinator().read()).toEqual(metadata);
    expect(localStorage.getItem('mtms.session')).toBe(JSON.stringify(metadata));
  });

  it.each([
    '{invalid json',
    'null',
    JSON.stringify({ epoch: -1, blocked: false }),
    JSON.stringify({ epoch: 1.5, blocked: false }),
    JSON.stringify({ epoch: 0, blocked: 'false' }),
    JSON.stringify({ epoch: 0, blocked: false, inFlight: 3 }),
  ])('fails closed on corrupt coordination metadata: %s', (value) => {
    localStorage.setItem('mtms.session', value);

    expect(() => coordinator().read()).toThrow(
      expect.objectContaining({ code: 'CAPABILITY_UNAVAILABLE' }),
    );
  });

  it('fails closed if durable coordination storage is denied', async () => {
    const instance = coordinator();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Denied', 'SecurityError');
    });

    await expect(
      instance.write({ epoch: 1, blocked: true, inFlight: 'must-persist-first' }),
    ).rejects.toMatchObject({ code: 'CAPABILITY_UNAVAILABLE' });
    expect(TestChannel.instances[0].postMessage).not.toHaveBeenCalled();
  });

  it('does not turn a successful metadata write into failure if BroadcastChannel fails', async () => {
    const instance = coordinator();
    TestChannel.instances[0].postMessage.mockImplementation(() => {
      throw new Error('Channel unavailable');
    });

    await expect(instance.write({ epoch: 1, blocked: false })).resolves.toBeUndefined();
    expect(instance.read()).toEqual({ epoch: 1, blocked: false });
  });

  it('falls back to credential-free storage notifications when BroadcastChannel is unavailable', async () => {
    vi.stubGlobal('BroadcastChannel', undefined);
    const instance = coordinator();
    const listener = vi.fn();
    const unsubscribe = instance.subscribe(listener);

    window.dispatchEvent(new StorageEvent('storage', { key: 'unrelated-preference' }));
    expect(listener).not.toHaveBeenCalled();
    window.dispatchEvent(new StorageEvent('storage', { key: 'mtms.session' }));
    await vi.waitFor(() => expect(listener).toHaveBeenCalledTimes(1));
    unsubscribe();
    window.dispatchEvent(new StorageEvent('storage', { key: 'mtms.session' }));
    await vi.waitFor(() => expect(listener).toHaveBeenCalledTimes(1));
  });
  it('reads committed metadata under the next lock rather than a stale localStorage hint', async () => {
    stored = { epoch: 5, blocked: false };
    localStorage.setItem(
      'mtms.session',
      JSON.stringify({ epoch: 5, blocked: false, inFlight: 'stale-process-cache' }),
    );
    Object.defineProperty(navigator, 'locks', {
      value: {
        request: async (_name: string, _options: LockOptions, callback: () => Promise<unknown>) =>
          callback(),
      },
      configurable: true,
    });
    const instance = coordinator();
    await instance.run(async () => {
      expect(instance.read()).toEqual({ epoch: 5, blocked: false });
    });
  });
});
