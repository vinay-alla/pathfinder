// Error reports to Sentry, only if SENTRY_DSN is set. Reports hold the error and where it happened,
// never who it happened to: no user, headers, cookies, body, query or breadcrumbs, and anything in a
// message that looks personal or secret is masked.
let sentry = null;

const MASKS = [
  [/\b(mongodb(?:\+srv)?|smtps?):\/\/\S+/gi, "$1://[hidden]"],
  [/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, "[email]"],
  [/\beyJ[\w-]+\.[\w-]+\.[\w-]*/g, "[token]"],
  [/\b(Bearer|token|key|password|secret)(["']?\s*[:= ]\s*["']?)[^\s"',}&]+/gi, "$1$2[hidden]"],
  [/([?&][\w-]+=)[^\s&"']+/g, "$1[hidden]"],
  [/\+?\d[\d ()-]{8,}\d/g, "[number]"],
  [/\b[\w-]{32,}\b/g, "[id]"],
];
export const mask = (s) => MASKS.reduce((t, [rx, to]) => t.replace(rx, to), String(s)).slice(0, 1000);

/** Rebuilds a report from only what is safe to send. */
export function scrub(event) {
  return {
    event_id: event.event_id,
    timestamp: event.timestamp,
    platform: event.platform,
    level: event.level,
    release: event.release,
    environment: event.environment,
    sdk: { ...event.sdk, settings: { infer_ip: "never" } }, // otherwise Sentry notes the sender's address
    tags: event.tags && Object.fromEntries(Object.entries(event.tags).map(([k, v]) => [k, mask(v)])),
    ...(event.message && { message: mask(event.message) }),
    ...(event.debug_meta && { debug_meta: event.debug_meta }), // ties a stack to its source map
    exception: event.exception && {
      values: event.exception.values?.map((e) => ({
        type: e.type,
        value: mask(e.value || ""),
        mechanism: e.mechanism && { type: e.mechanism.type, handled: e.mechanism.handled },
        stacktrace: e.stacktrace && { frames: e.stacktrace.frames?.map(({ vars: _vars, ...f }) => f) },
      })),
    },
  };
}

export async function startMonitoring() {
  if (!process.env.SENTRY_DSN) return false;
  const S = await import("@sentry/node");
  S.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.NODE_ENV || "development",
    release: process.env.RENDER_GIT_COMMIT || undefined,
    // Only the parts that catch crashes and read the stack; nothing that watches requests or queries
    defaultIntegrations: false,
    integrations: [S.onUncaughtExceptionIntegration(), S.onUnhandledRejectionIntegration({ mode: "strict" }), S.linkedErrorsIntegration(), S.contextLinesIntegration()],
    maxBreadcrumbs: 0,
    beforeSend: scrub,
  });
  sentry = S;
  return true;
}

export function reportError(err, { message, requestId, ...tags } = {}) {
  if (!sentry) return;
  const simple = Object.fromEntries(Object.entries(tags).filter(([, v]) => ["string", "number"].includes(typeof v)));
  sentry.captureException(err instanceof Error ? err : new Error(String(err)), { tags: { ...simple, ...(message && { what: message }), ...(requestId && { request: requestId }) } });
}
export const flushReports = () => sentry?.flush(2000);

/** Where the browser may send its reports, for the Content-Security-Policy */
export function browserReportOrigin(dsn = process.env.VITE_SENTRY_DSN) {
  try {
    return dsn ? new URL(dsn).origin : null;
  } catch {
    return null;
  }
}
