import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export interface SuspiciousFinding {
  target: string;
  line: number;
  rule: string;
  snippet: string;
  severity: 'medium' | 'high' | 'critical';
}

interface IntegrityBaseline {
  version: 1;
  createdAt: string;
  fileCount: number;
  files: Record<string, { sha256: string; size: number }>;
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

const ROOT_DIR = process.cwd();
const BASELINE_FILE = path.resolve(ROOT_DIR, 'security-integrity-baseline.json');

const MONITORED_ROOT_FILES = [
  'index.html',
  'server.ts',
  'package.json',
  'firestore.rules',
  'firebase.json',
  'vercel.json',
  'vite.config.ts',
  'public/sw.js',
];

const MONITORED_DIRS = ['server', 'src'];
const MONITORED_EXTS = new Set(['.ts', '.tsx', '.js', '.mjs', '.css', '.html']);

// Shared high-confidence exploit / injected-script rules (used by both code & autosolid.nl checks)
const CODE_TAMPER_RULES: Array<{
  name: string;
  regex: RegExp;
  severity: 'medium' | 'high' | 'critical';
}> = [
  { name: 'Dynamic eval() execution', regex: /\beval\s*\(/, severity: 'critical' },
  { name: 'Dynamic Function() constructor', regex: /\bnew\s+Function\s*\(/, severity: 'critical' },
  { name: 'document.write() injection', regex: /\bdocument\.write\s*\(/, severity: 'high' },
  { name: 'Base64 atob() payload decoding', regex: /\batob\s*\(\s*['"`][A-Za-z0-9+/=]{24,}/, severity: 'high' },
  { name: 'Character-code obfuscation', regex: /String\.fromCharCode\s*\([^)]{16,}\)/, severity: 'high' },
  { name: 'Hidden iframe element', regex: /<iframe[^>]+(?:display\s*:\s*none|visibility\s*:\s*hidden|width\s*=\s*["']?0|height\s*=\s*["']?0)/i, severity: 'critical' },
  { name: 'Crypto-miner reference', regex: /\b(?:coinhive|cryptonight|webminepool|minero\.cc)\b/i, severity: 'critical' },
  { name: 'Potential payment skimmer access', regex: /(?:document\.cookie|localStorage).{0,80}(?:fetch|XMLHttpRequest|sendBeacon)/i, severity: 'high' },
  { name: 'Long suspicious hex escape sequence', regex: /(?:\\x[0-9a-fA-F]{2}){10,}/, severity: 'high' },
];

// Files that legitimately contain detector regex patterns themselves
const SELF_SCAN_SKIP = new Set([
  'server/securityAudit.ts',
  'server/integrityMonitor.ts',
  'server/domainMonitor.ts',
  'scripts/integrity-check.mjs',
]);

function normalizeRel(filePath: string): string {
  return path.relative(ROOT_DIR, filePath).split(path.sep).join('/');
}

function sha256(content: Buffer): string {
  return crypto.createHash('sha256').update(content).digest('hex');
}

function collectFilesRecursively(dirAbs: string, out: string[]): void {
  if (!fs.existsSync(dirAbs)) return;
  const entries = fs.readdirSync(dirAbs, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === '.git' || entry.name === 'logs') {
      continue;
    }
    const full = path.join(dirAbs, entry.name);
    if (entry.isDirectory()) {
      collectFilesRecursively(full, out);
    } else if (entry.isFile() && MONITORED_EXTS.has(path.extname(entry.name))) {
      out.push(full);
    }
  }
}

function listMonitoredFiles(): string[] {
  const files: string[] = [];
  for (const rel of MONITORED_ROOT_FILES) {
    const abs = path.resolve(ROOT_DIR, rel);
    if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
      files.push(abs);
    }
  }
  for (const dir of MONITORED_DIRS) {
    collectFilesRecursively(path.resolve(ROOT_DIR, dir), files);
  }
  // Deduplicate and sort deterministically
  return Array.from(new Set(files)).sort((a, b) => normalizeRel(a).localeCompare(normalizeRel(b)));
}

export function scanTextForTampering(target: string, text: string): SuspiciousFinding[] {
  const findings: SuspiciousFinding[] = [];
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (line.length > 4000) {
      // Check long minified lines against critical rules without cutting entire file
      for (const rule of CODE_TAMPER_RULES) {
        const match = line.match(rule.regex);
        if (match) {
          const idx = match.index ?? 0;
          const snippet = line.slice(Math.max(0, idx - 24), idx + 80).replace(/[\u0000-\u001F\u007F]/g, ' ').trim();
          findings.push({
            target,
            line: i + 1,
            rule: rule.name,
            snippet,
            severity: rule.severity,
          });
          if (findings.length >= 25) return findings;
        }
      }
      continue;
    }
    for (const rule of CODE_TAMPER_RULES) {
      if (rule.regex.test(line)) {
        findings.push({
          target,
          line: i + 1,
          rule: rule.name,
          snippet: line.replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, 140),
          severity: rule.severity,
        });
        if (findings.length >= 25) return findings;
      }
    }
  }
  return findings;
}

export function saveCodeBaseline(): IntegrityBaseline {
  const filesAbs = listMonitoredFiles();
  const files: Record<string, { sha256: string; size: number }> = {};
  for (const abs of filesAbs) {
    const buf = fs.readFileSync(abs);
    files[normalizeRel(abs)] = { sha256: sha256(buf), size: buf.length };
  }
  const baseline: IntegrityBaseline = {
    version: 1,
    createdAt: new Date().toISOString(),
    fileCount: Object.keys(files).length,
    files,
  };
  fs.writeFileSync(BASELINE_FILE, `${JSON.stringify(baseline, null, 2)}\n`, 'utf8');
  return baseline;
}

export function checkCodeIntegrity(): CodeIntegrityReport {
  const checkedAt = new Date().toISOString();
  const filesAbs = listMonitoredFiles();
  const currentMap = new Map<string, { sha256: string; size: number }>();
  const findings: SuspiciousFinding[] = [];

  for (const abs of filesAbs) {
    const rel = normalizeRel(abs);
    const buf = fs.readFileSync(abs);
    currentMap.set(rel, { sha256: sha256(buf), size: buf.length });
    if (!SELF_SCAN_SKIP.has(rel) && buf.length <= 512_000) {
      const fileFindings = scanTextForTampering(rel, buf.toString('utf8'));
      for (const f of fileFindings) {
        findings.push(f);
        if (findings.length >= 40) break;
      }
    }
  }

  if (!fs.existsSync(BASELINE_FILE)) {
    return {
      checkedAt,
      hasBaseline: false,
      baselineCreatedAt: null,
      status: findings.length > 0 ? 'suspicious' : 'no_baseline',
      totalScanned: currentMap.size,
      modified: [],
      added: [],
      removed: [],
      findings,
    };
  }

  let baseline: IntegrityBaseline;
  try {
    baseline = JSON.parse(fs.readFileSync(BASELINE_FILE, 'utf8')) as IntegrityBaseline;
  } catch {
    return {
      checkedAt,
      hasBaseline: false,
      baselineCreatedAt: null,
      status: 'no_baseline',
      totalScanned: currentMap.size,
      modified: [],
      added: [],
      removed: [],
      findings,
    };
  }

  const modified: CodeIntegrityReport['modified'] = [];
  const added: string[] = [];
  const removed: string[] = [];

  for (const [rel, cur] of currentMap.entries()) {
    const expected = baseline.files[rel];
    if (!expected) {
      added.push(rel);
    } else if (expected.sha256 !== cur.sha256) {
      modified.push({
        path: rel,
        expectedSha256: expected.sha256,
        actualSha256: cur.sha256,
      });
    }
  }

  for (const rel of Object.keys(baseline.files)) {
    if (!currentMap.has(rel)) {
      removed.push(rel);
    }
  }

  let status: CodeIntegrityReport['status'] = 'clean';
  if (findings.length > 0) status = 'suspicious';
  else if (modified.length > 0 || added.length > 0 || removed.length > 0) status = 'changed';

  return {
    checkedAt,
    hasBaseline: true,
    baselineCreatedAt: baseline.createdAt,
    status,
    totalScanned: currentMap.size,
    modified,
    added,
    removed,
    findings,
  };
}
