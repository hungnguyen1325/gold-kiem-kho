import { useCallback, useEffect, useState } from "react";
import { EMPTY_THROTTLE, loadThrottle, registerFailure, saveThrottle, throttleStatus, type ThrottleState } from "./throttle";

/** React binding for lib/throttle: persisted state plus a ticking clock while locked. */
export default function useLoginThrottle() {
  const [state, setState] = useState<ThrottleState>(loadThrottle);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => saveThrottle(state), [state]);

  // Tick while locked so the countdown updates.
  useEffect(() => {
    if (state.lockedUntil <= Date.now()) return;
    const until = state.lockedUntil;
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t >= until) clearInterval(id);
    }, 250);
    return () => clearInterval(id);
  }, [state.lockedUntil]);

  const recordFailure = useCallback(() => {
    const t = Date.now();
    setState((s) => registerFailure(s, t));
    setNow(t);
  }, []);

  const recordSuccess = useCallback(() => setState(EMPTY_THROTTLE), []);

  return { ...throttleStatus(state, now), recordFailure, recordSuccess };
}
