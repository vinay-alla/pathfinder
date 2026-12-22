// The Practice Lab problem bank page: filtering, solving, hidden test redaction and languages.
import { beforeEach, describe, expect, test, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("../src/lib/runCode.js", () => ({
  TIME_LIMIT_MS: { javascript: 4000, python: 10000 },
  preloadPython: vi.fn(),
  runTests: vi.fn(),
}));
vi.mock("../src/lib/api.js", () => ({ api: vi.fn() }));
const { runTests, preloadPython } = await import("../src/lib/runCode.js");
const { api } = await import("../src/lib/api.js");
const { default: ProblemBank } = await import("../src/pages/portal/practice/ProblemBank.jsx");
const { PROBLEMS } = await import("../src/lib/problemBank.js");

const openTwoSum = async () => {
  render(<ProblemBank />);
  await userEvent.click(await screen.findByRole("button", { name: /^Two Sum/ }));
};

describe("ProblemBank", () => {
  beforeEach(() => {
    vi.mocked(runTests).mockReset();
    vi.mocked(api).mockReset();
    api.mockImplementation(async (path, opts) => (path === "/bank" ? { progress: {} } : opts?.method === "POST" ? { verified: true } : { ok: true }));
  });

  test("lists every problem and filters by search and difficulty", async () => {
    render(<ProblemBank />);
    expect(await screen.findByText(`0 / ${PROBLEMS.length}`)).toBeInTheDocument();
    await userEvent.type(screen.getByPlaceholderText("Search problems"), "palin");
    expect(screen.getByRole("button", { name: /Valid Palindrome/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Two Sum/ })).not.toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText("difficulty"), "Hard");
    expect(screen.getByText("No problems match these filters.")).toBeInTheDocument();
  });

  test("shows two examples and counts hidden + stress tests on Submit", async () => {
    await openTwoSum();
    const p = PROBLEMS.find((x) => x.id === "two-sum");
    expect(screen.getAllByText("Input:")).toHaveLength(2);
    expect(
      screen.getByRole("button", {
        name: `Submit (${p.tests.length + p.hidden.length + 1} tests)`,
      }),
    ).toBeInTheDocument();
  });

  test("Run examples sends only the two examples", async () => {
    runTests.mockResolvedValue({ results: [], logs: [] });
    await openTwoSum();
    await userEvent.click(screen.getByRole("button", { name: /Run examples/ }));
    const call = runTests.mock.calls[0][0];
    expect(call.tests).toHaveLength(2);
    expect(call).toMatchObject({ fn: "twoSum", language: "javascript" });
  });

  test("hidden test inputs are never shown, only the kind of failure", async () => {
    runTests.mockResolvedValue({
      logs: [],
      results: [
        {
          input: "[2,7,11,15], 9",
          expected: "[0,1]",
          output: "[0,1]",
          pass: true,
        },
        {
          input: "[-3,4,3,90], 0",
          expected: "[0,2]",
          output: "[1,2]",
          pass: false,
          hidden: true,
          ms: 1,
        },
        {
          input: "Stress test: 100,000 numbers",
          expected: "[99998,99999]",
          output: "Memory limit exceeded (x)",
          pass: false,
          hidden: true,
          ms: 40,
        },
      ],
    });
    await openTwoSum();
    await userEvent.click(screen.getByRole("button", { name: /Submit/ }));
    const status = await screen.findByRole("status");
    expect(within(status).getByText("1 / 3 tests passed")).toBeInTheDocument();
    expect(within(status).getByText("Hidden test")).toBeInTheDocument();
    expect(within(status).getByText("Wrong answer")).toBeInTheDocument();
    expect(within(status).getByText(/Stress test: 100,000 numbers/)).toBeInTheDocument();
    expect(within(status).getByText("Memory limit exceeded (x)")).toBeInTheDocument();
    expect(status).not.toHaveTextContent("[-3,4,3,90]");
  });

  test("an accepted submission is checked by the server and marks the problem solved", async () => {
    runTests.mockResolvedValue({
      logs: [],
      results: [{ input: "x", expected: "1", output: "1", pass: true }],
    });
    await openTwoSum();
    await userEvent.click(screen.getByRole("button", { name: /Submit/ }));
    expect(await screen.findByText("Accepted. All tests passed!")).toBeInTheDocument();
    expect(await screen.findByText(/Our server ran your solution too/)).toBeInTheDocument();
    expect(api).toHaveBeenCalledWith("/bank/two-sum/solve", { method: "POST", body: { language: "javascript", code: expect.any(String) } });
    expect(screen.getByText("Solved · checked")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /All problems/ }));
    expect(screen.getByText(`1 / ${PROBLEMS.length}`)).toBeInTheDocument();
  });

  test("a Python solve waits for the server's check, then shows how it went", async () => {
    runTests.mockResolvedValue({ logs: [], results: [{ input: "x", expected: "1", output: "1", pass: true }] });
    let check = { status: "checking", error: "" };
    api.mockImplementation(async (path, opts) => {
      if (path === "/bank") return { progress: check.status === "checking" ? {} : { "two-sum": { code: {}, solvedAt: null, verified: false, check } } };
      return opts?.method === "POST" ? { verified: false, checking: true } : { ok: true };
    });
    await openTwoSum();
    await userEvent.click(screen.getByRole("radio", { name: "Python" }));
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      await userEvent.setup({ advanceTimers: vi.advanceTimersByTime }).click(screen.getByRole("button", { name: /Submit/ }));
      expect(await screen.findByText(/Our server is running your solution too/)).toBeInTheDocument();
      check = { status: "failed", error: "Our check didn't pass: Wrong answer" };
      await vi.advanceTimersByTimeAsync(5100);
      expect(await screen.findByText("Our check didn't pass: Wrong answer")).toBeInTheDocument();
      expect(screen.queryByText("Solved")).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  test("if the server's check fails, the problem isn't marked solved", async () => {
    runTests.mockResolvedValue({ logs: [], results: [{ input: "x", expected: "1", output: "1", pass: true }] });
    api.mockImplementation(async (path, opts) => {
      if (path === "/bank") return { progress: {} };
      if (opts?.method === "POST") throw new Error("Our check didn't pass: Wrong answer");
      return { ok: true };
    });
    await openTwoSum();
    await userEvent.click(screen.getByRole("button", { name: /Submit/ }));
    expect(await screen.findByText("Our check didn't pass: Wrong answer")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /All problems/ }));
    expect(screen.getByText(`0 / ${PROBLEMS.length}`)).toBeInTheDocument();
  });

  test("progress kept in this browser by older versions is moved to the account once", async () => {
    localStorage.setItem("pf_problem_bank", JSON.stringify({ solved: { "two-sum": 1 }, code: { "two-sum": "function twoSum() {}", "valid-anagram:py": "def is_anagram(s, t): pass" } }));
    render(<ProblemBank />);
    await screen.findByText(`0 / ${PROBLEMS.length}`);
    await vi.waitFor(() => expect(localStorage.getItem("pf_problem_bank")).toBeNull());
    expect(api).toHaveBeenCalledWith("/bank/two-sum/solve", { method: "POST", body: { language: "javascript", code: "function twoSum() {}" } });
    expect(api).toHaveBeenCalledWith("/bank/valid-anagram", { method: "PUT", body: { language: "python", code: "def is_anagram(s, t): pass" } });
  });

  test("switching to Python loads Pyodide, swaps the starter and keeps each language's code", async () => {
    runTests.mockResolvedValue({ results: [], logs: [] });
    await openTwoSum();
    const editor = screen.getByLabelText("Your solution");
    await userEvent.type(editor, "// my js");
    await userEvent.click(screen.getByRole("radio", { name: "Python" }));
    expect(preloadPython).toHaveBeenCalled();
    expect(editor).toHaveValue(PROBLEMS[0].pyStarter);
    expect(screen.getByText("Time limit 10s")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Run examples/ }));
    expect(runTests.mock.calls[0][0]).toMatchObject({
      fn: "two_sum",
      language: "python",
    });
    await userEvent.click(screen.getByRole("radio", { name: "JavaScript" }));
    expect(editor.value).toContain("// my js");
  });
});
