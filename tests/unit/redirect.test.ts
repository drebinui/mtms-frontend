import { describe, expect, it } from 'vitest';
import { safeReturnPath } from '../../src/shared/navigation/safe-return-path';

describe('post-login return navigation', () => {
  it.each([
    undefined,
    null,
    '',
    'https://example.com',
    '//example.com',
    'javascript:alert(1)',
    '/\\example.com',
    '/\nexample.com',
    '/\u0000example.com',
  ])('rejects an unsafe or missing destination', (destination) => {
    expect(safeReturnPath(destination)).toBe('/');
  });

  it.each([
    '/login',
    '/login?returnTo=/signup',
    '/signup',
    '/signup#form',
    '/%6cogin',
    '/%73ignup',
  ])('avoids an authentication navigation loop for %s', (destination) => {
    expect(safeReturnPath(destination)).toBe('/');
  });

  it.each(['/', '/shipments', '/shipments?page=2&status=PLANNED', '/shipments/abc#history'])(
    'preserves safe application paths including filters and fragments',
    (destination) => {
      expect(safeReturnPath(destination)).toBe(destination);
    },
  );
});
