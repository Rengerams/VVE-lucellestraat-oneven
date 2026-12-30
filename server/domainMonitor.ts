import crypto from 'crypto';
import dns from 'dns/promises';
import fs from 'fs';
import net from 'net';
import path from 'path';
import { scanTextForTampering, type SuspiciousFinding } from './integrityMonitor.ts';

const ALLOWED_ROOT_DOMAIN = 'autosolid.nl';
const MAX_SUBPAGES = 5;
const MAX_SCRIPTS = 10;
const MAX_BODY_BYTES = 1_000_000;
const FETCH_TIMEOUT_MS = 8_000;

const LOG_DIR = path.resolve(process.cwd(), 'logs');
const DOMAIN_BASELINE_FILE = path.resolve(LOG_DIR, 'domain-baseline.json');

interface DomainAssetSnapshot {
  url: string;
  kind: 'page' | 'script';
  statusCode: number;
  sha256: string;
  size: number;
  inlineScriptHashes: string[];
  externalScriptUrls: string[];
  missingHeaders: string[];
  redirectedTo: string | null;
}

interface DomainBaseline {
  version: 1;
  domain: string;
  savedAt: string;
  assets: Record<string, { sha256: string; kind: 'page' | 'script'; inlineScriptHashes: string[]; externalScriptUrls: string[] }>;
}

interface DomainCheckItem {
  url: string;
  kind: 'page' | 'script';
  statusCode: number;
  size: number;
  sha256: string;
  baselineState: 'match' | 'changed' | 'new' | 'no_baseline';
  redirectedTo: string | null;
  missingHeaders: string[];
  newExternalScripts: string[];
  removedExternalScripts: string[];
  inlineScriptChanged: boolean;
  findings: SuspiciousFinding[];
}

interface DomainIntegrityReport {
  domain: string;
  targetUrl: string;
  checkedAt: string;
  hasBaseline: boolean;
  baselineSavedAt: string | null;
  baselineUpdated: boolean;
  status: 'clean' | 'changed' | 'suspicious' | 'error' | 'no_baseline';
  errorMessage?: string;
  items: DomainCheckItem[];
  removedAssets: string[];
  findingsCount: number;
}

function sha256(buf: Buffer): string {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function isAllowedHost(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/\.$/, '');
  return lower === ALLOWED_ROOT_DOMAIN || lower.endsWith(`.${ALLOWED_ROOT_DOMAIN}`);
}

function isBlockedIp(ip: string): boolean {
  const clean = ip.replace(/^::ffff:/i, '');
  const version = net.isIP(clean);
  if (version === 4) {
    const parts = clean.split('.').map(Number);
    const [a, b] = parts;
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a >= 224) return true;
    return false;
  }
  if (version === 6) {
    const lower = clean.toLowerCase();
    return (
      lower === '::1' ||
      lower === '::' ||
      lower.startsWith('fc') ||
      lower.startsWith('fd') ||
      lower.startsWith('fe80')
    );
  }
  return true;
}

async function assertSafeAutosolidUrl(rawUrl: string): Promise<URL> {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Alleen HTTP/HTTPS-URL’s op autosolid.nl zijn toegestaan.');
  }
  if (!isAllowedHost(parsed.hostname)) {
    throw new Error(`Alleen ${ALLOWED_ROOT_DOMAIN} (en subdomeinen) mogen worden gecontroleerd.`);
  }
  const records = await dns.lookup(parsed.hostname, { all: true, verbatim: true });
  if (!records.length) {
    throw new Error(`DNS-opzoeking mislukt voor ${parsed.hostname}.`);
  }
  for (const rec of records) {
    if (isBlockedIp(rec.address)) {
      throw new Error(`Geblokkeerd intern of ongeldig IP-adres voor ${parsed.hostname}.`);
    }
  }
  return parsed;
}

