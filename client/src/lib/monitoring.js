// Browser error reports to Sentry, only when the site is built with VITE_SENTRY_DSN. The library is
// loaded separately, so it costs nothing when it's off. Like the server's (services/monitoring.js),
// a report holds the error and the code position, never who it happened to.
const DSN = import.meta.env.VITE_SENTRY_DSN;
let sentry = null;

const MASKS = [
  [/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, "[email]"],
  [/([?&#][\w-]+=)[^\s&"']+/g, "$1[hidden]"],
  [/\+?\d[\d ()-]{8,}\d/g, "[number]"],
  [/\b[\w-]{32,}\b/g, "[id]"],
];
export const mask = (s) => MASKS.reduce((t, [rx, to]) => t.replace(rx, to), String(s)).slice(0, 500);

// A frame of the page itself is named after the page's address, which can hold a sign-in token
const frame = ({ vars: _vars, abs_path: _path, ...f }) => ({ ...f, ...(f.filename && { filename: String(f.filename).replace(/[?#].*$/, "") }) });

export function scrub(event) {
  const { event_id, timestamp, platform, level, release, environment, sdk, debug_meta } = event;
  return {
    ...{ event_id, timestamp, platform, level, release, environment, debug_meta },
    sdk: { ...sdk, settings: { infer_ip: "never" } }, // otherwise Sentry notes the visitor's address
    ...(event.message && { message: mask(event.message) }),
    exception: event.exception && {
      values: event.exception.values?.map((e) => ({ type: e.type, value: mask(e.value || ""), mechanism: e.mechanism && { type: e.mechanism.type, handled: e.mechanism.handled }, stacktrace: e.stacktrace && { frames: e.stacktrace.frames?.map(frame) } })),
    },
  };
}

export async function startMonitoring() {
  if (!DSN) return;
  try {
    const S = await import("@sentry/react");
    S.init({
      dsn: DSN,
      environment: import.meta.env.MODE,
      defaultIntegrations: false,
      integrations: [S.globalHandlersIntegration(), S.linkedErrorsIntegration(), S.dedupeIntegration()],
      maxBreadcrumbs: 0,
      beforeSend: scrub,
    });
    sentry = S;
  } catch {
    // Reports are a help to us, never a reason for the page to break
  }
}
export const reportError = (error) => sentry?.captureException(error);
