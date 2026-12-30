/**
 * Validates user- or database-supplied URLs before binding them to <a href>.
 * Only allows relative "/assets/..." paths, "https://", and "http://" URLs.
 */
export function toSafeHref(raw: string | undefined | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || /[\s<>"]/g.test(trimmed)) return null;
  if (trimmed.startsWith('/assets/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
  } catch {
    return null;
  }
  return null;
}
