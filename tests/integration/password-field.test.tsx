import { render, screen } from '@testing-library/react';
import type { FormEvent } from 'react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nextProvider } from 'react-i18next';
import i18n from '../../src/shared/i18n/index';
import { PasswordField } from '../../src/shared/ui/PasswordField';

beforeEach(async () => {
  await i18n.changeLanguage('en');
});

describe('accessible password visibility', () => {
  it('keeps password whitespace and value while toggling visibility without submitting', async () => {
    const user = userEvent.setup();
    const submit = vi.fn((event: FormEvent) => event.preventDefault());
    render(
      <I18nextProvider i18n={i18n}>
        <form onSubmit={submit}>
          <label htmlFor="password">Password</label>
          <PasswordField id="password" autoComplete="current-password" />
        </form>
      </I18nextProvider>,
    );
    const field = screen.getByLabelText('Password');
    await user.type(field, '  significant spaces  ');
    expect(field).toHaveAttribute('type', 'password');
    expect(field).toHaveAttribute('autocomplete', 'current-password');
    await user.click(screen.getByRole('button', { name: 'Show password' }));
    expect(field).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: 'Hide password' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(field).toHaveValue('  significant spaces  ');
    await user.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(field).toHaveAttribute('type', 'password');
    expect(field).toHaveValue('  significant spaces  ');
    expect(submit).not.toHaveBeenCalled();
  });
});
