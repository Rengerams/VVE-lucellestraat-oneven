/**
 * Resolves a root-relative public asset path (e.g. "/assets/aistudio/foo.pdf")
 * against Vite's configured BASE_URL so the app works on both domain roots ("/")
 * and subpath deployments (e.g. GitHub Pages "/repo-name/" or "./").
 */
export function assetUrl(path: string): string {
  if (/^(?:[a-z]+:)?\/\//i.test(path) || path.startsWith('data:') || path.startsWith('blob:')) {
    return path;
  }
  const base = import.meta.env.BASE_URL || './';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const cleanPath = path.replace(/^\/+/, '');
  return `${normalizedBase}${cleanPath}`;
}
