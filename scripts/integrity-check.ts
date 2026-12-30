import { checkCodeIntegrity, saveCodeBaseline } from '../server/integrityMonitor.ts';
import { runAutosolidDomainCheck } from '../server/domainMonitor.ts';

const args = new Set(process.argv.slice(2));

async function main() {
  if (args.has('--save-baseline')) {
    const baseline = saveCodeBaseline();
    console.log(
      `SAVED: Code integrity baseline (${baseline.fileCount} files) at ${baseline.createdAt}`
    );
    return;
  }

  if (args.has('--domain')) {
    const saveBaseline = args.has('--save-domain-baseline');
    const report = await runAutosolidDomainCheck({ saveBaseline });
    console.log(JSON.stringify(report, null, 2));
    if (report.status === 'suspicious' || report.status === 'changed' || report.status === 'error') {
      process.exitCode = 1;
    }
    return;
  }

  const report = checkCodeIntegrity();
  console.log(`Code integrity status: ${report.status.toUpperCase()} (${report.totalScanned} files scanned)`);
  if (report.modified.length > 0) {
    console.log('Modified files:');
    for (const m of report.modified) {
      console.log(`  - ${m.path} (expected ${m.expectedSha256.slice(0, 12)}, got ${m.actualSha256.slice(0, 12)})`);
    }
  }
  if (report.added.length > 0) {
    console.log('Added files:');
    for (const f of report.added) console.log(`  + ${f}`);
  }
  if (report.removed.length > 0) {
    console.log('Removed files:');
    for (const f of report.removed) console.log(`  - ${f}`);
  }
  if (report.findings.length > 0) {
    console.log('Suspicious code findings:');
    for (const hit of report.findings) {
      console.log(`  [${hit.severity.toUpperCase()}] ${hit.target}:${hit.line} — ${hit.rule}: ${hit.snippet}`);
    }
  }
  if (report.status === 'clean') {
    console.log('PASS: All monitored files match the approved SHA-256 baseline with zero suspicious patterns.');
  } else if (report.status === 'no_baseline') {
    console.log('INFO: No baseline found yet. Run `npm run security:baseline` to create one.');
  } else {
    process.exitCode = 1;
  }
}

void main();
