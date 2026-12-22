const TOKEN_KEY = "pf_token";

// localStorage can throw in private mode or with storage blocked
export const getToken = () => {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
};
export const setToken = (t) => {
  try {
    if (t) localStorage.setItem(TOKEN_KEY, t);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* session-only fallback: the user just has to sign in again next time */
  }
};

/** Sends a request and turns every failure into an Error worth showing. Resolves to the Response. */
export async function request(path, { method = "GET", body, keepalive, signal, accept } = {}) {
  const token = getToken();
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      // Lets a small save finish while the page closes (browsers cap these at 64 KB)
      ...(keepalive && JSON.stringify(body || "").length < 60_000 && { keepalive }),
      headers: {
        "Content-Type": "application/json",
        ...(accept && { Accept: accept }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (e) {
    if (signal?.aborted) throw e;
    throw new Error("Can't reach the server. Check your connection and try again.");
  }
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    // An expired or revoked session anywhere signs the user out (handled in AuthProvider)
    if (res.status === 401 && token && !path.startsWith("/auth/login")) {
      setToken(null);
      window.dispatchEvent(new Event("pf:signed-out"));
    }
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return res;
}

export const api = async (path, options) => (await request(path, options)).json().catch(() => ({}));

export const post = (path, body) => api(path, { method: "POST", body });
