// Client libraries: the API wrapper (auth header, errors, sign-out on 401) and journey progress.
import { afterEach, describe, expect, test, vi } from "vitest";
import { api, getToken, setToken } from "../src/lib/api.js";
import { buildJourney } from "../src/lib/journey.js";

const reply = (status, body) =>
  Promise.resolve({
    ok: status < 400,
    status,
    json: () => Promise.resolve(body),
  });

describe("api()", () => {
  afterEach(() => vi.unstubAllGlobals());

  test("sends JSON with the bearer token", async () => {
    setToken("abc");
    const fetch = vi.fn(() => reply(200, { ok: 1 }));
    vi.stubGlobal("fetch", fetch);
    expect(await api("/x", { method: "POST", body: { a: 1 } })).toEqual({
      ok: 1,
    });
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe("/api/x");
    expect(init.headers.Authorization).toBe("Bearer abc");
    expect(init.body).toBe('{"a":1}');
  });

  test("a 401 clears the session and announces the sign-out", async () => {
    setToken("expired");
    vi.stubGlobal("fetch", () => reply(401, { error: "Session expired" }));
    const signedOut = vi.fn();
    window.addEventListener("pf:signed-out", signedOut);
    await expect(api("/auth/me")).rejects.toThrow("Session expired");
    expect(getToken()).toBeNull();
    expect(signedOut).toHaveBeenCalledOnce();
  });

  test("a wrong password on login doesn't fire the sign-out event", async () => {
    setToken("t");
    vi.stubGlobal("fetch", () => reply(401, { error: "Invalid email or password" }));
    await expect(api("/auth/login", { method: "POST", body: {} })).rejects.toThrow("Invalid email or password");
    expect(getToken()).toBe("t");
  });

  test("network failures get a friendly message", async () => {
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("Failed to fetch")));
    await expect(api("/x")).rejects.toThrow(/Can't reach the server/);
  });
});

describe("buildJourney", () => {
  const base = {
    metrics: {
      skillReadiness: 0,
      roadmapProgress: 0,
      portfolioScore: 0,
      resumeScore: 0,
      interviewReadiness: 0,
      communicationScore: 0,
    },
    roadmap: { totalStages: 0 },
    counts: { practice: 0, assessments: 0 },
  };

  test("a new student starts at the first milestone", () => {
    const j = buildJourney(base);
    expect(j.steps).toHaveLength(8);
    expect(j.current).toBe(0);
    expect(j.completed).toBe(0);
    expect(j.fill).toBe(0);
  });

  test("progress moves 'you are here' and fills the path partially", () => {
    const j = buildJourney({
      ...base,
      metrics: { ...base.metrics, skillReadiness: 40, roadmapProgress: 25 },
      roadmap: { totalStages: 5 },
    });
    expect(j.steps.map((s) => s.done).slice(0, 3)).toEqual([true, true, false]);
    expect(j.current).toBe(2);
    expect(j.fill).toBeCloseTo((2 + 0.5) / 7);
  });

  test("recruiter statuses drive the final milestone", () => {
    const j = buildJourney(base, [{ status: "shortlisted" }, { status: "interview" }]);
    expect(j.steps.at(-1).progress).toBeCloseTo(0.66);
    expect(buildJourney(base, [{ status: "hired" }]).steps.at(-1).done).toBe(true);
  });
});
