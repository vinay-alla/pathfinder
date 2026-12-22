import { useEffect } from "react";
import { useLocation } from "react-router-dom";

const optedOut = () => navigator.globalPrivacyControl || navigator.doNotTrack === "1";

/** Counts page views on our own server, as daily totals per page. No cookie, no id. */
export function useCountViews() {
  const { pathname } = useLocation();
  useEffect(() => {
    if (optedOut()) return;
    fetch("/api/usage/view", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ path: pathname }) }).catch(() => {});
  }, [pathname]);
}
