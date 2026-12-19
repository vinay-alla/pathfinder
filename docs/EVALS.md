# Evaluations

How Pathfinder checks that its scoring and AI features behave, what the checks found, and what they can't prove yet. Everything here runs from the repo:

| What | Command | Runs in CI |
| --- | --- | --- |
| ATS golden set (15 resumes) + invariants | `npm test --prefix server` (`test/ats.golden.test.js`) | yes |
| AI response schema validation + retry | `npm test --prefix server` (`test/llm.test.js`) | yes |
| Mock-interview grader consistency (20 answers × 3 runs) | `npm run eval:interview` | no: it needs an AI key and spends quota |
| Practice problems: hidden + stress tests checked against reference solutions | `npm test --prefix client` (`test/problemBank.test.js`) | yes |
| Code sandbox: time limit, memory errors, Python | `npm test --prefix client`, `npm run e2e` | yes |

---

## 1. ATS scorer golden set

`server/src/services/ats.js` is deterministic (no AI): it marks a resume out of 100 using keywords (35), impact (20), completeness (20), action verbs (15) and formatting (10). The golden set in `server/test/fixtures/resumes.js` has 15 hand-written resumes. Each one has an expected score band, and a note says why that band is right.

| Resume | Scored as | Expected band | Score | Band recalibrated |
| --- | --- | --- | --- | --- |
| `empty` | Software Engineer | 0–10 | 0 |  |
| `contact-only` | Software Engineer | 0–15 | 8 |  |
| `fresher-weak-bullets` | Software Engineer | 10–40 | 18 | yes |
| `fresher-good-bullets-few-keywords` | Software Engineer | 45–70 | 65 |  |
| `strong-software-engineer` | Software Engineer | 80–100 | 100 |  |
| `strong-frontend` | Frontend Developer | 80–100 | 96 |  |
| `frontend-resume-wrong-role` | Data Scientist | 35–65 | 61 |  |
| `good-data-analyst` | Data Analyst | 75–100 | 99 | yes |
| `mid-data-scientist` | Data Scientist | 50–80 | 60 |  |
| `strong-devops` | DevOps / Cloud Engineer | 75–100 | 96 |  |
| `too-long` | Software Engineer | 55–85 | 79 |  |
| `terse-bullets` | Software Engineer | 25–60 | 42 |  |
| `keyword-stuffing` | Software Engineer | 30–60 | 48 |  |
| `good-cybersecurity` | Cybersecurity Engineer | 75–100 | 96 | yes |
| `mid-qa` | QA / Automation Engineer | 45–75 | 54 |  |

**Result: 15/15 resumes land in their band** after three bands were recalibrated. The test file also checks these invariants, all of which pass:

- Determinism: the same resume always gets the same score.
- Ordering: strong > good writing with few keywords > weak bullets > contact only > empty.
- Role sensitivity: scoring a frontend resume as Data Scientist costs at least 30 points.
- Keyword stuffing (a long skills list with no experience) stays below 60.
- An overlong resume scores below the same content kept concise, and its formatting score drops below 40%.
- Adding a measurable result to every bullet raises the impact score.
- Section points always add up to the total, and the weights sum to 100.

**What the golden set found:**

1. **The top end saturates.** Every strong or good resume scored 96–100, so the scorer can't separate "good" from "excellent". Two bands were widened from 70–95 to 75–100 to match the real behaviour. That is a documented limitation, not a fix. A fix would need diminishing returns on keyword coverage, or more signals such as seniority and recency.
2. **Role mismatch is a weak signal.** A strong frontend resume still scores 61 as a Data Scientist resume, because only the 35 keyword points depend on the role. The other 65 points reward good writing, whatever the role. This is acceptable for "is this resume well written", but the Company Readiness view should rely on keyword match, not the headline ATS number, and it already weights keyword match separately.
3. `fresher-weak-bullets` was expected at 20–45 and scored 18. Every bullet fails both the impact check and the action-verb check, so a sub-20 score is defensible. The band was lowered to 10–40.

## 2. Schema validation and retry for every AI JSON response

All AI features call one function, `generateJSON(prompt, fallback)`, in `server/src/services/llm/index.js`:

- **Schema:** each feature's offline sample response (in `prompts.js`, `communication.js`, `projects.js`) doubles as its schema. `schemaFrom()` derives the required keys, types and array item shapes. Keys whose sample value is `null` or `[]` are optional.
- **Validation:** replies are parsed (code fences and stray prose are stripped) and checked against the schema. Numeric strings are coerced (`"87"` becomes `87`), and extra keys are kept.
- **Repair retry:** an invalid reply is retried with the exact validation errors sent back to the model, for example `$.score: expected number` and `missing "feedback"`. `LLM_RETRIES` controls this (default 1).
- **Transient errors:** 429, 5xx and timeouts are retried with backoff. Auth errors and bad requests are not.
- **Fallback:** if the provider keeps failing, the user gets the sample response marked `_mock: true`, and the UI says so.
- **Counters** (calls, ok, retries, invalid, errors, fallbacks) appear in the admin console's service-health panel.

