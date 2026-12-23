# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Pathfinder is a placement-preparation platform with student, recruiter, college, mentor and admin portals. `client/` is React 19 + Vite + Tailwind 4, `server/` is Express 5 + Mongoose 9. Both are ESM JavaScript with separate `package.json` files; the root one only holds scripts.

## Commands

```bash
npm run install:all                    # both packages
npm run server                         # API on :5000 (embedded MongoDB in server/.data if MONGODB_URI is unset)
npm run client                         # Vite on :5173, proxies /api to :5000
npm run seed --prefix server           # demo data; stop the server first (embedded DB allows one process)
npm run check                          # lint, server tests, client tests, client build
npm run load-test --prefix server      # API and live-update load test (docs/PERFORMANCE.md)
npm run e2e                            # builds the client, then Playwright (PW_CHANNEL=chrome uses installed Chrome)

# a single test
cd server && node --test test/flows.test.js
cd server && node --test --test-name-pattern "resume import" test/flows.test.js
cd client && npx vitest run test/lib.test.js
cd client && npx playwright test e2e/flows.spec.js -g "jobs"     # needs `npm run build` first
cd client && npx playwright test states --fully-parallel --shard=1/2   # every page slow, failing and empty (long)
```

Playwright starts `server/scripts/e2e-server.js` on port 5055 (`E2E_PORT` changes it, so suites can run side by side) (in-memory DB, seeded, offline AI) and refuses to reuse a running one.

A push to `main` redeploys the live site on Render. One service serves both the API and `client/dist`.

## Architecture

**Everything scored is scored on the server.** Quizzes and interviews are stored with their answers (`Quiz`, `Interview`) and graded there; accepted code is re-run in a sandbox (`services/judge.js`: JavaScript in a worker thread, Python in a locked-down process, checked after the reply). `services/metrics.js` turns a user's `activities` into metrics and the employability index, and every portal uses it, so all sides see the same number. An activity saved without a `score` never counts: that is how sample AI results are kept out.

**Student scores are also stored** as `user.card` (`services/candidates.js`), which recruiter lists rank and page on in the database. `save()` rebuilds it; after a direct `updateOne` that affects a score, call `refreshCard(id)`. If the scoring formula changes, raise `CARD_VERSION` (and `ATS_VERSION` for the resume score) so start-up recalculates old ones.

**Sessions are cookies** (`services/session.js`): an httpOnly `pf_session` plus a readable `pf_csrf` that must come back as `X-CSRF-Token` on anything but GET. Tests use `sessionHeaders(token)` from the harness.

**AI goes through `services/llm/index.js`.** `generateJSON(prompt, fallback)` validates the reply against a schema derived from `fallback()`'s shape, retries once with the errors, and otherwise returns the sample with `_mock: true`. Prompts and their samples live together in `services/prompts.js`. Callers must surface `mock` and must not score it. Anything that gives a score passes `GRADING` (no randomness).

**Shared, remembered data goes through `services/cache.js`** (memory, or Redis when `REDIS_URL` is set). Anything cached is keyed by a stamp; code that changes the data must `bump()` it. Heavy routes take a turn (`middleware/limited.js`) and answer 503 with `busy: true` when the wait is too long; the client's `api()` retries those by itself. Recruiter analytics reads stored totals (`services/talent.js`), not every student.

**Pages load data with `useLoad(path)`** (`client/src/lib/useLoad.js`) and show `Waiting`, `Loading` or `ErrorNote onRetry` from `ui.jsx`. A new page belongs in the lists in `e2e/states.spec.js`, which checks it slow, failing, empty, and in both themes.

**Two worlds.** Demo logins are public, so accounts at `@demo.pathfinder.local` may only ever meet each other. Any query that shows one user to another needs `sameWorld(user)`; anything that could lock others out of a shared account needs `blockDemo` (`services/demo.js`).

**Who sees a student.** Recruiters: students with `openToRecruiters`, or who applied to them (`visibleTo` in `routes/recruiter.js`). Colleges and mentors: only through a link the student agreed to. Recruiter notes never leave the recruiter portal.

**The user document is the student's record** (roadmap with cached lessons, resume, activities, daily plan). New private or bulky fields must be removed in `User.toPublic()`, and new per-user collections added to `services/accounts.js` (deletion), the export in `routes/account.js`, and `seed.js`.

**Days are India time by default.** Use `services/day.js` (`APP_TIMEZONE`), never `toISOString().slice(0, 10)`.

**Logging:** use `log` and `logError` (`services/log.js`), not `console`. `logError` also reports to Sentry, so use it only for things to fix, and never put personal data in a message. New pages or features that should be counted go in the lists in `services/usage.js`.

**Problem bank** lives in the client; `server/src/data/problems.json` is generated from it by `client/scripts/export-problems.mjs`, and a test fails if they drift.

**Styling** is token-based (`client/src/index.css`): `ink` is spruce green, `aqua` is trail-marker yellow, and `navy`/`brand` alias `ink`. Dark mode mirrors each colour scale, so `bg-x-50 text-x-700` pairs work in both themes with no `dark:` variants; `.theme-fixed` opts a subtree out. The axe checks in `e2e/a11y.spec.js` enforce contrast in both.

## Testing notes

- Server test files use `startApi(setup)` from `test/harness.js`. Put file-level set-up in that callback, not in a second top-level `before()`: node:test starts those concurrently.
- Tests must not touch the network. `LLM_PROVIDER=none` is forced; mock `fetch` for anything external.
