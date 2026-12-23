// Client libraries: the API wrapper (auth header, errors, sign-out on 401) and journey progress.
import { createElement } from "react";
import { act, render, screen } from "@testing-library/react";
import BusyNotice from "../src/components/BusyNotice.jsx";
import { afterEach, describe, expect, test, vi } from "vitest";
import { api, endSession, finishLogout, hasSession } from "../src/lib/api.js";
import { buildJourney } from "../src/lib/journey.js";

const reply = (status, body) =>
  Promise.resolve({
    ok: status < 400,
    status,
    json: () => Promise.resolve(body),
  });

const session = (v) => (document.cookie = `pf_csrf=${v}; path=/`);

describe("api()", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    document.cookie = "pf_csrf=; Max-Age=0; path=/";
  });

  test("sends JSON and repeats the CSRF cookie in a header", async () => {
    session("abc");
    const fetch = vi.fn(() => reply(200, { ok: 1 }));
    vi.stubGlobal("fetch", fetch);
    expect(await api("/x", { method: "POST", body: { a: 1 } })).toEqual({
      ok: 1,
    });
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe("/api/x");
    expect(init.headers["X-CSRF-Token"]).toBe("abc");
    expect(init.headers.Authorization).toBeUndefined();
    expect(init.body).toBe('{"a":1}');
  });

  test("a 401 clears the session and announces the sign-out", async () => {
    session("expired");
    vi.stubGlobal("fetch", () => reply(401, { error: "Session expired" }));
    const signedOut = vi.fn();
    window.addEventListener("pf:signed-out", signedOut);
    await expect(api("/auth/me")).rejects.toThrow("Session expired");
    expect(hasSession()).toBe(false);
    expect(signedOut).toHaveBeenCalledOnce();
  });

  test("a wrong password on login doesn't fire the sign-out event", async () => {
    session("t");
    vi.stubGlobal("fetch", () => reply(401, { error: "Invalid email or password" }));
    await expect(api("/auth/login", { method: "POST", body: {} })).rejects.toThrow("Invalid email or password");
    expect(hasSession()).toBe(true);
  });

  test("a sign-out that can't reach the server is finished on the next visit", async () => {
    session("s1");
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("offline")));
    await endSession();
    expect(hasSession()).toBe(false);
    const fetch = vi.fn(() => reply(200, {}));
    vi.stubGlobal("fetch", fetch);
    await finishLogout();
    expect(fetch.mock.calls[0]).toEqual(["/api/auth/logout", { method: "POST", headers: { "X-CSRF-Token": "s1" } }]);
    await finishLogout();
    expect(fetch).toHaveBeenCalledOnce();
  });

  describe("when the server is full", () => {
    const full = () => Promise.resolve({ ok: false, status: 503, headers: new Headers({ "retry-after": "2" }), json: () => Promise.resolve({ busy: true, error: "The server is busy right now. Please try again in a moment." }) });
    afterEach(() => vi.useRealTimers());

    test("waits, says so once, and tries again", async () => {
      vi.useFakeTimers();
      render(createElement(BusyNotice));
      const fetch = vi.fn(full);
      vi.stubGlobal("fetch", fetch);
      const results = Promise.all([api("/jobs"), api("/other")]);
      await act(() => vi.advanceTimersByTimeAsync(100));
      expect(screen.getByRole("status")).toHaveTextContent("The server is busy. Retrying…");
      expect(fetch).toHaveBeenCalledTimes(2);
      fetch.mockImplementation(() => reply(200, { ok: 1 }));
      await act(() => vi.advanceTimersByTimeAsync(4000));
      expect(await results).toEqual([{ ok: 1 }, { ok: 1 }]);
      expect(screen.getByRole("status")).toBeEmptyDOMElement();
    });
    test("gives up in the end with the server's own words", async () => {
      vi.useFakeTimers();
      const fetch = vi.fn(full);
      vi.stubGlobal("fetch", fetch);
      const result = expect(api("/jobs")).rejects.toThrow("The server is busy right now");
      await vi.advanceTimersByTimeAsync(120_000);
      await result;
      expect(fetch).toHaveBeenCalledTimes(7);
    });
    test("other 503s aren't repeated", async () => {
      const fetch = vi.fn(() => reply(503, { error: "Email isn't set up" }));
      vi.stubGlobal("fetch", fetch);
      await expect(api("/x", { method: "POST" })).rejects.toThrow("Email isn't set up");
      expect(fetch).toHaveBeenCalledOnce();
    });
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