`server/test/llm.test.js` (29 tests) covers:
- provider selection;
- coercion;
- the repair retry, asserting the errors appear in the second prompt;
- fenced and non-JSON replies;
- the fallback;
- retry-on-429 versus no-retry-on-401.

It also checks that **all 19 AI features' samples satisfy their own schema**, so a sample can never be served in a shape the UI can't render.

## 3. Mock-interview grader consistency

`server/evals/interview-consistency.js` sends 20 answers through the real grader (`P.evaluateAnswer` → `generateJSON`) 3 times each. The answers cover 5 questions (HR, Technical, Behavioral; Software Engineer, Data Analyst, Frontend) × 4 quality tiers: a strong STAR-style answer with numbers, a decent one, a weak one, and an off-topic one.

| Check | Pass condition |
| --- | --- |
| Consistency | max score spread across the 3 runs ≤ 2 points (of 10); mean spread ≤ 1 |
| Ordering | for each question and run: strong > decent > weak ≥ off-topic, in ≥ 90% of pairs |
| Validity | no fallbacks to the sample (every reply passed schema validation) |

Results are written to `docs/evals/interview-<provider>.json`.

**Current result (offline samples, no AI key in this environment):** all checks pass:
- spread 0 for every answer;
- ordering 100%;
- tier means 9.0 / 3.2 / 2.0 / 2.0.

That only proves the harness works. The offline grader is a deterministic word-count heuristic, so it is consistent by construction, and it ranks well here only because the stronger answers are also longer. **The real grader has not been measured yet.** To measure it, run the commands below and record the numbers here.

```bash
GEMINI_API_KEY=... npm run eval:interview
```

```bash
LLM_PROVIDER=anthropic ANTHROPIC_API_KEY=... npm run eval:interview
```

The script exits non-zero when a live run fails a check.

## 4. Practice code runner

The Problem Bank runs student code in the browser, in a dedicated Web Worker (`client/public/code-runner.worker.js` for JavaScript, `python-runner.worker.js` for Python). The server sends each worker with its own Content-Security-Policy:
- JavaScript gets `default-src 'none'`, so it has no network and no DOM.
- Python may only load the pinned Pyodide build from the CDN.

**Test data**

| | Count |
| --- | --- |
| Problems | 41 (28 Easy, 12 Medium, 1 Hard) |
| Visible test cases | 148: the first 2 per problem are shown as examples |
| Hidden edge cases | 127, 3–4 per problem: empty inputs, negatives, duplicates, single elements, boundaries |
| Stress tests | 14 problems, e.g. Two Sum on 300,000 numbers, Climbing Stairs n=45, Edit Distance on two 1,000-character strings |

- **Run** executes only the examples. **Submit** runs visible + hidden + stress cases.
- Hidden inputs are never shown in the UI, only "Hidden test" with a pass/fail and the kind of failure ("Wrong answer", an error, or "Memory limit exceeded").
- Every visible, hidden and stress case is checked against an independent reference solution (`client/test/fixtures/problemSolutions.js`) in the Vitest suite. Each stress case finishes in under 40 ms with an efficient solution.

**Limits**

| Limit | JavaScript | Python |
| --- | --- | --- |
| Time | 4 s per run; the page terminates the worker | 10 s per run, counted after Pyodide has loaded; the worker is terminated and reloaded |
| Memory | `RangeError` (huge arrays/strings) and stack overflow are reported as "Memory limit exceeded" | `MemoryError` / `RecursionError` likewise; a run that grows the WebAssembly heap past 512 MB fails and the worker is discarded |
| Output | results truncated at 2,000 chars, 50 log lines | same |

A browser can't enforce a hard heap cap on a worker, so the memory limit is an approximation: engine out-of-memory signals, the WebAssembly heap check, and the time limit, which also ends runaway allocation.

**Measured (Chrome, this machine):**
- A brute-force O(n²) Two Sum passes both examples but hits the time limit on the stress input.
- The hash-map solution is accepted, with the 300k stress case in about 25 ms (JS; brute force takes about 3.6 s on just 100k and roughly 9x that on 300k). Python handled the 100k version in about 45 ms.
- Pyodide loads in about 1.4 s once cached.

These are covered by the Playwright flow `practice: examples, accepted submission with hidden + stress tests, time limit` and by `practice: Python solution runs in Pyodide`.

## Test suite totals

| Suite | Tests | Tool |
| --- | --- | --- |
| Server API | 60 | node:test + in-memory MongoDB |
| LLM layer | 29 | node:test |
| ATS golden set | 21 | node:test |
| Client components and libraries | 73 | Vitest + React Testing Library |
| End-to-end flows | 9 | Playwright (Chrome), against a seeded throwaway server |
