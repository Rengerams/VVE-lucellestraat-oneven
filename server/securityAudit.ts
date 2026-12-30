import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { NextFunction, Request, Response } from 'express';
import { getApp, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAppCheck } from 'firebase-admin/app-check';
import { getAuth } from 'firebase-admin/auth';

type SecurityEventType =
  | 'page_visit'
  | 'api_request'
  | 'csp_violation'
  | 'exploit_blocked'
  | 'rate_limit'
  | 'auth_denied'
  | 'admin_access'
  | 'logs_cleared';

type SecuritySeverity = 'info' | 'medium' | 'high' | 'critical';

interface CoarseLocation {
  country: string | null;
  region: string | null;
  city: string | null;
  source: 'proxy_headers' | 'unavailable';
}

export interface SecurityAuditEntry {
  id: string;
  timestamp: string;
  eventType: SecurityEventType;
  severity: SecuritySeverity;
  ip: string;
  location: CoarseLocation;
  method: string;
  path: string;
  statusCode: number | null;
  userAgent: string;
  referer: string;
  detail: string;
  userEmail?: string;
}

export interface SecurityLogSummary {
  total: number;
  highOrCritical: number;
  blockedExploits: number;
  cspViolations: number;
  rateLimited: number;
  authDenied: number;
  uniqueIps: number;
  storageMode: 'file+memory' | 'memory_only';
  retentionCap: number;
}

const MAX_MEMORY_ENTRIES = 1000;
const MAX_LOG_FILE_BYTES = 5 * 1024 * 1024;
const LOG_DIR = path.resolve(process.cwd(), 'logs');
const LOG_FILE = path.resolve(LOG_DIR, 'security-audit.jsonl');
const LOG_BACKUP_FILE = path.resolve(LOG_DIR, 'security-audit.prev.jsonl');

// Boundary guard so file writes stay strictly inside LOG_DIR
function assertInsideLogDir(targetPath: string): string {
  const resolved = path.resolve(targetPath);
  if (!resolved.startsWith(LOG_DIR + path.sep)) {
    throw new Error('Audit log path escaped intended directory');
  }
  return resolved;
}

const memoryLogs: SecurityAuditEntry[] = [];
let storageMode: 'file+memory' | 'memory_only' = 'memory_only';
let fileWriteQueue: Promise<void> = Promise.resolve();

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  // Strip control characters and trim whitespace
  return value.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

function sanitizePath(rawUrl: string): string {
  const pathOnly = rawUrl.split('?')[0] || '/';
  return sanitizeText(pathOnly, 180) || '/';
}

function sanitizeReferer(rawReferer: unknown): string {
  if (typeof rawReferer !== 'string' || !rawReferer) return '';
  try {
    const parsed = new URL(rawReferer);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    return sanitizeText(`${parsed.origin}${parsed.pathname}`, 160);
  } catch {
    return sanitizeText(rawReferer.split('?')[0], 160);
  }
}

function isValidIpLiteral(candidate: string): boolean {
  if (!candidate || candidate.length > 45) return false;
  return /^[0-9a-fA-F.:]+$/.test(candidate);
}

export function extractClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  const rawForwarded = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  if (typeof rawForwarded === 'string') {
    const first = rawForwarded.split(',')[0]?.trim() || '';
    if (isValidIpLiteral(first)) {
      return first.replace(/^::ffff:/i, '');
    }
  }
  const realIp = req.headers['x-real-ip'];
  const rawRealIp = Array.isArray(realIp) ? realIp[0] : realIp;
  if (typeof rawRealIp === 'string' && isValidIpLiteral(rawRealIp.trim())) {
    return rawRealIp.trim().replace(/^::ffff:/i, '');
  }
  const fallback = req.ip || req.socket.remoteAddress || 'unknown';
  return sanitizeText(fallback.replace(/^::ffff:/i, ''), 64) || 'unknown';
}

function readHeader(req: Request, name: string): string | null {
  const val = req.headers[name];
  const raw = Array.isArray(val) ? val[0] : val;
  if (typeof raw !== 'string') return null;
  const cleaned = sanitizeText(raw, 64);
  if (!cleaned || cleaned === 'ZZ' || cleaned.toLowerCase() === 'unknown') return null;
  return cleaned;
}

