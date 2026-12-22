// One careful way to call outside services: an 8s timeout, a few retries with growing pauses, and
// a circuit breaker that leaves a failing service alone for a while.
const TIMEOUT = 8000;
const FAILURES_TO_OPEN = 3;
const OPEN_FOR = 10 * 60_000;

const breakers = new Map(); // service -> { failures, openUntil }
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export class ServiceError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.status = status;
  }
}

/**
 * GETs JSON. Throws ServiceError; the caller shows "unavailable" or older data.
 * @param {string} service  name shared by calls that should fail together, e.g. "remotive"
 */
export async function getJSON(service, url, { headers, retries = 2, timeout = TIMEOUT, pause = 500 } = {}) {
  const b = breakers.get(service) || { failures: 0, openUntil: 0 };
  breakers.set(service, b);
  if (b.openUntil > Date.now()) throw new ServiceError(`${service} is failing, so it's being left alone until ${new Date(b.openUntil).toISOString()}`);

  let error;
  for (let attempt = 0; attempt <= retries; attempt++) {
    if (attempt) await wait(pause * 2 ** (attempt - 1) * (1 + Math.random() / 4));
    try {
      const res = await fetch(url, { headers: { Accept: "application/json", "User-Agent": "Mozilla/5.0 (compatible; json-client)", ...headers }, signal: AbortSignal.timeout(timeout) });
      if (res.ok) {
        const data = await res.json();
        b.failures = 0;
        return data;
      }
      error = new ServiceError(`${service} answered ${res.status}`, res.status);
      // "Not found" and "not allowed" are answers, not outages: asking again won't change them
      if (res.status < 500 && res.status !== 429) {
        if ([400, 404, 422].includes(res.status)) b.failures = 0;
        else b.failures++;
        break;
      }
      if (res.status === 429) {
        b.failures = FAILURES_TO_OPEN; // over the limit: stop at once
        break;
      }
    } catch (e) {
      error = new ServiceError(e.name === "TimeoutError" ? `${service} took longer than ${timeout / 1000}s` : `${service} couldn't be reached`);
    }
    b.failures++;
  }
  if (b.failures >= FAILURES_TO_OPEN) {
    b.openUntil = Date.now() + OPEN_FOR;
    b.failures = 0;
  }
  throw error;
}

/** For the admin page: whether a service is being left alone, and until when */
export function serviceState(service) {
  const until = breakers.get(service)?.openUntil || 0;
  return { pausedUntil: until > Date.now() ? new Date(until) : null };
}

export const resetBreakers = () => breakers.clear();