async function fetchBounded(urlStr: string): Promise<{
  statusCode: number;
  headers: Headers;
  body: Buffer;
  redirectedTo: string | null;
}> {
  const safeUrl = await assertSafeAutosolidUrl(urlStr);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(safeUrl.toString(), {
      method: 'GET',
      redirect: 'manual',
      signal: controller.signal,
      headers: {
        'User-Agent': 'Autosolid-Integrity-Monitor/1.0',
        Accept: 'text/html,application/javascript,text/javascript,*/*;q=0.5',
      },
    });

    const loc = res.headers.get('location');
    if (res.status >= 300 && res.status < 400 && loc) {
      let resolvedRedirect = loc;
      try {
        resolvedRedirect = new URL(loc, safeUrl).toString();
      } catch {
        // Keep raw location string for visibility
      }
      return {
        statusCode: res.status,
        headers: res.headers,
        body: Buffer.alloc(0),
        redirectedTo: resolvedRedirect,
      };
    }

    const reader = res.body?.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    if (reader) {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          total += value.byteLength;
          if (total > MAX_BODY_BYTES) {
            chunks.push(value.slice(0, Math.max(0, MAX_BODY_BYTES - (total - value.byteLength))));
            await reader.cancel();
            break;
          }
          chunks.push(value);
        }
      }
    }
    return {
      statusCode: res.status,
      headers: res.headers,
      body: Buffer.concat(chunks),
      redirectedTo: null,
    };
  } finally {
    clearTimeout(timer);
  }
}

function checkSecurityHeaders(headers: Headers): string[] {
  const missing: string[] = [];
  if (!headers.get('content-security-policy')) missing.push('Content-Security-Policy');
  if (!headers.get('strict-transport-security')) missing.push('Strict-Transport-Security');
  if (!headers.get('x-content-type-options')) missing.push('X-Content-Type-Options');
  if (!headers.get('referrer-policy')) missing.push('Referrer-Policy');
  if (!headers.get('x-frame-options') && !(headers.get('content-security-policy') || '').includes('frame-ancestors')) {
    missing.push('X-Frame-Options / frame-ancestors');
  }
  return missing;
}

function extractHtmlSignals(html: string, pageUrl: URL): {
  inlineScriptHashes: string[];
  externalScriptUrls: string[];
  sameOriginLinks: string[];
} {
  const inlineScriptHashes: string[] = [];
  const externalScriptUrls = new Set<string>();
  const sameOriginLinks = new Set<string>();

  const scriptRegex = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;
  while ((match = scriptRegex.exec(html)) !== null) {
    const attrs = match[1] || '';
    const inlineBody = (match[2] || '').trim();
    const srcMatch = attrs.match(/\bsrc\s*=\s*["']([^"']+)["']/i);
    if (srcMatch?.[1]) {
      try {
        externalScriptUrls.add(new URL(srcMatch[1], pageUrl).toString());
      } catch {
        externalScriptUrls.add(srcMatch[1].slice(0, 180));
      }
    } else if (inlineBody) {
      inlineScriptHashes.push(sha256(Buffer.from(inlineBody, 'utf8')).slice(0, 16));
    }
  }

  const hrefRegex = /<a\b[^>]*\bhref\s*=\s*["']([^"'#]+)["']/gi;
  while ((match = hrefRegex.exec(html)) !== null) {
    const rawHref = match[1].trim();
    if (!rawHref || /^(?:mailto:|tel:|javascript:)/i.test(rawHref)) continue;
    try {
      const target = new URL(rawHref, pageUrl);
      if (isAllowedHost(target.hostname) && (target.protocol === 'https:' || target.protocol === 'http:')) {
        target.hash = '';
        sameOriginLinks.add(target.toString());
      }
    } catch {
      // Ignore malformed href
    }
  }

  return {
    inlineScriptHashes: inlineScriptHashes.sort(),
    externalScriptUrls: Array.from(externalScriptUrls).sort(),
    sameOriginLinks: Array.from(sameOriginLinks).slice(0, 20),
  };
}

