/**
 * Date helpers for day-scoped records (check-ins, progress). A "day" is the
 * user's local calendar date, stored at UTC midnight to match Prisma's @db.Date.
 */

/** Current calendar date (YYYY-MM-DD) in the given IANA timezone. */
export function todayIso(timeZone: string): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

/** Convert a YYYY-MM-DD string to a UTC-midnight Date for storage/queries. */
export function isoToUtcMidnight(iso: string): Date {
  return new Date(`${iso}T00:00:00.000Z`);
}

/** Convert a stored Date (UTC midnight) back to YYYY-MM-DD. */
export function dateToIso(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Add days to a YYYY-MM-DD string, returning YYYY-MM-DD. */
export function addDaysIso(iso: string, days: number): string {
  const d = isoToUtcMidnight(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return dateToIso(d);
}

/** Monday (ISO week start) of the week containing the given YYYY-MM-DD date. */
export function startOfIsoWeek(iso: string): string {
  const d = isoToUtcMidnight(iso);
  const day = d.getUTCDay(); // 0=Sun..6=Sat
  const offsetToMonday = (day + 6) % 7; // Mon->0, Sun->6
  d.setUTCDate(d.getUTCDate() - offsetToMonday);
  return dateToIso(d);
}
