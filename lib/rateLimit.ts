import "server-only";

/**
 * Slows down guessing of booking references without blocking real patients.
 *
 * Many patients can share one IP address (clinic Wi-Fi, mobile networks), and every
 * queue change makes all their phones re-check at once. So only failed lookups
 * (unknown references) count towards the strict limit; valid lookups only have a
 * high ceiling against floods. Per server instance; enough for a trial.
 */
const WINDOW_MS = 60_000;
export const MAX_FAILED_PER_MIN = 10;
export const MAX_TOTAL_PER_MIN = 600;

type Entry = { failed: number; total: number; resetAt: number };
const byIp = new Map<string, Entry>();

function entry(ip: string, now: number): Entry {
  let e = byIp.get(ip);
  if (!e || e.resetAt <= now) {
    if (byIp.size > 10_000) byIp.clear();
    e = { failed: 0, total: 0, resetAt: now + WINDOW_MS };
    byIp.set(ip, e);
  }
  return e;
}

/** Call before a lookup. False means refuse with 429. */
export function allow(ip: string, now = Date.now()): boolean {
  const e = entry(ip, now);
  e.total += 1;
  return e.failed < MAX_FAILED_PER_MIN && e.total <= MAX_TOTAL_PER_MIN;
}

/** Call after a lookup for a reference that doesn't exist. */
export function recordFailure(ip: string, now = Date.now()): void {
  entry(ip, now).failed += 1;
}
