// Shared set-up for API tests: an in-memory database, the real app, and tiny request helpers.
import { after, before } from "node:test";

for (const k of ["GEMINI_API_KEY", "ANTHROPIC_API_KEY", "MONGODB_URI", "SMTP_URL", "GITHUB_TOKEN"]) delete process.env[k];
process.env.LLM_PROVIDER = "none"; // always the built-in sample AI
process.env.JWT_SECRET = "test-secret-that-is-long-enough-for-production-checks";
process.env.RECRUITER_SIGNUP_CODE = "test-code";

const { connectDB, disconnectDB } = await import("../src/db.js");
const { createApp } = await import("../src/app.js");
const { attachRealtime, closeRealtime } = await import("../src/realtime.js");

let base;
/**
 * Starts the app for a test file. Pass the file's own set-up here rather than in a second top-level
 * before(): node:test starts top-level hooks at once, so a second one would race the server.
 */
export function startApi(setup) {
  let server;
  before(async () => {
    await connectDB({ ephemeral: true });
    server = createApp({ rateLimits: false }).listen(0);
    await attachRealtime(server);
    base = `http://127.0.0.1:${server.address().port}/api`;
    await setup?.();
  });
  after(async () => {
    await closeRealtime();
    server?.close();
    await disconnectDB();
  });
}
export const apiUrl = () => base;

const { csrfFor } = await import("../src/services/session.js");
/** What a signed-in browser sends. `token` is the value of the session cookie. */
export const sessionHeaders = (token) => (token ? { Cookie: `pf_session=${token}`, "X-CSRF-Token": csrfFor(token) } : {});
/** The session cookie a reply set, if any */
export const sessionFrom = (res) => /pf_session=([^;]+)/.exec(res.headers.getSetCookie().join("\n"))?.[1];

const call = async (method, path, body, token) => {
  const res = await fetch(base + path, {
    method,
    headers: { "Content-Type": "application/json", ...sessionHeaders(token) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const reply = await res.json().catch(() => null);
  const session = sessionFrom(res);
  return { status: res.status, body: session ? { ...reply, token: session } : reply };
};
export const get = (p, token) => call("GET", p, undefined, token);
export const post = (p, body, token) => call("POST", p, body, token);
export const put = (p, body, token) => call("PUT", p, body, token);
export const patch = (p, body, token) => call("PATCH", p, body, token);
export const del = (p, body, token) => call("DELETE", p, body, token);

export const PASSWORD = "Passw0rd!";
export async function signUp(name, extra = {}) {
  const email = extra.email || `${name.toLowerCase().replace(/\W+/g, ".")}@test.dev`;
  const r = await post("/auth/register", { name, email, password: PASSWORD, ...(extra.role === "recruiter" && { signupCode: "test-code" }), ...extra });
  if (r.status !== 201) throw new Error(`sign-up failed: ${JSON.stringify(r.body)}`);
  return { token: r.body.token, id: r.body.user._id, email, user: r.body.user };
}