function extractProxyLocation(req: Request): CoarseLocation {
  const country =
    readHeader(req, 'x-appengine-country') ||
    readHeader(req, 'cf-ipcountry') ||
    readHeader(req, 'x-vercel-ip-country') ||
    readHeader(req, 'x-geo-country');
  const region =
    readHeader(req, 'x-appengine-region') ||
    readHeader(req, 'x-vercel-ip-country-region') ||
    readHeader(req, 'x-geo-region');
  const city =
    readHeader(req, 'x-appengine-city') ||
    readHeader(req, 'cf-ipcity') ||
    readHeader(req, 'x-vercel-ip-city') ||
    readHeader(req, 'x-geo-city');

  if (!country && !region && !city) {
    return { country: null, region: null, city: null, source: 'unavailable' };
  }
  return { country, region, city, source: 'proxy_headers' };
}

export function initAuditStorage(): void {
  try {
    fs.mkdirSync(LOG_DIR, { recursive: true, mode: 0o700 });
    const safeFile = assertInsideLogDir(LOG_FILE);
    if (fs.existsSync(safeFile)) {
      const content = fs.readFileSync(safeFile, 'utf8');
      const lines = content.split('\n').filter(Boolean);
      const tail = lines.slice(-MAX_MEMORY_ENTRIES);
      for (const line of tail) {
        try {
          const parsed = JSON.parse(line) as SecurityAuditEntry;
          if (parsed && typeof parsed.id === 'string' && typeof parsed.timestamp === 'string') {
            memoryLogs.push(parsed);
          }
        } catch {
          // Skip malformed historical line
        }
      }
    }
    storageMode = 'file+memory';
  } catch {
    storageMode = 'memory_only';
  }
}

function appendToLogFile(entry: SecurityAuditEntry): void {
  if (storageMode !== 'file+memory') return;
  const serialized = `${JSON.stringify(entry)}\n`;
  fileWriteQueue = fileWriteQueue
    .then(async () => {
      const safeFile = assertInsideLogDir(LOG_FILE);
      const safeBackup = assertInsideLogDir(LOG_BACKUP_FILE);
      try {
        const stat = await fs.promises.stat(safeFile);
        if (stat.size >= MAX_LOG_FILE_BYTES) {
          await fs.promises.rename(safeFile, safeBackup);
        }
      } catch {
        // File does not exist yet
      }
      await fs.promises.appendFile(safeFile, serialized, { encoding: 'utf8', mode: 0o600 });
    })
    .catch(() => {
      // Keep running in memory if container filesystem turns read-only
      storageMode = 'memory_only';
    });
}

export interface RecordEventOptions {
  eventType: SecurityEventType;
  severity: SecuritySeverity;
  statusCode?: number | null;
  detail: string;
  userEmail?: string;
}

export function recordSecurityEvent(req: Request, opts: RecordEventOptions): SecurityAuditEntry {
  const entry: SecurityAuditEntry = {
    id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    eventType: opts.eventType,
    severity: opts.severity,
    ip: extractClientIp(req),
    location: extractProxyLocation(req),
    method: sanitizeText(req.method, 16) || 'GET',
    path: sanitizePath(req.originalUrl || req.url || '/'),
    statusCode: typeof opts.statusCode === 'number' ? opts.statusCode : null,
    userAgent: sanitizeText(req.headers['user-agent'], 200),
    referer: sanitizeReferer(req.headers.referer),
    detail: sanitizeText(opts.detail, 280),
    ...(opts.userEmail ? { userEmail: sanitizeText(opts.userEmail, 120) } : {}),
  };

  memoryLogs.push(entry);
  if (memoryLogs.length > MAX_MEMORY_ENTRIES) {
    memoryLogs.splice(0, memoryLogs.length - MAX_MEMORY_ENTRIES);
  }
  appendToLogFile(entry);
  return entry;
}

export interface QueryLogsFilter {
  severity?: string;
  eventType?: string;
  q?: string;
  limit?: number;
}

