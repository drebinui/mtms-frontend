import { describe, expect, it } from 'vitest';
import { loginSchema, signupSchema } from '../../src/modules/auth/schemas';

const companySignup = {
  organizationName: '  Freight Company  ',
  firstName: '  Alice  ',
  lastName: '  Smith  ',
  email: '  ALICE@EXAMPLE.COM  ',
  password: '  correct horse battery  ',
};

describe('authentication form contracts', () => {
  it('normalizes identity fields without modifying the exact signup password', () => {
    expect(signupSchema.parse(companySignup)).toEqual({
      organizationName: 'Freight Company',
      firstName: 'Alice',
      lastName: 'Smith',
      email: 'alice@example.com',
      password: companySignup.password,
    });
  });

  it('uses the existing-user login rules, not the stronger signup minimum', () => {
    expect(loginSchema.parse({ email: '  ALICE@EXAMPLE.COM ', password: ' x ' })).toEqual({
      email: 'alice@example.com',
      password: ' x ',
    });
    expect(loginSchema.safeParse({ email: 'alice@example.com', password: '' }).success).toBe(false);
  });

  it.each(['organizationName', 'firstName', 'lastName'] as const)(
    'rejects a whitespace-only %s after normalization',
    (field) => {
      const result = signupSchema.safeParse({ ...companySignup, [field]: '   ' });
      expect(result.success).toBe(false);
      if (!result.success)
        expect(result.error.issues.some((issue) => issue.path[0] === field)).toBe(true);
    },
  );

  it.each(['short', '        ', 'x'.repeat(129)])(
    'rejects an invalid signup password',
    (password) => {
      expect(signupSchema.safeParse({ ...companySignup, password }).success).toBe(false);
    },
  );

  it('accepts exact password and field upper bounds', () => {
    expect(
      signupSchema.safeParse({
        ...companySignup,
        organizationName: 'C'.repeat(255),
        firstName: 'A'.repeat(100),
        lastName: 'S'.repeat(100),
        password: ' '.repeat(127) + 'x',
      }).success,
    ).toBe(true);
    expect(
      signupSchema.safeParse({ ...companySignup, organizationName: 'C'.repeat(256) }).success,
    ).toBe(false);
    expect(signupSchema.safeParse({ ...companySignup, firstName: 'A'.repeat(101) }).success).toBe(
      false,
    );
    expect(signupSchema.safeParse({ ...companySignup, lastName: 'S'.repeat(101) }).success).toBe(
      false,
    );
  });

  it.each(['not-an-email', 'a@', ''])('rejects an invalid email in both forms', (email) => {
    expect(loginSchema.safeParse({ email, password: 'valid' }).success).toBe(false);
    expect(signupSchema.safeParse({ ...companySignup, email }).success).toBe(false);
  });

  it('does not allow public signup to select an organization or role', () => {
    expect(signupSchema.safeParse({ ...companySignup, role: 'super_admin' }).success).toBe(false);
    expect(
      signupSchema.safeParse({
        ...companySignup,
        organizationId: '11111111-1111-4111-8111-111111111111',
      }).success,
    ).toBe(false);
  });
});
