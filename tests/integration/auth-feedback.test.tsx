import { act, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { I18nextProvider } from 'react-i18next';
import { ApiError } from '../../src/services/apiErrors';
import i18n from '../../src/shared/i18n/index';
import { ApiFeedback } from '../../src/shared/ui/ApiFeedback';

function feedback(error: ApiError | null, messageKey?: string) {
  return render(
    <I18nextProvider i18n={i18n}>
      <ApiFeedback error={error} messageKey={messageKey} />
    </I18nextProvider>,
  );
}

beforeEach(async () => {
  await i18n.changeLanguage('en');
});

describe('actionable authentication feedback', () => {
  it('does not render an empty alert before an error', () => {
    feedback(null);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('describes a login 401 as invalid credentials without exposing server internals', () => {
    const reference = '11111111-1111-4111-8111-111111111111';
    feedback(
      new ApiError('UNAUTHENTICATED', 401, { requestId: reference }),
      'auth:login.invalidCredentials',
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      'The email address or password is incorrect.',
    );
    expect(screen.getByRole('alert')).toHaveTextContent(`Support reference: ${reference}`);
    expect(screen.getByRole('alert')).not.toHaveTextContent('UNAUTHENTICATED');
  });

  it('distinguishes duplicate company-signup email from generic conflicts', () => {
    feedback(new ApiError('CONFLICT', 409), 'auth:signup.duplicateEmail');
    expect(screen.getByRole('alert')).toHaveTextContent(
      'An account with this email address already exists.',
    );
  });

  it('preserves rate-limit retry guidance', () => {
    feedback(new ApiError('TOO_MANY_REQUESTS', 429, { retryAfterSeconds: 37 }));
    expect(screen.getByRole('alert')).toHaveTextContent('Too many attempts.');
    expect(screen.getByRole('alert')).toHaveTextContent('Please try again in 37 seconds.');
  });

  it('does not misreport a transport outage as incorrect credentials', () => {
    feedback(new ApiError('NETWORK_ERROR'));
    expect(screen.getByRole('alert')).toHaveTextContent('We couldn’t reach the server.');
    expect(screen.getByRole('alert')).not.toHaveTextContent('password is incorrect');
  });

  it('uses a safe localized fallback for an unrecognized code', () => {
    feedback(new ApiError('INTERNAL_DATABASE_CONNECTION_DETAILS', 500));
    expect(screen.getByRole('alert')).toHaveTextContent(
      'The request could not be completed. Please try again.',
    );
    expect(screen.getByRole('alert')).not.toHaveTextContent('INTERNAL_DATABASE');
  });

  it('updates an already visible error when the language changes', async () => {
    feedback(new ApiError('UNAUTHENTICATED', 401), 'auth:login.invalidCredentials');
    await act(async () => {
      await i18n.changeLanguage('ru');
    });
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Неверный адрес электронной почты или пароль.',
    );
    expect(document.documentElement.lang).toBe('ru');
    expect(
      screen.queryByText('The email address or password is incorrect.'),
    ).not.toBeInTheDocument();
  });
});
