// In-memory login throttle. Fine for this app's single-server deployment
// (spec section 12); would need a shared store if ever run on multiple nodes.

const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;

const attempts = new Map<string, { count: number; lockedUntil?: number }>();

export function isLocked(key: string): boolean {
  const entry = attempts.get(key);
  if (!entry?.lockedUntil) return false;
  if (Date.now() > entry.lockedUntil) {
    attempts.delete(key);
    return false;
  }
  return true;
}

export function recordFailure(key: string): void {
  const entry = attempts.get(key) ?? { count: 0 };
  entry.count += 1;
  if (entry.count >= MAX_ATTEMPTS) {
    entry.lockedUntil = Date.now() + LOCKOUT_MS;
  }
  attempts.set(key, entry);
}

export function recordSuccess(key: string): void {
  attempts.delete(key);
}

// Per-IP fixed window, so one client can't spray guesses across many usernames.
const IP_MAX = 20;
const ipHits = new Map<string, { count: number; resetAt: number }>();

export function ipAllowed(ip: string): boolean {
  const now = Date.now();
  const e = ipHits.get(ip);
  if (!e || e.resetAt <= now) {
    if (ipHits.size > 10_000) ipHits.clear();
    ipHits.set(ip, { count: 1, resetAt: now + LOCKOUT_MS });
    return true;
  }
  e.count += 1;
  return e.count <= IP_MAX;
}
