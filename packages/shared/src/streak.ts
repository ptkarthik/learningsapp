/** Pure streak/time helpers shared by API (authoritative) and tests. */

/** Minimum active seconds in a day for that day to count toward a streak. */
export const STREAK_MIN_SECONDS = 5 * 60;

/** Format a Date as YYYY-MM-DD in a given IANA timezone. */
export function dayInTimezone(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
  return parts; // en-CA yields YYYY-MM-DD
}

export function addDays(day: string, delta: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

/**
 * Compute current and longest streak from a set of qualifying days.
 * The current streak still counts if today is not yet active but yesterday was.
 */
export function computeStreak(qualifyingDays: Iterable<string>, today: string) {
  const days = new Set(qualifyingDays);
  const activeToday = days.has(today);
  let current = 0;
  let cursor = activeToday ? today : addDays(today, -1);
  while (days.has(cursor)) {
    current++;
    cursor = addDays(cursor, -1);
  }
  let longest = 0;
  for (const d of days) {
    if (days.has(addDays(d, -1))) continue; // not a run start
    let len = 0;
    let c = d;
    while (days.has(c)) {
      len++;
      c = addDays(c, 1);
    }
    longest = Math.max(longest, len);
  }
  return { current, longest, activeToday };
}

/** Monday-based start of week for a YYYY-MM-DD day. */
export function startOfWeek(day: string): string {
  const d = new Date(`${day}T00:00:00Z`);
  const dow = (d.getUTCDay() + 6) % 7; // Monday = 0
  return addDays(day, -dow);
}

export function isValidTimezone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}
