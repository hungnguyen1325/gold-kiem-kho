/**
 * Client-side brute-force throttle rules (pure, no React): after MAX_ATTEMPTS failures,
 * sign-in is locked for 30 s, 60 s, 120 s… (capped at 15 min).
 * UX only — the real limit must live on the server.
 */

const STORAGE_KEY = "auth.throttle";
export const MAX_ATTEMPTS = 5;
const BASE_LOCK_MS = 30_000;
const MAX_LOCK_MS = 15 * 60_000;

export interface ThrottleState {
  /** Failed attempts since the last success / lock. */
  fails: number;
  /** Epoch ms until which sign-in is blocked (0 = not locked). */
  lockedUntil: number;
  /** How many locks so far: each one doubles the next lock. */
  locks: number;
}

export const EMPTY_THROTTLE: ThrottleState = { fails: 0, lockedUntil: 0, locks: 0 };

/** Length of the n-th lock (n starts at 0). */
export const lockDuration = (n: number) => Math.min(BASE_LOCK_MS * 2 ** Math.max(n, 0), MAX_LOCK_MS);

/** State after one more failed attempt at time `now`. */
export function registerFailure(s: ThrottleState, now: number): ThrottleState {
  const fails = s.fails + 1;
  if (fails < MAX_ATTEMPTS) return { ...s, fails };
  return { fails: 0, lockedUntil: now + lockDuration(s.locks), locks: s.locks + 1 };
}

/** What the UI shows for a state at time `now`. */
export function throttleStatus(s: ThrottleState, now: number) {
  const locked = s.lockedUntil > now;
  const remainingMs = locked ? s.lockedUntil - now : 0;
  return {
    locked,
    remainingSeconds: Math.ceil(remainingMs / 1000),
    /** 1 → just locked, 0 → unlocked. */
    lockProgress: locked ? remainingMs / lockDuration(s.locks - 1) : 0,
    attemptsLeft: MAX_ATTEMPTS - s.fails,
  };
}

export function loadThrottle(): ThrottleState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? { ...EMPTY_THROTTLE, ...JSON.parse(raw) } : EMPTY_THROTTLE;
  } catch {
    return EMPTY_THROTTLE;
  }
}

export function saveThrottle(s: ThrottleState) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
}
