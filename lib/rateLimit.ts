import "server-only";

/**
 * Best-effort limit on booking lookups per IP, to slow down guessing references.
 * Per server instance only; enough for a trial.
 */
const hits = new Map<string, { count: number; resetAt: number }>();
const LIMIT = 30;
const WINDOW_MS = 60_000;

export function allow(ip: string, now = Date.now()): boolean {
  const entry = hits.get(ip);
  if (!entry || entry.resetAt <= now) {
    hits.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    if (hits.size > 10_000) hits.clear();
    return true;
  }
  entry.count += 1;
  return entry.count <= LIMIT;
}
