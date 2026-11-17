import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../src/services/apiErrors';
import LoginPage from '../../src/containers/auth/LoginContainer';
import SignupPage from '../../src/containers/auth/SignupContainer';
import i18n from '../../src/shared/i18n/index';

const session = vi.hoisted(() => ({
  status: 'anonymous',
  user: null,
  error: null as ApiError | null,
  manager: {
    login: vi.fn().mockResolvedValue(undefined),
    signup: vi.fn().mockResolvedValue(undefined),
    logout: vi.fn().mockResolvedValue(undefined),
    retrySession: vi.fn().mockResolvedValue(undefined),
  },
}));

vi.mock('../../src/hooks/useSession', () => ({ useSession: () => session }));

function page(component: ReactElement) {
  return render(
    <MemoryRouter>
      <I18nextProvider i18n={i18n}>{component}</I18nextProvider>
    </MemoryRouter>,
  );
}

beforeEach(async () => {
  session.status = 'anonymous';
  session.error = null;
  await i18n.changeLanguage('en');
});

describe('login form', { timeout: 15000 }, () => {
  it('validates empty input without sending an authentication request', async () => {
    const user = userEvent.setup();
    page(<LoginPage />);
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    await waitFor(() =>
      expect(screen.getAllByText('This field is required.').length).toBeGreaterThanOrEqual(2),
    );
    expect(session.manager.login).not.toHaveBeenCalled();
  });

  it('submits normalized email and the exact password, including surrounding spaces', async () => {
    const user = userEvent.setup();
    page(<LoginPage />);
    fireEvent.change(screen.getByLabelText('Email address'), {
      target: { value: 'ADMIN@EXAMPLE.COM' },
    });
    fireEvent.change(screen.getByLabelText('Password', { exact: true }), {
      target: { value: '  exact password  ' },
    });
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    await waitFor(() =>
      expect(session.manager.login).toHaveBeenCalledExactlyOnceWith({
        email: 'admin@example.com',
        password: '  exact password  ',
      }),
    );
    expect(screen.queryByRole('link', { name: /recover|forgot|reset/i })).not.toBeInTheDocument();
  });

  it('preserves input after rejection and translates the visible credential error', async () => {
    const user = userEvent.setup();
    session.error = new ApiError('UNAUTHENTICATED', 401);
    page(<LoginPage />);
    fireEvent.change(screen.getByLabelText('Email address'), {
      target: { value: 'admin@example.com' },
    });
    fireEvent.change(screen.getByLabelText('Password', { exact: true }), {
      target: { value: 'not the password' },
    });
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(
      await screen.findByText('The email address or password is incorrect.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Email address')).toHaveValue('admin@example.com');
    expect(screen.getByLabelText('Password', { exact: true })).toHaveValue('not the password');
    await act(async () => {
      await i18n.changeLanguage('de');
    });
    expect(screen.getByText(i18n.t('auth:login.invalidCredentials'))).toBeInTheDocument();
    expect(
      screen.queryByText('The email address or password is incorrect.'),
    ).not.toBeInTheDocument();
  });

  it('shows recovery guidance without a retry button after an ambiguous logout', () => {
    session.status = 'signedOutPendingRevocation';
    session.error = new ApiError('SESSION_BLOCKED');
    page(<LoginPage />);
    expect(screen.getByText(i18n.t('uncertainDescription'))).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
    expect(screen.getByLabelText('Email address')).toBeDisabled();
  });

  it('blocks new credentials while server-side logout is still unconfirmed', () => {
    session.status = 'signedOutPendingRevocation';
    session.error = new ApiError('NETWORK_ERROR');
    page(<LoginPage />);
    expect(screen.getByLabelText('Email address')).toBeDisabled();
    expect(screen.getByLabelText('Password', { exact: true })).toBeDisabled();
    expect(screen.getByText('Sign-out could not be confirmed')).toBeInTheDocument();
    expect(session.manager.login).not.toHaveBeenCalled();
  });
});

describe('new-company signup form', { timeout: 15000 }, () => {
  it('sends only new-company fields and preserves the password without offering role selection', async () => {
    const user = userEvent.setup();
    page(<SignupPage />);
    fireEvent.change(screen.getByLabelText('Company name'), {
      target: { value: '  New Logistics  ' },
    });
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: '  Alex  ' } });
    fireEvent.change(screen.getByLabelText('Last name'), { target: { value: '  Smith  ' } });
    fireEvent.change(screen.getByLabelText('Email address'), {
      target: { value: 'ALEX@EXAMPLE.COM' },
    });
    fireEvent.change(screen.getByLabelText('Password', { exact: true }), {
      target: { value: '  initial password  ' },
    });
    await user.click(screen.getByRole('button', { name: 'Create workspace' }));
    await waitFor(() =>
      expect(session.manager.signup).toHaveBeenCalledExactlyOnceWith({
        organizationName: 'New Logistics',
        firstName: 'Alex',
        lastName: 'Smith',
        email: 'alex@example.com',
        password: '  initial password  ',
      }),
    );
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Role')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Organization ID')).not.toBeInTheDocument();
  });

  it('selects duplicate-email feedback in the signup container and keeps entered values', async () => {
    session.error = new ApiError('CONFLICT', 409);
    page(<SignupPage />);
    for (const [label, value] of [
      ['Company name', 'New Logistics'],
      ['First name', 'Alex'],
      ['Last name', 'Smith'],
      ['Email address', 'alex@example.com'],
      ['Password', 'initial password'],
    ]) {
      fireEvent.change(screen.getByLabelText(label, { exact: true }), { target: { value } });
    }
    await userEvent.setup().click(screen.getByRole('button', { name: 'Create workspace' }));
    expect(
      await screen.findByText('An account with this email address already exists.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Email address')).toHaveValue('alex@example.com');
  });

  it('rejects an all-space password without calling signup', async () => {
    const user = userEvent.setup();
    page(<SignupPage />);
    fireEvent.change(screen.getByLabelText('Company name'), { target: { value: 'New Logistics' } });
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Alex' } });
    fireEvent.change(screen.getByLabelText('Last name'), { target: { value: 'Smith' } });
    fireEvent.change(screen.getByLabelText('Email address'), {
      target: { value: 'alex@example.com' },
    });
    fireEvent.change(screen.getByLabelText('Password', { exact: true }), {
      target: { value: '        ' },
    });
    await user.click(screen.getByRole('button', { name: 'Create workspace' }));
    expect(await screen.findByText(i18n.t('validation:passwordWhitespace'))).toBeInTheDocument();
    expect(session.manager.signup).not.toHaveBeenCalled();
  });
});