export function querySecurityLogs(filter: QueryLogsFilter): {
  entries: SecurityAuditEntry[];
  summary: SecurityLogSummary;
} {
  const sev = (filter.severity || '').toLowerCase();
  const type = (filter.eventType || '').toLowerCase();
  const q = (filter.q || '').trim().toLowerCase();
  const limit = Math.max(1, Math.min(500, Number(filter.limit) || 200));

  const uniqueIps = new Set<string>();
  let highOrCritical = 0;
  let blockedExploits = 0;
  let cspViolations = 0;
  let rateLimited = 0;
  let authDenied = 0;

  for (const item of memoryLogs) {
    uniqueIps.add(item.ip);
    if (item.severity === 'high' || item.severity === 'critical') highOrCritical += 1;
    if (item.eventType === 'exploit_blocked') blockedExploits += 1;
    if (item.eventType === 'csp_violation') cspViolations += 1;
    if (item.eventType === 'rate_limit') rateLimited += 1;
    if (item.eventType === 'auth_denied') authDenied += 1;
  }

  const filtered: SecurityAuditEntry[] = [];
  for (let i = memoryLogs.length - 1; i >= 0; i -= 1) {
    const item = memoryLogs[i];
    if (sev && sev !== 'all' && item.severity !== sev) continue;
    if (type && type !== 'all' && item.eventType !== type) continue;
    if (q) {
      const hay = [
        item.ip,
        item.path,
        item.eventType,
        item.detail,
        item.userAgent,
        item.location.country || '',
        item.location.city || '',
        item.location.region || '',
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) continue;
    }
    filtered.push(item);
    if (filtered.length >= limit) break;
  }

  return {
    entries: filtered,
    summary: {
      total: memoryLogs.length,
      highOrCritical,
      blockedExploits,
      cspViolations,
      rateLimited,
      authDenied,
      uniqueIps: uniqueIps.size,
      storageMode,
      retentionCap: MAX_MEMORY_ENTRIES,
    },
  };
}

export async function clearSecurityLogs(req: Request, adminEmail: string): Promise<void> {
  memoryLogs.length = 0;
  if (storageMode === 'file+memory') {
    try {
      const safeFile = assertInsideLogDir(LOG_FILE);
      await fs.promises.writeFile(safeFile, '', { encoding: 'utf8', mode: 0o600 });
    } catch {
      storageMode = 'memory_only';
    }
  }
  recordSecurityEvent(req, {
    eventType: 'logs_cleared',
    severity: 'info',
    statusCode: 200,
    detail: 'Security audit log cleared by verified administrator.',
    userEmail: adminEmail,
  });
}

// High-confidence exploit JS / injection / traversal detection
const SUSPICIOUS_PATTERNS: Array<{ regex: RegExp; label: string }> = [
  { regex: /<\s*script\b/i, label: 'Script tag injection' },
  { regex: /<\/\s*script\s*>/i, label: 'Script closing tag injection' },
  { regex: /\b(?:javascript|vbscript)\s*:/i, label: 'Executable URI scheme' },
  { regex: /\bdata\s*:\s*text\/html/i, label: 'HTML data URI injection' },
  { regex: /\bon(?:error|load|click|mouseover|focus|animationstart|toggle)\s*=/i, label: 'Inline event handler injection' },
  { regex: /\beval\s*\(/i, label: 'Dynamic eval() payload' },
  { regex: /\bnew\s+Function\s*\(/i, label: 'Dynamic Function() payload' },
  { regex: /\bdocument\.(?:cookie|write)\b/i, label: 'DOM cookie/write probe' },
  { regex: /(?:\.\.\/|\.\.\\|%2e%2e)/i, label: 'Path traversal attempt' },
];

const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function detectExploitPattern(value: unknown, depth = 0): string | null {
  if (depth > 5 || value == null) return null;
  if (typeof value === 'string') {
    const sample = value.slice(0, 2000);
    for (const rule of SUSPICIOUS_PATTERNS) {
      if (rule.regex.test(sample)) return rule.label;
    }
    return null;
  }
  if (Array.isArray(value)) {
    for (let i = 0; i < Math.min(value.length, 40); i += 1) {
      const hit = detectExploitPattern(value[i], depth + 1);
      if (hit) return hit;
    }
    return null;
  }
  if (typeof value === 'object') {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (DANGEROUS_KEYS.has(k)) {
        return `Prototype pollution key (${sanitizeText(k, 32)})`;
      }
      if (k.startsWith('$') && k.length <= 32) {
        return `NoSQL operator key (${sanitizeText(k, 32)})`;
      }
      const hit = detectExploitPattern(v, depth + 1);
      if (hit) return hit;
    }
  }
  return null;
}

// Security headers middleware tailored for Vite dev vs production & AI Studio iframe
export function securityHeadersMiddleware(isProd: boolean) {
  const prodCsp = [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "form-action 'self'",
    "script-src 'self' https://apis.google.com https://accounts.google.com https://www.google.com/recaptcha/ https://www.gstatic.com https://maps.googleapis.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: blob: https:",
    "connect-src 'self' https://*.googleapis.com https://*.firebaseio.com https://*.firebaseapp.com https://*.gstatic.com https://www.google.com/recaptcha/ wss://*.firebaseio.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com",
    "frame-src 'self' https://*.firebaseapp.com https://accounts.google.com https://*.google.com https://www.google.com/recaptcha/ https://recaptcha.google.com/recaptcha/",
    "worker-src 'self' blob:",
    'report-uri /api/security/csp-report',
  ].join('; ');

  const devCspReportOnly = [
    "default-src 'self' ws: wss: data: blob: https:",
    "base-uri 'self'",
    "object-src 'none'",
    "script-src 'self' https://apis.google.com https://accounts.google.com https://www.google.com/recaptcha/ https://www.gstatic.com https://maps.googleapis.com",
    'report-uri /api/security/csp-report',
  ].join('; ');

  return (_req: Request, res: Response, next: NextFunction): void => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    res.setHeader('X-DNS-Prefetch-Control', 'off');
    if (isProd) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
      res.setHeader('Content-Security-Policy', prodCsp);
    } else {
      res.setHeader('Content-Security-Policy-Report-Only', devCspReportOnly);
    }
    next();
  };
}

