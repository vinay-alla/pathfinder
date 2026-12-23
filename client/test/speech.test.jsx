// Voice input shared by interviews, speeches and discussions, and the shuffle shared by the quizzes.
import { beforeEach, describe, expect, test, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { shuffle } from "../src/lib/shuffle.js";

const made = [];
class FakeRecognition {
  constructor() {
    made.push(this);
    this.start = vi.fn();
    this.stop = vi.fn();
    this.abort = vi.fn();
  }
  hear(text, isFinal = true) {
    this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: text }], { isFinal })] });
  }
}
window.webkitSpeechRecognition = FakeRecognition;
const { useSpeechInput } = await import("../src/lib/useSpeechInput.js");

describe("voice input", () => {
  beforeEach(() => (made.length = 0));
  const begin = () => {
    const heard = [];
    const hook = renderHook(() => useSpeechInput((t) => heard.push(t)));
    act(() => void hook.result.current.start());
    return { heard, hook, mic: made[0] };
  };
  test("finished phrases are passed on, unfinished ones only shown", () => {
    const { heard, hook, mic } = begin();
    act(() => mic.hear("we were", false));
    expect(hook.result.current.interim).toBe("we were");
    act(() => mic.hear(" we were late "));
    expect(heard).toEqual(["we were late"]);
  });
  test("keeps listening through a pause until it's stopped", () => {
    const { hook, mic } = begin();
    act(() => mic.onend());
    expect(mic.start).toHaveBeenCalledTimes(2);
    act(() => hook.result.current.stop());
    act(() => mic.onend());
    expect(mic.start).toHaveBeenCalledTimes(2);
    expect(hook.result.current.listening).toBe(false);
  });
  test("after cancel, a late phrase can't land in the next answer", () => {
    const { heard, hook, mic } = begin();
    act(() => hook.result.current.cancel());
    act(() => mic.hear("too late"));
    expect(heard).toEqual([]);
    expect(mic.abort).toHaveBeenCalled();
  });
});

test("shuffle keeps every item, leaves the original alone and favours no position", () => {
  const list = [1, 2, 3, 4];
  const firsts = { 1: 0, 2: 0, 3: 0, 4: 0 };
  for (let i = 0; i < 4000; i++) {
    const s = shuffle(list);
    expect([...s].sort()).toEqual(list);
    firsts[s[0]]++;
  }
  expect(list).toEqual([1, 2, 3, 4]);
  for (const n of Object.values(firsts)) expect(Math.abs(n - 1000)).toBeLessThan(200);
});
