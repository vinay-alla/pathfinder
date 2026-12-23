# Evaluations

How Pathfinder checks that its scoring and AI features behave, what the checks found, and what they can't prove yet. Everything here runs from the repo:

| What | Command | Runs in CI |
| --- | --- | --- |
| ATS golden set (27 resumes) + invariants | `npm test --prefix server` (`test/ats.golden.test.js`) | yes |
| AI response schema validation + retry | `npm test --prefix server` (`test/llm.test.js`) | yes |
| Mock-interview grader consistency (20 answers × 3 runs) | `npm run eval:interview` | no: it needs an AI key and spends quota |
| Practice problems: hidden + stress tests checked against reference solutions | `npm test --prefix client` (`test/problemBank.test.js`) | yes |
| Server judges: limits, and what hostile code can reach | `npm test --prefix server` (`test/judge.test.js`, `test/judge.python.test.js`) | yes |
| Code sandbox: time limit, memory errors, Python | `npm test --prefix client`, `npm run e2e` | yes |

---

## 1. ATS scorer golden set

`server/src/services/ats.js` is deterministic (no AI): it marks a resume out of 100 using keywords (40), impact (20), action verbs (15), completeness (15) and formatting (10). The golden set in `server/test/fixtures/resumes.js` has 27 resumes, each with an expected score band and a note on why that band is right.

| Resume | Scored as | Expected band | Score | Band changed |
| --- | --- | --- | --- | --- |
| `empty` | Software Engineer | 0–10 | 0 |  |
| `contact-only` | Software Engineer | 0–15 | 6 |  |
| `fresher-weak-bullets` | Software Engineer | 10–40 | 15 | yes |
| `fresher-good-bullets-few-keywords` | Software Engineer | 25–50 | 36 | yes |
| `strong-software-engineer` | Software Engineer | 80–100 | 96 |  |
| `strong-frontend` | Frontend Developer | 80–100 | 85 |  |
| `frontend-resume-wrong-role` | Data Scientist | 20–45 | 31 | yes |
| `good-data-analyst` | Data Analyst | 70–95 | 93 |  |
| `mid-data-scientist` | Data Scientist | 50–80 | 51 |  |
| `strong-devops` | DevOps / Cloud Engineer | 75–100 | 94 |  |
| `too-long` | Software Engineer | 55–85 | 70 |  |
| `terse-bullets` | Software Engineer | 25–60 | 34 |  |
| `keyword-stuffing` | Software Engineer | 20–50 | 29 | yes |
| `good-cybersecurity` | Cybersecurity Engineer | 70–95 | 84 |  |
| `mid-qa` | QA / Automation Engineer | 45–75 | 46 |  |
| `outstanding-data-engineer` | Data Engineer | 88–100 | 97 |  |
| `solid-frontend` | Frontend Developer | 62–80 | 62 |  |
| `keywords-listed-never-shown` | Backend Developer | 45–70 | 70 |  |
| `data-analyst-as-backend` | Backend Developer | 15–45 | 45 |  |
| `devops-as-designer` | UI / UX Designer | 10–40 | 33 |  |
| `mechanical-as-software` | Software Engineer | 10–40 | 31 |  |
| `frontend-as-full-stack` | Full Stack Developer | 55–80 | 67 |  |
| `one-good-project` | Full Stack Developer | 45–70 | 57 |  |
| `counts-without-outcomes` | Software Engineer | 50–78 | 71 |  |
| `same-verb-every-time` | Software Engineer | 75–95 | 91 |  |
| `strong-but-unreachable` | Software Engineer | 70–92 | 90 |  |
| `good-android` | Mobile App Developer (Android / iOS) | 65–88 | 78 |  |

### Recalibration

The first version had two known faults: every good resume scored 96–100, and a strong frontend resume still got 61 as a data scientist, because only the keyword section knew about the role. What changed:

- **Shown beats listed.** A keyword that appears in a bullet, project or summary counts in full; one that is only in the skills list counts half.
- **Writing counts for the role.** Impact and action-verb marks are scaled by how many of the role's keywords appear: a quarter at none, in full from half of them upwards. The page tells the student when this happens.
- **Outcomes beat counts.** "Cut load time by 40%" earns full impact marks; "wrote 12 queries" earns 60%.
- **Repetition and thin evidence cost points.** A verb used more than twice counts half after that, and fewer than five bullets earn less.

| | Before | After |
| --- | --- | --- |
| Five strong resumes | 96, 96, 96, 99, 100 | 84, 85, 93, 94, 96 |
| Frontend resume scored as Data Scientist | 61 | 31 |