// Per-IP sliding window limiter for logging & security endpoints
const ipWindows = new Map<string, number[]>();
export function checkRateLimit(bucket: string, ip: string, maxRequests: number, windowMs: number): boolean {
  const key = `${bucket}:${ip}`;
  const now = Date.now();
  const recent = (ipWindows.get(key) ?? []).filter((ts) => now - ts < windowMs);
  if (recent.length >= maxRequests) {
    ipWindows.set(key, recent);
    return false;
  }
  recent.push(now);
  ipWindows.set(key, recent);
  // Periodic pruning so map stays bounded
  if (ipWindows.size > 5000) {
    for (const [k, list] of ipWindows.entries()) {
      const kept = list.filter((ts) => now - ts < windowMs);
      if (kept.length === 0) ipWindows.delete(k);
      else ipWindows.set(k, kept);
    }
  }
  return true;
}

// Skip noisy static asset requests while capturing visits, API calls, and probes
const STATIC_ASSET_EXT = /\.(?:js|mjs|css|map|png|jpg|jpeg|webp|svg|ico|woff2?|ttf|json|pdf|mp3|ogg|wav)$/i;

export function requestAuditMiddleware(req: Request, res: Response, next: NextFunction): void {
  const pathOnly = sanitizePath(req.originalUrl || req.url || '/');

  // Do not recursively spam logs when the admin polls the audit endpoint itself
  if (pathOnly === '/api/security/audit-logs' || pathOnly === '/api/security/csp-report') {
    next();
    return;
  }

  const isApi = pathOnly.startsWith('/api/');
  const isHtmlVisit = req.method === 'GET' && !isApi && !pathOnly.startsWith('/@') && !pathOnly.startsWith('/src/') && !pathOnly.startsWith('/node_modules/') && !STATIC_ASSET_EXT.test(pathOnly);

  // Detect suspicious traversal or script markers in URL path / query
  const rawUrlMatch = detectExploitPattern(req.originalUrl || req.url || '');
  if (rawUrlMatch) {
    recordSecurityEvent(req, {
      eventType: 'exploit_blocked',
      severity: 'critical',
      statusCode: 400,
      detail: `Blocked suspicious URL payload: ${rawUrlMatch}`,
    });
    res.status(400).json({ error: 'Verdachte aanvraag geblokkeerd.' });
    return;
  }

  if (isApi || isHtmlVisit) {
    res.on('finish', () => {
      if (res.statusCode >= 400) return; // Specific handlers record 4xx/5xx warnings
      recordSecurityEvent(req, {
        eventType: isApi ? 'api_request' : 'page_visit',
        severity: 'info',
        statusCode: res.statusCode,
        detail: isApi ? `API request completed (${req.method})` : 'Page visit',
      });
    });
  }

  next();
}

// Firebase ID Token verification (projectId only — needs no IAM per firebase-admin guidance)
let cachedAdminApp: App | null = null;
function getAdminProjectId(): string | null {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (!fs.existsSync(configPath)) return null;
    const raw = JSON.parse(fs.readFileSync(configPath, 'utf8')) as { projectId?: unknown };
    if (typeof raw.projectId !== 'string' || !raw.projectId || raw.projectId === 'remixed-project-id') {
      return null;
    }
    return raw.projectId;
  } catch {
    return null;
  }
}

