// The hook every page loads its data with.
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { useLoad } from "../src/lib/useLoad.js";

afterEach(() => vi.unstubAllGlobals());
const reply = (status, body) => ({ ok: status < 400, status, headers: new Headers(), json: async () => body });

test("shows an error, and another try clears it", async () => {
  const fetch = vi.fn(async () => reply(500, { error: "Broken" }));
  vi.stubGlobal("fetch", fetch);
  const { result } = renderHook(() => useLoad("/x"));
  await waitFor(() => expect(result.current.error).toBe("Broken"));
  fetch.mockImplementation(async () => reply(200, { n: 1 }));
  await act(() => result.current.retry());
  expect(result.current).toMatchObject({ data: { n: 1 }, error: "" });
});

test("a slow reply to an old question never replaces the newer answer", async () => {
  const answers = {};
  vi.stubGlobal("fetch", (url) => new Promise((r) => (answers[url] = (n) => r(reply(200, { n })))));
  const { result, rerender } = renderHook(({ q }) => useLoad(`/x?q=${q}`), { initialProps: { q: "a" } });
  await waitFor(() => expect(answers["/api/x?q=a"]).toBeDefined());
  rerender({ q: "ab" });
  await waitFor(() => expect(answers["/api/x?q=ab"]).toBeDefined());
  await act(async () => answers["/api/x?q=ab"]("new"));
  await act(async () => answers["/api/x?q=a"]("old"));
  expect(result.current.data).toEqual({ n: "new" });
});

test("a failed refresh keeps what's on screen", async () => {
  const fetch = vi.fn(async () => reply(200, { n: 1 }));
  vi.stubGlobal("fetch", fetch);
  const { result } = renderHook(() => useLoad("/x"));
  await waitFor(() => expect(result.current.data).toEqual({ n: 1 }));
  fetch.mockImplementation(async () => reply(500, { error: "Broken" }));
  await act(() => result.current.reload());
  expect(result.current).toMatchObject({ data: { n: 1 }, error: "Broken" });
});

test("asks for nothing without a path", async () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  renderHook(() => useLoad(false));
  await new Promise((r) => setTimeout(r, 20));
  expect(fetch).not.toHaveBeenCalled();
});
