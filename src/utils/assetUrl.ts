/**
 * Resolves public asset paths (e.g. "/assets/aistudio/...") relative to Vite's
 * configured BASE_URL so assets load cleanly at both domain roots ("/") and
 * subpath hosts such as "https://www.autosolid.nl/VVE/index.html".
 */
export function assetUrl(path: string): string {
  if (!path) return path;
  if (/^(javascript:|vbscript:)/i.test(path.trim())) return '#';
  if (/^(https?:|blob:|mailto:|tel:|#)/i.test(path)) return path;
  if (/^data:/i.test(path)) return '#';
  const base = import.meta.env?.BASE_URL || './';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const cleanPath = path.replace(/^(\.\/|\/)+/, '');
  return `${normalizedBase}${cleanPath}`;
}