function getFirebaseAdminApp(): App | null {
  if (cachedAdminApp) return cachedAdminApp;
  const projectId = getAdminProjectId();
  if (!projectId) return null;
  cachedAdminApp = getApps().length ? getApp() : initializeApp({ projectId });
  return cachedAdminApp;
}

const ADMIN_EMAIL = (process.env.SECURITY_ADMIN_EMAIL || 'Renger.vegting@gmail.com').trim().toLowerCase();

export async function verifyAdminRequest(
  req: Request
): Promise<{ ok: true; email: string; uid: string } | { ok: false; status: number; error: string }> {
  const authHeader = req.headers.authorization;
  if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    recordSecurityEvent(req, {
      eventType: 'auth_denied',
      severity: 'medium',
      statusCode: 401,
      detail: 'Missing bearer token on protected admin route.',
    });
    return { ok: false, status: 401, error: 'Inloggen vereist om het beveiligingslogboek te bekijken.' };
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token || token.length > 4096) {
    recordSecurityEvent(req, {
      eventType: 'auth_denied',
      severity: 'high',
      statusCode: 401,
      detail: 'Malformed bearer token presented to admin route.',
    });
    return { ok: false, status: 401, error: 'Ongeldige aanmeldings-token.' };
  }

  const adminApp = getFirebaseAdminApp();
  if (!adminApp) {
    return {
      ok: false,
      status: 503,
      error: 'Firebase-projectconfiguratie ontbreekt voor tokenverificatie.',
    };
  }

  try {
    const decoded = await getAuth(adminApp).verifyIdToken(token);
    const email = (decoded.email || '').toLowerCase();
    if (!decoded.email_verified || email !== ADMIN_EMAIL) {
      recordSecurityEvent(req, {
        eventType: 'auth_denied',
        severity: 'high',
        statusCode: 403,
        detail: 'Non-admin user attempted to access security audit logs.',
        userEmail: email || undefined,
      });
      return {
        ok: false,
        status: 403,
        error: 'Alleen de beheerder heeft toegang tot het beveiligingslogboek.',
      };
    }
    return { ok: true, email, uid: decoded.uid };
  } catch {
    recordSecurityEvent(req, {
      eventType: 'auth_denied',
      severity: 'high',
      statusCode: 401,
      detail: 'Invalid or expired Firebase ID token on admin route.',
    });
    return {
      ok: false,
      status: 401,
      error: 'Sessie verlopen of ongeldig. Log opnieuw in.',
    };
  }
}

// Optional/enforceable Firebase App Check verification (uses public JWKS, needs no IAM)
export async function verifyAppCheckRequest(
  req: Request
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const enforce = process.env.FIREBASE_APP_CHECK_ENFORCE === 'true';
  const rawToken = req.headers['x-firebase-appcheck'];
  const token = typeof rawToken === 'string' ? rawToken.trim() : '';

  if (!token) {
    if (!enforce) return { ok: true };
    recordSecurityEvent(req, {
      eventType: 'auth_denied',
      severity: 'high',
      statusCode: 401,
      detail: 'Missing Firebase App Check token on enforced API route.',
    });
    return {
      ok: false,
      status: 401,
      error: 'App Check-verificatie ontbreekt. Vernieuw de pagina en probeer opnieuw.',
    };
  }

  if (token.length > 4096) {
    recordSecurityEvent(req, {
      eventType: 'auth_denied',
      severity: 'high',
      statusCode: 401,
      detail: 'Malformed Firebase App Check token presented.',
    });
    return { ok: false, status: 401, error: 'Ongeldige App Check-token.' };
  }

  const adminApp = getFirebaseAdminApp();
  if (!adminApp) {
    return enforce
      ? { ok: false, status: 503, error: 'App Check-verificatie niet geconfigureerd.' }
      : { ok: true };
  }

  try {
    await getAppCheck(adminApp).verifyToken(token);
    return { ok: true };
  } catch {
    recordSecurityEvent(req, {
      eventType: 'auth_denied',
      severity: 'high',
      statusCode: 401,
      detail: 'Invalid or expired Firebase App Check token rejected.',
    });
    return { ok: false, status: 401, error: 'Ongeldige of verlopen App Check-token.' };
  }
}

