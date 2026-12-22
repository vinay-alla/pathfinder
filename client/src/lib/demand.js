import { useCallback, useEffect, useState } from "react";
import { api } from "./api.js";
import { useLive } from "./realtime.js";

/** What employers ask for in a role right now. null while loading; { available: false } if unknown. */
export function useDemand(role) {
  const [d, setD] = useState(null);
  const load = useCallback(
    () =>
      api(`/market/demand?role=${encodeURIComponent(role || "")}`)
        .then(setD)
        .catch(() => setD({ available: false })),
    [role]
  );
  useEffect(() => {
    load();
  }, [load]);
  useLive("market", load);
  return d;
}

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** The most wanted skill named in a title such as "REST APIs with Express" */
export const demandIn = (demand, title) =>
  demand?.available ? demand.skills.find((s) => new RegExp(`(?<![\\w+#])${escape(s.skill.replace(/\.js$/, ""))}(?:\\.?js)?s?(?![\\w+#])`, "i").test(title)) || null : null;

export const basis = (d) =>
  `${d.listings} adverts from ${d.sources.map((s) => s.name).join(" and ")}, last ${d.days} days, ${new Date(d.updatedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`;
