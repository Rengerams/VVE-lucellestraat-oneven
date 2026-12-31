/**
 * Resolves backend `/api/*` endpoints.
 * On the AI Studio / Cloud Run / localhost Express server, relative `/api/...` works on same-origin.
 * On static hosts such as https://www.autosolid.nl/VVE/, set `VITE_API_BASE_URL` at build time
 * to point `/api/*` calls to a live Express/Cloud Run backend if desired.
 */
export function apiUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const rawBase = import.meta.env?.VITE_API_BASE_URL;
  if (typeof rawBase === 'string' && rawBase.trim()) {
    const trimmed = rawBase.trim().replace(/\/+$/, '');
    if (/^https:\/\/[^/\s]+$/i.test(trimmed) || /^http:\/\/localhost(:\d+)?$/i.test(trimmed)) {
      return `${trimmed}${normalizedPath}`;
    }
  }
  return normalizedPath;
}
