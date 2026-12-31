import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileCheck2,
  Globe,
  RefreshCw,
  Search,
  Shield,
  Trash2,
  X,
} from 'lucide-react';
import { useFirebaseAuth } from '../contexts/FirebaseContext';
import { apiUrl } from '../utils/apiBase';

async function readApiJson<T>(res: Response, en: boolean): Promise<{ ok: boolean; data: T | null; error?: string }> {
  const ct = res.headers.get('content-type') || '';
  if (!ct.includes('application/json')) {
    return {
      ok: false,
      data: null,
      error: en
        ? 'Static hosting (e.g. autosolid.nl) does not run the Node security API.'
        : 'Statische hosting (bijv. autosolid.nl) draait geen Node-beveiligingsserver.',
    };
  }
  const parsed = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res.ok || !parsed) {
    return { ok: false, data: parsed, error: parsed?.error };
  }
  return { ok: true, data: parsed };
}

interface CoarseLocation {
  country: string | null;
  region: string | null;
  city: string | null;
  source: 'proxy_headers' | 'unavailable';
}

interface SecurityAuditEntry {
  id: string;
  timestamp: string;
  eventType:
    | 'page_visit'
    | 'api_request'
    | 'csp_violation'
    | 'exploit_blocked'
    | 'rate_limit'
    | 'auth_denied'
    | 'admin_access'
    | 'logs_cleared';
  severity: 'info' | 'medium' | 'high' | 'critical';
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

interface SecurityLogSummary {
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

interface SuspiciousFinding {
  target: string;
  line: number;
  rule: string;
  snippet: string;
  severity: 'medium' | 'high' | 'critical';
}

interface CodeIntegrityReport {
  checkedAt: string;
  hasBaseline: boolean;
  baselineCreatedAt: string | null;
  status: 'clean' | 'changed' | 'suspicious' | 'no_baseline';
  totalScanned: number;
  modified: Array<{ path: string; expectedSha256: string; actualSha256: string }>;
  added: string[];
  removed: string[];
  findings: SuspiciousFinding[];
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

interface Props {
  open: boolean;
  onClose: () => void;
  lang: 'nl' | 'en';
}

const SEVERITY_BADGE: Record<SecurityAuditEntry['severity'], string> = {
  critical: 'bg-rose-700 text-white border-rose-800',
  high: 'bg-rose-100 text-rose-900 border-rose-300',
  medium: 'bg-amber-100 text-amber-900 border-amber-300',
  info: 'bg-stone-100 text-stone-700 border-stone-200',
};

const STATUS_BADGE: Record<string, string> = {
  clean: 'bg-emerald-100 text-emerald-900 border-emerald-300',
  match: 'bg-emerald-100 text-emerald-900 border-emerald-300',
  changed: 'bg-amber-100 text-amber-950 border-amber-300',
  new: 'bg-amber-100 text-amber-950 border-amber-300',
  no_baseline: 'bg-stone-100 text-stone-700 border-stone-300',
  suspicious: 'bg-rose-700 text-white border-rose-800',
  error: 'bg-rose-100 text-rose-900 border-rose-300',
};

const EVENT_LABELS: Record<SecurityAuditEntry['eventType'], { nl: string; en: string }> = {
  page_visit: { nl: 'Paginabezoek', en: 'Page visit' },
  api_request: { nl: 'API-aanroep', en: 'API request' },
  csp_violation: { nl: 'CSP-blokkade', en: 'CSP blocked' },
  exploit_blocked: { nl: 'Exploit geblokkeerd', en: 'Exploit blocked' },
  rate_limit: { nl: 'Snelheidslimiet', en: 'Rate limit' },
  auth_denied: { nl: 'Toegang geweigerd', en: 'Access denied' },
  admin_access: { nl: 'Beheeractie', en: 'Admin action' },
  logs_cleared: { nl: 'Log gewist', en: 'Log cleared' },
};

function formatLocation(loc: CoarseLocation, en: boolean): string {
  const parts = [loc.city, loc.region, loc.country].filter(Boolean);
  if (parts.length > 0) return parts.join(', ');
  return en ? 'Unavailable (no proxy geo)' : 'Onbekend (geen proxy-geo)';
}

function summarizeAgent(ua: string): string {
  if (!ua) return '—';
  let browser = 'Browser';
  if (/Edg\//.test(ua)) browser = 'Edge';
  else if (/Chrome\//.test(ua)) browser = 'Chrome';
  else if (/Firefox\//.test(ua)) browser = 'Firefox';
  else if (/Safari\//.test(ua)) browser = 'Safari';
  else if (/curl|wget|python|bot|scanner/i.test(ua)) browser = 'CLI/Bot';

  let os = '';
  if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Mac OS X|Macintosh/i.test(ua)) os = 'macOS';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/iPhone|iPad/i.test(ua)) os = 'iOS';
  else if (/Linux/i.test(ua)) os = 'Linux';

  return os ? `${browser} · ${os}` : browser;
}

export const SecurityAuditModal: React.FC<Props> = ({ open, onClose, lang }) => {
  const en = lang === 'en';
  const { user } = useFirebaseAuth();
  const [tab, setTab] = useState<'logs' | 'integrity'>('logs');

  // Access log state
  const [entries, setEntries] = useState<SecurityAuditEntry[]>([]);
  const [summary, setSummary] = useState<SecurityLogSummary | null>(null);
  const [severity, setSeverity] = useState<'all' | 'critical' | 'high' | 'medium' | 'info'>('all');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [exporting, setExporting] = useState(false);

  // Integrity monitor state
  const [codeReport, setCodeReport] = useState<CodeIntegrityReport | null>(null);
  const [domainReport, setDomainReport] = useState<DomainIntegrityReport | null>(null);
  const [checkingCode, setCheckingCode] = useState(false);
  const [checkingDomain, setCheckingDomain] = useState(false);
  const [integrityError, setIntegrityError] = useState<string | null>(null);

  const loadLogs = useCallback(async () => {
    if (!user) {
      setError(en ? 'Sign in as administrator to view security logs.' : 'Log in als beheerder om het logboek te bekijken.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const token = await user.getIdToken();
      const params = new URLSearchParams();
      if (severity !== 'all') params.set('severity', severity);
      if (query.trim()) params.set('q', query.trim());
      params.set('limit', '200');

      const res = await fetch(apiUrl(`/api/security/audit-logs?${params.toString()}`), {
        headers: { Authorization: `Bearer ${token}` },
      });
      const parsed = await readApiJson<{ entries?: SecurityAuditEntry[]; summary?: SecurityLogSummary }>(res, en);
      if (!parsed.ok || !parsed.data) {
        setError(parsed.error || (en ? 'Could not load audit logs.' : 'Kon beveiligingslogboek niet laden.'));
        return;
      }
      setEntries(Array.isArray(parsed.data.entries) ? parsed.data.entries : []);
      setSummary(parsed.data.summary ?? null);
    } catch {
      setError(en ? 'Server unavailable for security logs.' : 'Server niet bereikbaar voor beveiligingslogboek.');
    } finally {
      setLoading(false);
    }
  }, [en, query, severity, user]);

  const runCodeCheck = useCallback(
    async (saveBaseline = false) => {
      if (!user) return;
      setCheckingCode(true);
      setIntegrityError(null);
      try {
        const token = await user.getIdToken();
        const res = await fetch(
          apiUrl(saveBaseline ? '/api/security/integrity/baseline' : '/api/security/integrity'),
          {
            method: saveBaseline ? 'POST' : 'GET',
            headers: { Authorization: `Bearer ${token}` },
          }
        );
        const parsed = await readApiJson<CodeIntegrityReport>(res, en);
        if (!parsed.ok || !parsed.data) {
          setIntegrityError(
            parsed.error || (en ? 'Could not check code integrity.' : 'Kon code-integriteit niet controleren.')
          );
          return;
        }
        setCodeReport(parsed.data);
      } catch {
        setIntegrityError(
          en ? 'Server unavailable for code integrity check.' : 'Server niet bereikbaar voor codecontrole.'
        );
      } finally {
        setCheckingCode(false);
      }
    },
    [en, user]
  );

  const runDomainCheck = useCallback(
    async (saveBaseline = false) => {
      if (!user) return;
      setCheckingDomain(true);
      setIntegrityError(null);
      try {
        const token = await user.getIdToken();
        const res = await fetch(apiUrl('/api/security/domain-check'), {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ saveBaseline }),
        });
        const parsed = await readApiJson<DomainIntegrityReport>(res, en);
        if (!parsed.ok || !parsed.data) {
          setIntegrityError(
            parsed.error || (en ? 'Could not check autosolid.nl.' : 'Kon autosolid.nl niet controleren.')
          );
          return;
        }
        setDomainReport(parsed.data);
      } catch {
        setIntegrityError(
          en ? 'Server unavailable for domain check.' : 'Server niet bereikbaar voor domeincontrole.'
        );
      } finally {
        setCheckingDomain(false);
      }
    },
    [en, user]
  );

  useEffect(() => {
    if (!open) return;
    if (tab === 'logs') void loadLogs();
    else if (!codeReport) void runCodeCheck(false);
  }, [codeReport, loadLogs, open, runCodeCheck, tab]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const handleExport = async () => {
    if (!user) return;
    setExporting(true);
    setError(null);
    try {
      const token = await user.getIdToken();
      const res = await fetch(apiUrl('/api/security/audit-logs/export'), {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok || !(res.headers.get('content-type') || '').includes('json')) {
        setError(en ? 'Export denied or API unavailable.' : 'Exporteren geweigerd of server-API niet actief.');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `lucellestraat-security-audit-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setError(en ? 'Failed to export log.' : 'Kon logboek niet exporteren.');
    } finally {
      setExporting(false);
    }
  };

  const handleClear = async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const token = await user.getIdToken();
      const res = await fetch(apiUrl('/api/security/audit-logs'), {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const parsed = await readApiJson<{ entries?: SecurityAuditEntry[]; summary?: SecurityLogSummary }>(res, en);
      if (!parsed.ok || !parsed.data) {
        setError(parsed.error || (en ? 'Could not clear logs.' : 'Kon logboek niet wissen.'));
        return;
      }
      setEntries(Array.isArray(parsed.data.entries) ? parsed.data.entries : []);
      setSummary(parsed.data.summary ?? null);
      setConfirmClear(false);
    } catch {
      setError(en ? 'Failed to clear log.' : 'Kon logboek niet wissen.');
    } finally {
      setLoading(false);
    }
  };

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="security-audit-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/75 p-3 sm:p-5 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-stone-300 bg-[#F8F7F4] text-stone-900 shadow-2xl"
      >
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-200 bg-white px-5 py-4">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-stone-200 bg-stone-100 text-stone-800">
              <Shield className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 id="security-audit-title" className="text-base font-semibold text-stone-900">
                {en ? 'Security & Integrity Monitor' : 'Beveiligings- & integriteitsmonitor'}
              </h2>
              <p className="mt-0.5 text-xs text-stone-600">
                {en
                  ? 'Admin-only access log, local SHA-256 code tamper check, and autosolid.nl domain monitor.'
                  : 'Alleen-beheerder toegangslog, lokale SHA-256 codecontrole en autosolid.nl domeinmonitor.'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-lg border border-stone-200 bg-stone-100 p-0.5 text-xs font-medium">
              <button
                type="button"
                onClick={() => setTab('logs')}
                className={`rounded-md px-3 py-1 transition-colors ${
                  tab === 'logs' ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                {en ? 'Access Log' : 'Toegangslog'}
              </button>
              <button
                type="button"
                onClick={() => setTab('integrity')}
                className={`rounded-md px-3 py-1 transition-colors ${
                  tab === 'integrity' ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                {en ? 'Integrity & autosolid.nl' : 'Integriteit & autosolid.nl'}
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{en ? 'Close' : 'Sluit'}</span>
            </button>
          </div>
        </div>

        <div className="overflow-y-auto p-5 space-y-4">
          {tab === 'logs' ? (
            <>
              <div className="grid gap-3 rounded-lg border border-emerald-200 bg-emerald-50/70 p-3.5 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  en ? 'Content-Security-Policy active' : 'Content-Security-Policy actief',
                  en ? 'Exploit JS & traversal blocked' : 'Exploit-JS & padtraversals geblokkeerd',
                  en ? 'Rate limiting on API routes' : 'Snelheidslimiet op API-routes',
                  en ? 'Token-verified admin access only' : 'Alleen token-geverifieerde beheerder',
                ].map((item) => (
                  <div key={item} className="flex items-center gap-2 text-xs font-medium text-emerald-950">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-700" aria-hidden="true" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>

              {summary && (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                  <div className="rounded-lg border border-stone-200 bg-white p-3">
                    <p className="text-[11px] font-medium text-stone-500">{en ? 'Logged events' : 'Gelogde gebeurtenissen'}</p>
                    <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-stone-900">{summary.total}</p>
                  </div>
                  <div className="rounded-lg border border-stone-200 bg-white p-3">
                    <p className="text-[11px] font-medium text-stone-500">{en ? 'Unique IPs' : 'Unieke IP’s'}</p>
                    <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-stone-900">{summary.uniqueIps}</p>
                  </div>
                  <div className="rounded-lg border border-rose-200 bg-rose-50/60 p-3">
                    <p className="text-[11px] font-medium text-rose-800">{en ? 'Exploits blocked' : 'Exploits geblokkeerd'}</p>
                    <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-rose-900">{summary.blockedExploits}</p>
                  </div>
                  <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3">
                    <p className="text-[11px] font-medium text-amber-800">{en ? 'CSP violations' : 'CSP-meldingen'}</p>
                    <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-amber-900">{summary.cspViolations}</p>
                  </div>
                  <div className="rounded-lg border border-stone-200 bg-white p-3">
                    <p className="text-[11px] font-medium text-stone-500">{en ? 'Denied / limited' : 'Geweigerd / limiet'}</p>
                    <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-stone-900">
                      {summary.authDenied + summary.rateLimited}
                    </p>
                  </div>
                </div>
              )}

              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" aria-hidden="true" />
                    <input
                      type="search"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder={en ? 'Filter IP, path, city...' : 'Filter IP, pad, stad...'}
                      className="w-48 rounded-lg border border-stone-300 bg-white py-1.5 pl-8 pr-3 text-xs text-stone-800 focus:border-stone-500 focus:outline-none"
                    />
                  </div>
                  <select
                    value={severity}
                    onChange={(e) => setSeverity(e.target.value as typeof severity)}
                    aria-label={en ? 'Filter severity' : 'Filter ernst'}
                    className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs text-stone-800 focus:border-stone-500 focus:outline-none"
                  >
                    <option value="all">{en ? 'All severities' : 'Alle niveaus'}</option>
                    <option value="critical">Critical</option>
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="info">Info</option>
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void loadLogs()}
                    disabled={loading}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-800 hover:bg-stone-50 disabled:opacity-60"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
                    <span>{en ? 'Refresh' : 'Vernieuwen'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleExport()}
                    disabled={exporting}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-800 hover:bg-stone-50 disabled:opacity-60"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{en ? 'Export JSON' : 'Exporteer JSON'}</span>
                  </button>
                  {!confirmClear ? (
                    <button
                      type="button"
                      onClick={() => setConfirmClear(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-900 hover:bg-rose-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{en ? 'Clear' : 'Wissen'}</span>
                    </button>
                  ) : (
                    <div className="inline-flex items-center gap-1.5 rounded-lg border border-rose-400 bg-rose-100 px-2 py-1 text-xs">
                      <span className="font-medium text-rose-950">{en ? 'Confirm?' : 'Zeker?'}</span>
                      <button
                        type="button"
                        onClick={() => void handleClear()}
                        className="rounded bg-rose-700 px-2 py-0.5 font-semibold text-white hover:bg-rose-800"
                      >
                        {en ? 'Yes' : 'Ja'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClear(false)}
                        className="rounded border border-stone-300 bg-white px-2 py-0.5 text-stone-800"
                      >
                        {en ? 'No' : 'Nee'}
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {error && (
                <div className="flex items-start gap-2 rounded-lg border border-rose-300 bg-rose-50 p-3 text-xs text-rose-900">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              <div className="overflow-x-auto rounded-lg border border-stone-200 bg-white">
                <table className="w-full min-w-[780px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-stone-200 bg-stone-50 text-[11px] font-semibold uppercase tracking-wide text-stone-600">
                      <th className="px-3 py-2.5">{en ? 'Date / Time' : 'Datum / tijd'}</th>
                      <th className="px-3 py-2.5">{en ? 'Level' : 'Niveau'}</th>
                      <th className="px-3 py-2.5">{en ? 'Event' : 'Gebeurtenis'}</th>
                      <th className="px-3 py-2.5">IP</th>
                      <th className="px-3 py-2.5">{en ? 'Region' : 'Regio'}</th>
                      <th className="px-3 py-2.5">{en ? 'Request & Detail' : 'Verzoek & details'}</th>
                      <th className="px-3 py-2.5">{en ? 'Client' : 'Apparaat'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {entries.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-8 text-center text-stone-500">
                          {loading
                            ? en
                              ? 'Loading security log...'
                              : 'Beveiligingslogboek laden...'
                            : en
                              ? 'No matching security events recorded yet.'
                              : 'Nog geen overeenkomende gebeurtenissen geregistreerd.'}
                        </td>
                      </tr>
                    ) : (
                      entries.map((item) => (
                        <tr key={item.id} className="hover:bg-stone-50/70">
                          <td className="whitespace-nowrap px-3 py-2 font-mono text-[11px] text-stone-700">
                            {new Date(item.timestamp).toLocaleString(en ? 'en-GB' : 'nl-NL')}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2">
                            <span
                              className={`inline-block rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase ${SEVERITY_BADGE[item.severity]}`}
                            >
                              {item.severity}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-3 py-2 font-medium text-stone-800">
                            {EVENT_LABELS[item.eventType][en ? 'en' : 'nl']}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2 font-mono text-[11px] text-stone-900">
                            {item.ip}
                          </td>
                          <td className="px-3 py-2 text-stone-600">{formatLocation(item.location, en)}</td>
                          <td className="max-w-[280px] px-3 py-2">
                            <div className="truncate font-mono text-[11px] text-stone-800">
                              {item.method} {item.path}
                              {item.statusCode ? ` · ${item.statusCode}` : ''}
                            </div>
                            <div className="truncate text-[11px] text-stone-500" title={item.detail}>
                              {item.detail}
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-3 py-2 text-stone-600" title={item.userAgent}>
                            {summarizeAgent(item.userAgent)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              {integrityError && (
                <div className="flex items-start gap-2 rounded-lg border border-rose-300 bg-rose-50 p-3 text-xs text-rose-900">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{integrityError}</span>
                </div>
              )}

              {/* Local Code Integrity Section */}
              <section className="rounded-xl border border-stone-200 bg-white p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <FileCheck2 className="h-4 w-4 text-stone-700" aria-hidden="true" />
                    <div>
                      <h3 className="text-sm font-semibold text-stone-900">
                        {en ? 'Local Code Integrity (SHA-256)' : 'Lokale code-integriteit (SHA-256)'}
                      </h3>
                      <p className="text-[11px] text-stone-500">
                        {codeReport?.baselineCreatedAt
                          ? `${en ? 'Baseline saved' : 'Basislijn opgeslagen'}: ${new Date(codeReport.baselineCreatedAt).toLocaleString(en ? 'en-GB' : 'nl-NL')} · ${codeReport.totalScanned} ${en ? 'files' : 'bestanden'}`
                          : en
                            ? 'Compares all app & server files against an approved cryptographic snapshot.'
                            : 'Vergelijkt alle app- en serverbestanden met een goedgekeurde SHA-256-momentopname.'}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {codeReport && (
                      <span
                        className={`rounded border px-2 py-0.5 text-[11px] font-semibold uppercase ${STATUS_BADGE[codeReport.status]}`}
                      >
                        {codeReport.status}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => void runCodeCheck(false)}
                      disabled={checkingCode}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-800 hover:bg-stone-50 disabled:opacity-60"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${checkingCode ? 'animate-spin' : ''}`} aria-hidden="true" />
                      <span>{en ? 'Run check' : 'Controleer nu'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void runCodeCheck(true)}
                      disabled={checkingCode}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-stone-800 bg-stone-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-stone-800 disabled:opacity-60"
                    >
                      <span>{en ? 'Approve baseline' : 'Basislijn opslaan'}</span>
                    </button>
                  </div>
                </div>

                {codeReport && (
                  <div className="space-y-2 text-xs">
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      <div className="rounded border border-stone-200 bg-stone-50 px-3 py-2">
                        <span className="text-stone-500">{en ? 'Modified' : 'Gewijzigd'}: </span>
                        <strong className="font-mono">{codeReport.modified.length}</strong>
                      </div>
                      <div className="rounded border border-stone-200 bg-stone-50 px-3 py-2">
                        <span className="text-stone-500">{en ? 'Added' : 'Toegevoegd'}: </span>
                        <strong className="font-mono">{codeReport.added.length}</strong>
                      </div>
                      <div className="rounded border border-stone-200 bg-stone-50 px-3 py-2">
                        <span className="text-stone-500">{en ? 'Removed' : 'Verwijderd'}: </span>
                        <strong className="font-mono">{codeReport.removed.length}</strong>
                      </div>
                      <div className="rounded border border-rose-200 bg-rose-50 px-3 py-2 text-rose-900">
                        <span>{en ? 'Suspicious' : 'Verdacht'}: </span>
                        <strong className="font-mono">{codeReport.findings.length}</strong>
                      </div>
                    </div>

                    {codeReport.modified.length > 0 && (
                      <div className="rounded border border-amber-200 bg-amber-50 p-2.5">
                        <p className="font-semibold text-amber-950">{en ? 'Modified files' : 'Gewijzigde bestanden'}:</p>
                        <ul className="mt-1 space-y-0.5 font-mono text-[11px] text-amber-900">
                          {codeReport.modified.slice(0, 12).map((m) => (
                            <li key={m.path}>
                              {m.path} ({m.expectedSha256.slice(0, 8)} → {m.actualSha256.slice(0, 8)})
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {codeReport.findings.length > 0 && (
                      <div className="rounded border border-rose-300 bg-rose-50 p-2.5">
                        <p className="font-semibold text-rose-950">
                          {en ? 'Suspicious code patterns' : 'Verdachte codepatronen'}:
                        </p>
                        <ul className="mt-1 space-y-1 font-mono text-[11px] text-rose-900">
                          {codeReport.findings.slice(0, 12).map((hit, idx) => (
                            <li key={`${hit.target}-${hit.line}-${idx}`}>
                              [{hit.severity.toUpperCase()}] {hit.target}:{hit.line} — {hit.rule}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </section>

              {/* External Domain Monitor: autosolid.nl */}
              <section className="rounded-xl border border-stone-200 bg-white p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Globe className="h-4 w-4 text-stone-700" aria-hidden="true" />
                    <div>
                      <h3 className="text-sm font-semibold text-stone-900">
                        {en ? 'External Domain Monitor — autosolid.nl' : 'Externe domeinmonitor — autosolid.nl'}
                      </h3>
                      <p className="text-[11px] text-stone-500">
                        {domainReport?.baselineSavedAt
                          ? `${en ? 'Saved baseline' : 'Opgeslagen basislijn'}: ${new Date(domainReport.baselineSavedAt).toLocaleString(en ? 'en-GB' : 'nl-NL')}`
                          : en
                            ? 'Checks autosolid.nl pages, scripts, redirects, and security headers for unexpected changes.'
                            : 'Controleert pagina’s, scripts, redirects en beveiligingsheaders op autosolid.nl op onverwachte wijzigingen.'}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {domainReport && (
                      <span
                        className={`rounded border px-2 py-0.5 text-[11px] font-semibold uppercase ${STATUS_BADGE[domainReport.status]}`}
                      >
                        {domainReport.status}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => void runDomainCheck(false)}
                      disabled={checkingDomain}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-800 hover:bg-stone-50 disabled:opacity-60"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${checkingDomain ? 'animate-spin' : ''}`} aria-hidden="true" />
                      <span>{en ? 'Scan autosolid.nl' : 'Scan autosolid.nl'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void runDomainCheck(true)}
                      disabled={checkingDomain}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-stone-800 bg-stone-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-stone-800 disabled:opacity-60"
                    >
                      <span>{en ? 'Save baseline' : 'Basislijn opslaan'}</span>
                    </button>
                  </div>
                </div>

                {domainReport?.errorMessage && (
                  <div className="rounded border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-900">
                    {domainReport.errorMessage}
                    <div className="mt-1 text-[11px] text-rose-800">
                      {en
                        ? 'Tip: if this preview environment blocks outbound network access, run `npm run security:check-domain` on your server or computer.'
                        : 'Tip: als deze preview-omgeving uitgaand verkeer blokkeert, voer dan `npm run security:check-domain` uit op je eigen server of computer.'}
                    </div>
                  </div>
                )}

                {domainReport && domainReport.items.length > 0 && (
                  <div className="overflow-x-auto rounded-lg border border-stone-200">
                    <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-stone-200 bg-stone-50 text-[11px] font-semibold uppercase tracking-wide text-stone-600">
                          <th className="px-3 py-2">{en ? 'Asset URL' : 'URL'}</th>
                          <th className="px-3 py-2">{en ? 'Type' : 'Type'}</th>
                          <th className="px-3 py-2">HTTP</th>
                          <th className="px-3 py-2">{en ? 'Baseline' : 'Basislijn'}</th>
                          <th className="px-3 py-2">{en ? 'Alerts & Headers' : 'Meldingen & headers'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100">
                        {domainReport.items.map((item) => (
                          <tr key={item.url}>
                            <td className="max-w-[260px] truncate px-3 py-2 font-mono text-[11px]" title={item.url}>
                              {item.url}
                            </td>
                            <td className="px-3 py-2 uppercase text-[10px] text-stone-600">{item.kind}</td>
                            <td className="px-3 py-2 font-mono text-[11px]">{item.statusCode}</td>
                            <td className="px-3 py-2">
                              <span
                                className={`inline-block rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase ${STATUS_BADGE[item.baselineState]}`}
                              >
                                {item.baselineState}
                              </span>
                            </td>
                            <td className="px-3 py-2 text-[11px] text-stone-700 space-y-0.5">
                              {item.findings.length > 0 && (
                                <div className="font-semibold text-rose-800">
                                  {item.findings.length} {en ? 'suspicious pattern(s)' : 'verdachte patronen'}
                                </div>
                              )}
                              {item.newExternalScripts.length > 0 && (
                                <div className="text-amber-900">
                                  +{item.newExternalScripts.length} {en ? 'new external script(s)' : 'nieuw extern script'}
                                </div>
                              )}
                              {item.inlineScriptChanged && (
                                <div className="text-amber-900">
                                  {en ? 'Inline script changed' : 'Inline script gewijzigd'}
                                </div>
                              )}
                              {item.missingHeaders.length > 0 && (
                                <div className="text-stone-500">
                                  {en ? 'Missing headers' : 'Ontbrekende headers'}: {item.missingHeaders.join(', ')}
                                </div>
                              )}
                              {item.findings.length === 0 &&
                                item.newExternalScripts.length === 0 &&
                                !item.inlineScriptChanged &&
                                item.missingHeaders.length === 0 && (
                                  <span className="text-emerald-800">{en ? 'No alerts' : 'Geen meldingen'}</span>
                                )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          )}

          <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3.5 text-xs leading-relaxed text-amber-950">
            <p className="font-semibold">
              {en ? 'Important after a recent compromise:' : 'Belangrijk na een recente hack:'}
            </p>
            <p className="mt-1">
              {en
                ? 'Logging IPs and scanning files helps detect tampering fast. Always also rotate passwords, API keys (e.g. GEMINI_API_KEY), hosting/FTP logins, and bank credentials, and enable 2FA everywhere. External domain checks are strictly locked to autosolid.nl.'
                : 'IP’s loggen en bestanden scannen detecteert manipulatie snel. Vernieuw daarnaast altijd wachtwoorden, API-sleutels (zoals GEMINI_API_KEY), hosting-/FTP-inlog en bankgegevens, en zet overal 2FA aan. Externe domeincontroles zijn strikt beperkt tot autosolid.nl.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
