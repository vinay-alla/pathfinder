import { useEffect, useLayoutEffect, useRef, useState } from "react";

/**
 * Seconds left until `deadline` (a timestamp), ticking 4x a second. Calls `onExpire`
 * once when time runs out. Pass `deadline = null` to pause; it then reports `total`.
 * Deadline-based, so a busy tab or slow render can't make the timer drift.
 */
export function useCountdown(deadline, total, onExpire) {
  const [now, setNow] = useState(() => Date.now());
  const expire = useRef(onExpire);
  useLayoutEffect(() => {
    expire.current = onExpire;
  });

  useEffect(() => {
    if (!deadline) return;
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t >= deadline) {
        clearInterval(id);
        expire.current?.();
      }
    }, 250);
    return () => clearInterval(id);
  }, [deadline]);

  if (!deadline) return total;
  return Math.min(total, Math.max(0, Math.ceil((deadline - now) / 1000)));
}