function loadBaseline(): DomainBaseline | null {
  try {
    if (!fs.existsSync(DOMAIN_BASELINE_FILE)) return null;
    const parsed = JSON.parse(fs.readFileSync(DOMAIN_BASELINE_FILE, 'utf8')) as DomainBaseline;
    if (parsed && parsed.domain === ALLOWED_ROOT_DOMAIN && parsed.assets) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function saveBaseline(snapshots: DomainAssetSnapshot[]): DomainBaseline {
  fs.mkdirSync(LOG_DIR, { recursive: true, mode: 0o700 });
  const assets: DomainBaseline['assets'] = {};
  for (const s of snapshots) {
    assets[s.url] = {
      sha256: s.sha256,
      kind: s.kind,
      inlineScriptHashes: s.inlineScriptHashes,
      externalScriptUrls: s.externalScriptUrls,
    };
  }
  const baseline: DomainBaseline = {
    version: 1,
    domain: ALLOWED_ROOT_DOMAIN,
    savedAt: new Date().toISOString(),
    assets,
  };
  fs.writeFileSync(DOMAIN_BASELINE_FILE, `${JSON.stringify(baseline, null, 2)}\n`, {
    encoding: 'utf8',
    mode: 0o600,
  });
  return baseline;
}

export async function runAutosolidDomainCheck(options?: {
  saveBaseline?: boolean;
  startUrl?: string;
}): Promise<DomainIntegrityReport> {
  const checkedAt = new Date().toISOString();
  const targetUrl = options?.startUrl || `https://${ALLOWED_ROOT_DOMAIN}/`;

  try {
    const startParsed = await assertSafeAutosolidUrl(targetUrl);
    const rootRes = await fetchBounded(startParsed.toString());

    const snapshots: DomainAssetSnapshot[] = [];
    const findingsByUrl = new Map<string, SuspiciousFinding[]>();
    const pagesQueue: string[] = [];
    const scriptsQueue = new Set<string>();
    const seenUrls = new Set<string>([startParsed.toString()]);

    const rootText = rootRes.body.toString('utf8');
    const rootSignals = extractHtmlSignals(rootText, startParsed);
    snapshots.push({
      url: startParsed.toString(),
      kind: 'page',
      statusCode: rootRes.statusCode,
      sha256: sha256(rootRes.body),
      size: rootRes.body.length,
      inlineScriptHashes: rootSignals.inlineScriptHashes,
      externalScriptUrls: rootSignals.externalScriptUrls,
      missingHeaders: checkSecurityHeaders(rootRes.headers),
      redirectedTo: rootRes.redirectedTo,
    });
    findingsByUrl.set(startParsed.toString(), scanTextForTampering(startParsed.toString(), rootText));

    // Check suspicious external script domains right away
    for (const sUrl of rootSignals.externalScriptUrls) {
      try {
        const parsedScript = new URL(sUrl);
        if (isAllowedHost(parsedScript.hostname)) {
          scriptsQueue.add(parsedScript.toString());
        }
      } catch {
        // Ignore invalid URL
      }
    }

    for (const link of rootSignals.sameOriginLinks) {
      if (pagesQueue.length >= MAX_SUBPAGES) break;
      if (!seenUrls.has(link)) {
        seenUrls.add(link);
        pagesQueue.push(link);
      }
    }

    // Fetch discovered same-origin subpages
    for (const pageUrl of pagesQueue) {
      try {
        const pParsed = new URL(pageUrl);
        const res = await fetchBounded(pageUrl);
        const text = res.body.toString('utf8');
        const sig = extractHtmlSignals(text, pParsed);
        snapshots.push({
          url: pageUrl,
          kind: 'page',
          statusCode: res.statusCode,
          sha256: sha256(res.body),
          size: res.body.length,
          inlineScriptHashes: sig.inlineScriptHashes,
          externalScriptUrls: sig.externalScriptUrls,
          missingHeaders: checkSecurityHeaders(res.headers),
          redirectedTo: res.redirectedTo,
        });
        findingsByUrl.set(pageUrl, scanTextForTampering(pageUrl, text));
        for (const sUrl of sig.externalScriptUrls) {
          try {
            const parsedScript = new URL(sUrl);
            if (isAllowedHost(parsedScript.hostname) && scriptsQueue.size < MAX_SCRIPTS) {
              scriptsQueue.add(parsedScript.toString());
            }
          } catch {
            // Ignore invalid URL
          }
        }
      } catch {
        // Continue checking remaining assets even if one subpage fails
      }
    }

    // Fetch same-origin JS files discovered across pages
    for (const scriptUrl of Array.from(scriptsQueue).slice(0, MAX_SCRIPTS)) {
      if (seenUrls.has(scriptUrl)) continue;
      seenUrls.add(scriptUrl);
      try {
        const res = await fetchBounded(scriptUrl);
        const text = res.body.toString('utf8');
        snapshots.push({
          url: scriptUrl,
          kind: 'script',
          statusCode: res.statusCode,
          sha256: sha256(res.body),
          size: res.body.length,
          inlineScriptHashes: [],
          externalScriptUrls: [],
          missingHeaders: [],
          redirectedTo: res.redirectedTo,
        });
        findingsByUrl.set(scriptUrl, scanTextForTampering(scriptUrl, text));
      } catch {
        // Skip unreachable script asset
      }
    }

    let baseline = loadBaseline();
    let baselineUpdated = false;
    if (options?.saveBaseline) {
      baseline = saveBaseline(snapshots);
      baselineUpdated = true;
    }

    const items: DomainCheckItem[] = [];
    let totalFindings = 0;
    let hasChanges = false;
    let hasSuspicious = false;

    for (const snap of snapshots) {
      const f = findingsByUrl.get(snap.url) ?? [];
      totalFindings += f.length;
      if (f.length > 0) hasSuspicious = true;

      // Off-domain redirect warning
      let redirectSuspicious = false;
      if (snap.redirectedTo) {
        try {
          if (!isAllowedHost(new URL(snap.redirectedTo).hostname)) {
            redirectSuspicious = true;
            hasSuspicious = true;
          }
        } catch {
          redirectSuspicious = true;
          hasSuspicious = true;
        }
      }

      const prev = baseline?.assets[snap.url];
      let baselineState: DomainCheckItem['baselineState'] = 'no_baseline';
      let newExternalScripts: string[] = [];
      let removedExternalScripts: string[] = [];
      let inlineScriptChanged = false;

      if (baseline) {
        if (!prev) {
          baselineState = 'new';
          hasChanges = true;
        } else {
          const prevExt = new Set(prev.externalScriptUrls);
          const curExt = new Set(snap.externalScriptUrls);
          newExternalScripts = snap.externalScriptUrls.filter((u) => !prevExt.has(u));
          removedExternalScripts = prev.externalScriptUrls.filter((u) => !curExt.has(u));
          inlineScriptChanged =
            JSON.stringify(prev.inlineScriptHashes) !== JSON.stringify(snap.inlineScriptHashes);
          if (
            prev.sha256 !== snap.sha256 ||
            newExternalScripts.length > 0 ||
            removedExternalScripts.length > 0 ||
            inlineScriptChanged
          ) {
            baselineState = 'changed';
            hasChanges = true;
          } else {
            baselineState = 'match';
          }
        }
      }

      if (redirectSuspicious) {
        f.push({
          target: snap.url,
          line: 1,
          rule: `Unexpected off-domain redirect to ${snap.redirectedTo}`,
          snippet: snap.redirectedTo || '',
          severity: 'critical',
        });
        totalFindings += 1;
      }

      items.push({
        url: snap.url,
        kind: snap.kind,
        statusCode: snap.statusCode,
        size: snap.size,
        sha256: snap.sha256,
        baselineState,
        redirectedTo: snap.redirectedTo,
        missingHeaders: snap.missingHeaders,
        newExternalScripts,
        removedExternalScripts,
        inlineScriptChanged,
        findings: f,
      });
    }

    const currentUrls = new Set(snapshots.map((s) => s.url));
    const removedAssets = baseline
      ? Object.keys(baseline.assets).filter((u) => !currentUrls.has(u))
      : [];
    if (removedAssets.length > 0) hasChanges = true;

    let status: DomainIntegrityReport['status'] = 'clean';
    if (hasSuspicious) status = 'suspicious';
    else if (!baseline) status = 'no_baseline';
    else if (hasChanges) status = 'changed';

    return {
      domain: ALLOWED_ROOT_DOMAIN,
      targetUrl: startParsed.toString(),
      checkedAt,
      hasBaseline: Boolean(baseline),
      baselineSavedAt: baseline?.savedAt ?? null,
      baselineUpdated,
      status,
      items,
      removedAssets,
      findingsCount: totalFindings,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      domain: ALLOWED_ROOT_DOMAIN,
      targetUrl,
      checkedAt,
      hasBaseline: Boolean(loadBaseline()),
      baselineSavedAt: loadBaseline()?.savedAt ?? null,
      baselineUpdated: false,
      status: 'error',
      errorMessage: message,
      items: [],
      removedAssets: [],
      findingsCount: 0,
    };
  }
}