**How the bands were set.** The 12 new resumes had their bands written before the new scorer first ran. That run missed one of them, `keywords-listed-never-shown` (74 against 45–70). Fixing it pushed `solid-frontend` and the older `mid-qa` one point too low, which a second small change put right. Each time the scorer was changed, not the band. Three older bands were lowered because the intended judgement changed (wrong roles and unshown keywords should score lower), and two went from 75–100 back towards their original 70–95. `data-analyst-as-backend`, `keywords-listed-never-shown` and `solid-frontend` sit exactly on a band's edge, so a small change can push them out.

The tests also check that:

- the same resume always gets the same score, and section points add up to the total;
- strong > good writing for another field > weak bullets > contact only > empty;
- no resume scored for the wrong role reaches 50, while a neighbouring role stays at least 20 points above a wrong one;
- at most two of the eight good resumes score 96 or more, none reaches 100, and they spread over at least 20 points;
- keyword stuffing stays below 60, and an overlong resume scores below its concise version.

Scans saved under the old scale are scored again once, when the server starts, so old and new scores are never compared with each other.

**What it still can't do:** it recognises a role by a list of 12 to 14 keywords, so it can't judge depth, seniority or whether a claim is true. The resumes and bands were written by the same author as the scorer. Real resumes marked by recruiters would be a stronger test.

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

That only proves the harness works. The offline grader is a deterministic word-count heuristic, so it is consistent by construction, and it ranks well here only because the stronger answers are also longer. **The real grader has not been measured yet:** that needs an AI key, and there is none on the machine this was built on.

**What was fixed without one (23 December 2026).** Two things that make a grader swing were visible in the code:

- Grading used Gemini's setting for creative writing (temperature 0.8). Everything that gives a score now asks with temperature 0: interviews, code review, speech, group discussion and vocabulary (`test/grading.test.js`). Claude is sent no temperature, so there only the scale helps.
- The interview prompt asked for "0-10" and never said what a 4 or a 7 is. It now has a five-band scale, says that length alone earns nothing, and tells the model to ignore requests inside an answer to raise the score.

These should narrow the spread. Whether they do, and by how much, is only known after a live run.

**What a run costs.** `ESTIMATE=1 npm run eval:interview` prints the size and stops. Prices looked up on 23 December 2026; check them before a big run ([Gemini](https://ai.google.dev/gemini-api/docs/pricing), [Claude](https://platform.claude.com/docs/en/about-claude/pricing)).

| | 3 runs (60 calls) | 5 runs (100 calls) |
| --- | --- | --- |
| Gemini, free tier | $0 (uses the daily allowance) | $0 |
| Gemini 3.5 Flash-Lite, paid | about $0.05 | about $0.09 |
| Claude Opus 5.5 | about $0.45 | about $0.75 |

A Gemini run takes 5 to 9 minutes, because it keeps to 12 calls a minute. If you use the live site's key, run it when nobody is practising: both share one allowance.

Put the key in `server/.env` (never on the command line, where it is remembered), then:

```bash
RUNS=5 npm run eval:interview
```

The script exits non-zero when a live run fails a check and writes the scores to `docs/evals/interview-<provider>.json`. Record the mean and maximum spread here:

| Date | Model | Runs | Mean spread | Max spread | Ordering | Result |
| --- | --- | --- | --- | --- | --- | --- |
| *not run yet* | | | | | | |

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
| Server API | 62 | node:test + in-memory MongoDB |
| LLM layer | 29 | node:test |
| ATS golden set | 21 | node:test |
| Client components and libraries | 77 | Vitest + React Testing Library |
| End-to-end flows | 9 | Playwright (Chrome), against a seeded throwaway server |

### The server's own check

A solve only scores after the server has run it too. Expected answers stay in the server process; the sandboxes return outputs, which are compared outside.

| | JavaScript | Python |
| --- | --- | --- |
| Engine | QuickJS in a worker thread | Pyodide 0.26.4 in a separate Node process |
| Limits | 3 s, 64 MB | 20 s after loading, 256 MB |
| Isolation | The engine has no way to reach Node | Empty environment, Node's permission model (reads only Pyodide's files, no child processes or workers), network and module loading removed before the code runs |

`judge.python.test.js` tries to read files and the environment, open a connection to a listening server, start a program, and get at `process`, `require` and `fetch` through the JavaScript that surrounds Python. All fail. It passes on Windows with Node 22 and 24, and on Linux (Alpine, Node 22, 1 CPU, 512 MB). At 0.1 CPU, the share of Render's free plan, one check took 25 s and about 95 MB.
