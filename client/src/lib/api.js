import { MAX_TRIES, waitForServer } from "./busy.js";

// The session lives in a cookie scripts can't read. A second, readable cookie says that there is one,
// and is repeated in a header on every request, which other sites can't do.
const csrfToken = () => /(?:^|; )pf_csrf=([^;]+)/.exec(document.cookie)?.[1] || "";
export const hasSession = () => Boolean(csrfToken());
const forgetSession = () => (document.cookie = "pf_csrf=; Max-Age=0; path=/");

const LOGOUT_LATER = "pf_logout";
const store = (fn) => {
  try {
    return fn(localStorage);
  } catch {
    return null; // storage can be blocked
  }
};
store((s) => s.removeItem("pf_token")); // older versions kept the session here

/** Signs out. Only the server can remove the session cookie, so if it can't be reached, that's done on the next visit. */
export async function endSession() {
  store((s) => s.setItem(LOGOUT_LATER, csrfToken()));
  const headers = { "X-CSRF-Token": csrfToken() };
  forgetSession();
  const res = await fetch("/api/auth/logout", { method: "POST", headers }).catch(() => null);
  if (res?.ok) store((s) => s.removeItem(LOGOUT_LATER));
}
/** Finishes a sign-out that couldn't reach the server last time. */
export async function finishLogout() {
  const token = store((s) => s.getItem(LOGOUT_LATER));
  if (!token) return;
  if (hasSession()) return store((s) => s.removeItem(LOGOUT_LATER)); // signed in again since
  const res = await fetch("/api/auth/logout", { method: "POST", headers: { "X-CSRF-Token": token } }).catch(() => null);
  if (res) store((s) => s.removeItem(LOGOUT_LATER));
}

/** Sends a request and turns every failure into an Error worth showing. Resolves to the Response. */
export async function request(path, options = {}) {
  for (let tries = 0; ; tries++) {
    const res = await send(path, options);
    if (res.ok) return res;
    const data = await res.json().catch(() => ({}));
    // The server was too full to start on this request at all, so it's safe to send any kind again
    if (res.status === 503 && data.busy && tries < MAX_TRIES) {
      await waitForServer(res, tries, options.signal);
      continue;
    }
    // An expired or revoked session anywhere signs the user out (handled in AuthProvider)
    if (res.status === 401 && csrfToken() && !path.startsWith("/auth/login")) {
      forgetSession();
      window.dispatchEvent(new Event("pf:signed-out"));
    }
    throw new Error(data.error || `Request failed (${res.status})`);
  }
}

async function send(path, { method = "GET", body, keepalive, signal, accept }) {
  const token = csrfToken();
  try {
    return await fetch(`/api${path}`, {
      method,
      // Lets a small save finish while the page closes (browsers cap these at 64 KB)
      ...(keepalive && JSON.stringify(body || "").length < 60_000 && { keepalive }),
      headers: {
        "Content-Type": "application/json",
        ...(accept && { Accept: accept }),
        ...(token && { "X-CSRF-Token": token }),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (e) {
    if (signal?.aborted) throw e;
    throw new Error("Can't reach the server. Check your connection and try again.");
  }
}

export const api = async (path, options) => (await request(path, options)).json().catch(() => ({}));

export const post = (path, body) => api(path, { method: "POST", body });
