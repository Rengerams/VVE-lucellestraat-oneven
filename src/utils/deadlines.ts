// Dutch statutory deadline helpers (Algemene Termijnenwet & BW Boek 5)

function toUtcDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1));
}

function formatIsoDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// Standard Dutch recognized public holidays (Algemeen erkende feestdagen) for 2026-2027
const NL_HOLIDAYS = new Set<string>([
  '2026-01-01',
  '2026-04-03', // Goede Vrijdag
  '2026-04-05',
  '2026-04-06',
  '2026-04-27', // Koningsdag
  '2026-05-05', // Bevrijdingsdag
  '2026-05-14', // Hemelvaartsdag
  '2026-05-24',
  '2026-05-25',
  '2026-12-25', // Eerste Kerstdag
  '2026-12-26', // Tweede Kerstdag
  '2027-01-01', // Nieuwjaarsdag
  '2027-03-26', // Goede Vrijdag
  '2027-03-28',
  '2027-03-29',
  '2027-04-27',
  '2027-05-06',
  '2027-05-16',
  '2027-05-17',
  '2027-12-25',
  '2027-12-26',
]);

export function isDutchWorkday(date: Date): boolean {
  const day = date.getUTCDay();
  if (day === 0 || day === 6) return false;
  return !NL_HOLIDAYS.has(formatIsoDate(date));
}

/**
 * Adds N Dutch working days (werkdagen) starting the day after sendDateStr.
 */
export function addWorkingDays(sendDateStr: string, workingDays: number): string {
  const cursor = toUtcDate(sendDateStr);
  let remaining = workingDays;
  while (remaining > 0) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    if (isDutchWorkday(cursor)) {
      remaining -= 1;
    }
  }
  return formatIsoDate(cursor);
}

/**
 * Computes the fatal 1-month vervaltermijn ex art. 5:130 lid 2 BW
 * including Algemene Termijnenwet (ATW) extension when the raw end date
 * falls on a Saturday, Sunday, or Dutch recognized public holiday.
 */
export function computeArt5130Deadline(alvDateStr: string): {
  rawDate: string;
  effectiveDate: string;
  extendedByAtw: boolean;
} {
  const start = toUtcDate(alvDateStr);
  const targetYear = start.getUTCMonth() === 11 ? start.getUTCFullYear() + 1 : start.getUTCFullYear();
  const targetMonth = (start.getUTCMonth() + 1) % 12;
  const lastDayOfTargetMonth = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(start.getUTCDate(), lastDayOfTargetMonth);

  const raw = new Date(Date.UTC(targetYear, targetMonth, clampedDay));
  const rawDate = formatIsoDate(raw);

  const adjusted = new Date(raw.getTime());
  while (!isDutchWorkday(adjusted)) {
    adjusted.setUTCDate(adjusted.getUTCDate() + 1);
  }
  const effectiveDate = formatIsoDate(adjusted);

  return {
    rawDate,
    effectiveDate,
    extendedByAtw: effectiveDate !== rawDate,
  };
}

export function formatDutchDate(dateStr: string): string {
  if (!dateStr) return '—';
  const date = toUtcDate(dateStr);
  return new Intl.DateTimeFormat('nl-NL', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

export function formatShortDutchDate(dateStr: string): string {
  if (!dateStr) return '—';
  const date = toUtcDate(dateStr);
  return new Intl.DateTimeFormat('nl-NL', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

export function daysBetween(fromDateStr: string, toDateStr: string): number {
  const from = toUtcDate(fromDateStr).getTime();
  const to = toUtcDate(toDateStr).getTime();
  return Math.round((to - from) / 86_400_000);
}
