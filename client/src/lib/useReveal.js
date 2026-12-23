import { useEffect, useRef } from "react";

/**
 * Brings a new result into view when it lands below (or above) the screen, as it does on a phone.
 * Give the returned ref to the element that holds the result. What was there on arrival stays put.
 */
export function useReveal(result) {
  const ref = useRef(null);
  const last = useRef(result);
  useEffect(() => {
    if (last.current === result) return;
    last.current = result;
    const top = ref.current?.getBoundingClientRect().top;
    if (!result || top === undefined || (top >= 0 && top < window.innerHeight * 0.6)) return;
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    ref.current.scrollIntoView?.({ behavior: still ? "auto" : "smooth", block: "start" });
  }, [result]);
  return ref;
}
