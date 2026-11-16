function hasUnsafeCharacter(value: string): boolean {
  return [...value].some(
    (character) =>
      character === '\\' || character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127,
  );
}

/** Only internal locations are accepted; auth pages cannot redirect to themselves. */
export function safeReturnPath(value: string | null | undefined): string {
  if (!value || !value.startsWith('/') || value.startsWith('//') || hasUnsafeCharacter(value))
    return '/';
  try {
    const decoded = decodeURIComponent(value);
    if (decoded.startsWith('//') || hasUnsafeCharacter(decoded)) return '/';
    const parsed = new URL(value, 'https://mtms.invalid');
    if (
      parsed.origin !== 'https://mtms.invalid' ||
      /^\/(login|signup)(\/|$)/i.test(decodeURIComponent(parsed.pathname))
    )
      return '/';
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return '/';
  }
}
