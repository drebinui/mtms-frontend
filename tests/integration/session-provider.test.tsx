import { fireEvent, render, waitFor } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SessionProvider } from '../../src/app/SessionProvider';
import type { SessionData } from '../../src/interfaces/api';
import type { AuthApi, Metadata } from '../../src/interfaces/session';
import { SessionManager } from '../../src/services/sessionService';

const session: SessionData = {
  accessToken: 'test-token',
  tokenType: 'Bearer',
  expiresIn: 900,
  user: {
    id: '11111111-1111-4111-8111-111111111111',
    organizationId: '22222222-2222-4222-8222-222222222222',
    email: 'user@example.test',
    firstName: 'Alex',
    lastName: 'Miller',
    role: 'admin',
  },
};

const managers: SessionManager[] = [];
afterEach(() => {
  for (const manager of managers.splice(0)) manager.dispose();
});

function setup() {
  let visibility: DocumentVisibilityState = 'visible';
  vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility);
  let metadata: Metadata = { epoch: 0, blocked: false };
  const api: AuthApi = {
    login: vi.fn().mockResolvedValue(session),
    signup: vi.fn().mockResolvedValue(session),
    refresh: vi.fn().mockResolvedValue(session),
    logout: vi.fn().mockResolvedValue(undefined),
    me: vi.fn().mockResolvedValue(session.user),
  };
  const manager = new SessionManager({
    api,
    coordinator: {
      run: (callback) => callback(),
      read: () => ({ ...metadata }),
      write: (value) => {
        metadata = { ...value };
      },
      subscribe: () => () => undefined,
    },
    onReset: vi.fn(),
  });
  managers.push(manager);
  const view = render(
    <StrictMode>
      <SessionProvider manager={manager}>{null}</SessionProvider>
    </StrictMode>,
  );
  return {
    api,
    manager,
    ...view,
    changeVisibility(value: DocumentVisibilityState) {
      visibility = value;
      fireEvent(document, new Event('visibilitychange'));
    },
  };
}

describe('session provider lifecycle', () => {
  it('checks identity at startup and on tab return, without requests on focus or hiding', async () => {
    const { api, manager, changeVisibility } = setup();
    await manager.bootstrap();
    expect(api.refresh).toHaveBeenCalledTimes(1);
    expect(api.me).toHaveBeenCalledTimes(1);

    fireEvent(window, new Event('focus'));
    changeVisibility('visible');
    changeVisibility('hidden');
    fireEvent(window, new Event('focus'));
    expect(api.me).toHaveBeenCalledTimes(1);

    changeVisibility('visible');
    fireEvent(window, new Event('focus'));
    changeVisibility('visible');
    await manager.reconcile();
    expect(api.me).toHaveBeenCalledTimes(2);

    changeVisibility('hidden');
    changeVisibility('visible');
    await waitFor(() => expect(api.me).toHaveBeenCalledTimes(3));
    expect(api.refresh).toHaveBeenCalledTimes(1);
  });

  it('removes the visibility listener on unmount', async () => {
    const { api, manager, unmount, changeVisibility } = setup();
    await manager.bootstrap();
    expect(api.me).toHaveBeenCalledTimes(1);

    unmount();
    changeVisibility('hidden');
    changeVisibility('visible');
    fireEvent(window, new Event('focus'));
    await Promise.resolve();

    expect(api.me).toHaveBeenCalledTimes(1);
  });
});
