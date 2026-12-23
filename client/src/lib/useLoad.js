import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "./api.js";

/**
 * Loads what a page shows: { data, setData, error, reload }.
 * No path means "not yet". `delay` waits for typing to stop. If a refresh fails, the data already on
 * screen stays; an older, slower reply never replaces a newer one.
 */
export function useLoad(path, { delay = 0, onData } = {}) {
  const [state, setState] = useState({ data: null, error: "" });
  const latest = useRef(0);
  const seen = useRef(onData);
  useEffect(() => {
    seen.current = onData;
  });

  const load = useCallback(async () => {
    if (!path) return;
    const mine = ++latest.current;
    try {
      const data = await api(path);
      if (mine !== latest.current) return;
      setState({ data, error: "" });
      seen.current?.(data);
    } catch (e) {
      if (mine === latest.current) setState((s) => ({ ...s, error: e.message }));
    }
  }, [path]);

  useEffect(() => {
    const newest = latest;
    const timer = setTimeout(load, delay);
    return () => {
      clearTimeout(timer);
      newest.current++; // whatever is still on its way is no longer wanted
    };
  }, [load, delay]);

  const setData = useCallback((d) => setState((s) => ({ ...s, data: typeof d === "function" ? d(s.data) : d })), []);
  // Asked for by the person, so the old error goes away while it tries
  const retry = () => {
    setState((s) => ({ ...s, error: "" }));
    return load();
  };
  return { ...state, setData, reload: load, retry };
}
