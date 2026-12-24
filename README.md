<div align="center">

# Pathfinder

**The AI placement coach for engineering students.**<br/>
It finds your skill gaps, builds your roadmap, drills you on code and interviews,<br/>scores your resume, and puts you in front of recruiters.

### [▶ Open the live demo](https://pathfinder-a22q.onrender.com)

[![CI](https://github.com/vinay-alla/pathfinder/actions/workflows/ci.yml/badge.svg)](https://github.com/vinay-alla/pathfinder/actions/workflows/ci.yml)
![React 19](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)
![Express 5](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47A248?logo=mongodb&logoColor=white)
![Playwright](https://img.shields.io/badge/E2E-Playwright-2EAD33)

[Try it](#try-it-in-two-minutes) · [Features](#what-it-does) · [Engineering](#engineering-highlights) · [Architecture](#architecture) · [Real time](#real-time-architecture) · [Run locally](#run-it-locally) · [Docs](#documentation)

![60-second tour: skill gap, roadmap, lesson, coding practice, mock interview, ATS scan, a live application update, college and mentor portals](docs/demo.gif)

</div>

## Why it exists

Placement prep is scattered: one site for coding, another for resumes, a spreadsheet for progress, and nothing that says whether you are ready for the role you want. The people who could help, such as placement cells, mentors and recruiters, rarely see the same picture.

Pathfinder puts it in one place. Students get a single path from "what am I missing?" to "interview scheduled", and each supporter gets a portal built on the same progress data, shared only when the student agrees.

## Try it in two minutes

Open the [live demo](https://pathfinder-a22q.onrender.com/login), choose the role tab and sign in. Every password is `demo1234`.

| Role | Email | Look at this first |
| --- | --- | --- |
| **Student** | `priya@demo.pathfinder.local` | Skill Gap, then solve a problem in Practice in JavaScript or Python |
| **Recruiter** | `recruiter@demo.pathfinder.local` | Ranked candidates, then drag one through the interview pipeline |
| **College** | `college@demo.pathfinder.local` | Cohort readiness and the list of at-risk students |
| **Mentor** | `mentor@demo.pathfinder.local` | A mentee's scores, goals and feedback |

> [!NOTE]
> The demo runs on free hosting, so the first visit after a quiet spell can take a minute or more to wake up. AI features run on Gemini's free tier and fall back to built-in sample responses when the daily limit is reached; the app labels those as samples. The accounts are shared and public, so please don't enter real personal details.

## What it does

| For students | |
| --- | --- |
| **Today's plan** | A short daily list sized to your study time and aimed at your weakest scores, ticked off automatically by what you actually do, with an optional "ready by" date and pace check |
| **Skill Gap and Roadmap** | Readiness for a target role and company from your saved resume, missing skills, and a roadmap built around them where every topic opens as a lesson with a quiz |
| **Practice Lab** | 41 coding problems run in the browser in JavaScript or Python and re-checked on the server before they count, 90+ MCQs, and a tracker for 149 must-do DSA problems |
| **Mock Interview** | HR, technical, behavioral or full-panel rounds, by voice or typing, with a score per answer and adaptive follow-ups. Every answer is saved, so a refresh never loses an interview |
| **Resume and ATS** | Import an existing resume (PDF or text), builder with PDF download, a score out of 100 with points per section, a bullet rewriter, and readiness for 22 companies |
| **Communication Lab** | Timed speeches, group discussions with 4 AI personas, daily vocabulary, and workplace phrases in 12 languages |
| **Project Library** | Project ideas with testable milestones, GitHub import, and a Skill Vault that backs each skill with project evidence |
| **Jobs** | Openings from recruiters on Pathfinder and live listings from other job sites, ranked by how well you fit, with matched and missing skills (one click adds the missing ones to your roadmap). Applications update live from applied to offer |
| **Skill demand** | What employers ask for right now, worked out from the live listings, always with the number of adverts behind it |
| **Coding profiles** | GitHub and Codeforces, synced daily and counted only after you prove the account is yours |
| **Progress** | Weekly score trends, your employability index over time, days practised, and a history where every past review, speech and interview can be read again |

| For everyone else | |
| --- | --- |
| **Recruiters** | Job posts with applicants, candidates ranked by verified scores, job matching, a drag-and-drop pipeline, interview scheduling and talent analytics |
| **Colleges** | Cohort readiness bands, at-risk students and placement outcomes, after an admin verifies the institution |
| **Mentors** | Mentees' progress, written feedback, and goals with due dates |
| **Admins** | Platform stats, anonymous usage counts, the health of every data source with "Refresh now", user management and college verification |

Every module is described in [docs/FEATURES.md](docs/FEATURES.md).

## Screenshots

| | | |
| --- | --- | --- |
| ![Home](docs/screenshots/1-home.png) **Home**: placement journey and live scores | ![Skill gap](docs/screenshots/2-skill-gap.png) **Skill Gap**: readiness for a role and company | ![Lesson](docs/screenshots/3-learn-lesson.png) **Learn**: each roadmap topic becomes a lesson |
| ![Practice](docs/screenshots/4-practice-coding.png) **Practice**: JS/Python graded on hidden and stress tests | ![Mock interview](docs/screenshots/5-mock-interview.png) **Mock Interview**: timed, voice or typed, graded per answer | ![Recruiter pipeline](docs/screenshots/6-recruiter-pipeline.png) **Recruiter Pipeline**: shortlist → interview → hire |
| ![Jobs](docs/screenshots/10-jobs.png) **Jobs**: ranked by fit, missing skills one click from the roadmap | ![Progress](docs/screenshots/11-progress.png) **Progress**: weekly trends and every past session | ![Dark mode](docs/screenshots/12-home-dark.png) **Dark mode**: with today's plan on Home |
| ![College dashboard](docs/screenshots/7-college-dashboard.png) **College Portal**: cohort readiness, placements and at-risk students | ![Mentor view of a mentee](docs/screenshots/8-mentor-mentee.png) **Mentor Portal**: scores, goals with due dates and feedback | ![Mentors & College](docs/screenshots/9-mentors-and-college.png) **Mentors & College**: students choose who sees their progress |
| ![Data sources](docs/screenshots/13-data-sources.png) **Data sources**: when each live feed last worked, and refresh now | | |

## Engineering highlights

- **Swappable LLM provider with validated output.** All 19 AI features go through one `generateJSON()` call. `LLM_PROVIDER` picks Gemini or Claude, and without a key the app runs on built-in samples. Every reply is checked against a schema taken from that feature's sample, and an invalid reply is retried with the exact errors sent back to the model ([details](docs/EVALS.md#2-schema-validation-and-retry-for-every-ai-json-response)).
- **Scoring that is tested, with its limits written down.** The ATS scorer is deterministic, so the same resume always gets the same score. A golden set of 27 resumes checks score bands and rankings. It exposed two faults, strong resumes bunching at 96–100 and the wrong role costing too little, and guided the recalibration that fixed them ([results](docs/EVALS.md#1-ats-scorer-golden-set)).
- **Two sandboxes for student code.** In the browser, code runs in a Web Worker with its own Content-Security-Policy and no DOM access, for instant feedback. An accepted solution is then run again on the server, so a score can't be faked from the browser: JavaScript inside QuickJS (a JavaScript engine compiled to WebAssembly) in a worker thread, Python in a separate process with no files, network, environment or child processes. Both have memory and time limits. The 41 problems share 127 hidden edge cases, and 14 add a stress input that brute force can't finish in time. Every case is checked against a reference solution, in both sandboxes.
- **Tested at three levels, all in CI.**

  | Level | Tests | What they cover |
  | --- | --- | --- |
  | Server | 310 | API, core flows, sessions and CSRF, live updates, streaming, job feeds and their failure modes, both code judges, LLM layer, ATS scorer and error-report scrubbing, against an in-memory MongoDB with no network |
  | Client | 97 | Components, problem bank and code sandbox (Vitest + React Testing Library) |
  | End to end | 77 | The whole path from sign-up to a recruiter's live answer on a desktop and a phone, every page of every portal while slow, failing and empty, a live update across two browsers, a streamed interview reply, job listings with the feeds on and off, and axe-core WCAG 2.1 AA checks in light and dark mode (Playwright) |

- **Privacy is the student's choice.** Students decide whether recruiters can see them (applying to a job shares the profile with that recruiter only), confirm their own college, and can end a mentorship at any time. Recruiters' private notes never reach students or colleges. Anyone can export their data or delete their account.
- **Production basics.** httpOnly session cookies with CSRF protection, Helmet CSP, rate limits, sessions revoked on password change, JSON logs with request ids, error reports with personal details removed, encrypted backups to a private repository that are test-restored, and Google, Apple and GitHub sign-in when configured.

## Architecture

One deployable service: Express serves both the API and the React build, so there is a single URL and nothing to keep in sync.

```mermaid
flowchart TB
  UI["React 19 app<br/>Student, Recruiter, College, Mentor and Admin portals"]
  UI -- "code + tests" --> JS["JavaScript worker<br/>no network, no DOM"]
  UI -- "code + tests" --> PY["Python worker<br/>Pyodide / WebAssembly"]
  UI -- "JSON + session cookie" --> API["Express 5 API<br/>also serves the React build"]
  API --> ATS["ATS scorer<br/>deterministic rules"]
  API --> LLM["generateJSON()<br/>schema check, repair retry"]
  API --> DB[("MongoDB Atlas<br/>embedded locally")]
  LLM --> G["Gemini"]
  LLM --> C["Claude"]
  LLM -. "no key or failure" .-> S["Built-in samples"]
```

## Real-time architecture

```mermaid
flowchart LR
  subgraph Sources
    R["Remotive"]
    A["Arbeitnow"]
    P["GitHub and Codeforces"]
  end
  GA["GitHub Actions schedule"] -- "protected endpoint" --> S["Scheduler<br/>one run at a time"]
  T["Timer while awake"] --> S
  R & A & P -- "8s timeout, retry,<br/>circuit breaker" --> S
  S --> DB[("MongoDB<br/>listings, daily skill demand,<br/>profiles, last run of each feed")]
  DB --> API["Express API<br/>checks who may see what"]
  API -- "JSON" --> UI["React app"]
  API -- "Socket.IO: something changed" --> UI
  L["Gemini or Claude"] -- "text as it is written" --> API
  API -- "SSE stream" --> UI
```

- **Events carry no data.** A socket event only says "your applications changed"; the browser then asks the API, which checks permissions as always. A live connection can't show anyone more than a page load would, and a missed event costs a refresh, not a wrong screen.
- **Text streams, scores don't.** Follow-up questions, code reviews and rewrites appear as they are written. A score is shown only once the whole reply has arrived and passed its schema check.
- **Every source can fail.** If a feed is down, the page keeps the last listings and says when they were updated. With no data, it says so and never fills in numbers.
- **The schedule survives a sleeping server.** The free plan stops the process when nobody visits, so GitHub Actions wakes it and starts each job. A database lock stops two runs overlapping.

### Measured

| | On a laptop | On 0.1 CPU, like the free plan |
| --- | --- | --- |
| A recruiter's click until every open tab of the student hears | 6 ms (100 tabs, 500 connections) | 99 ms (40 tabs, 200 connections) |
| Live listings, requests a second | 5,164 | 90 |
| Jobs ranked for a student, requests a second | 1,525 | 33, up from 9 |
| 60 students opening Jobs together: the last one has their page | 0.13 s | 5.6 s, down from 9.9 s |
| One page of 5,000 ranked candidates | 2.1 ms, down from 1,935 ms | not measured |

Medians, with method and limits in [docs/PERFORMANCE.md](docs/PERFORMANCE.md).

### Data sources

| Source | Used for | Refreshed | Terms |
| --- | --- | --- | --- |
| [Remotive](https://remotive.com) | Remote jobs worldwide | Every 6 hours (Remotive publishes to its API 24 hours late) | Named and linked on every listing, and open to everyone without an account |
| [Arbeitnow](https://www.arbeitnow.com) | Jobs, mostly in Germany | Every 6 hours | Linked on every listing. Free for non-commercial use |
| [GitHub](https://docs.github.com/rest) | Repositories and activity of linked accounts | Daily | Public data through the official API |
| [Codeforces](https://codeforces.com/apiHelp) | Rating and solved problems of linked accounts | Daily | Public data, one request every 2 seconds |

Adzuna, the one source with Indian listings, needs a paid licence for this use, and LeetCode forbids scraping, so neither is used ([why](docs/REALTIME_PLAN.md)).

## Built with

| Layer | Built with |
| --- | --- |
| Client | React 19, React Router 7, Vite 7, Tailwind CSS 4, Socket.IO, Web Workers, Pyodide, Web Speech API |
| Server | Node.js 22, Express 5, Mongoose 9, Socket.IO, QuickJS, Pyodide, pino, JWT, bcrypt, Helmet |
| AI | Gemini or Claude behind one interface, with offline samples as the fallback |
| Quality | Vitest, React Testing Library, node:test, Playwright, ESLint, GitHub Actions |
| Hosting | Render and MongoDB Atlas from [render.yaml](render.yaml), or Docker |

### Design decisions

| Decision | Why | Trade-off |
| --- | --- | --- |
| Run student code in the browser, re-check it on the server | Instant feedback without a judge service; scores can't be faked | Python takes a moment to confirm, because the server loads a whole interpreter for each check |
| Design tokens, not per-component dark styles | Dark mode swaps one set of colour variables, so every page gets it at once | A few surfaces (code editors, the home banner) opt out to stay the same in both themes |
| Score resumes with rules, not AI | Repeatable, explainable and free | It can't judge nuance in the writing |
| Use each sample response as the schema | A feature's sample and its validation can't drift apart | Checks structure and types, not whether the advice is good |
| Embedded MongoDB for development | Clone and run with no accounts or setup | The first run downloads a MongoDB binary |

## Run it locally

You need Node.js 20.19 or later (22.15 or later for Python solutions to be re-checked and scored). No database or API key is required.

```bash
git clone https://github.com/vinay-alla/pathfinder.git
cd pathfinder
npm run install:all
npm run seed --prefix server
```

Then start the server and the client in two terminals:

```bash
npm run server
```

```bash
npm run client
```

Open http://localhost:5173 and use the demo logins above. Local databases also get `admin@demo.pathfinder.local`. To use real AI, copy `server/.env.example` to `server/.env` and set `GEMINI_API_KEY` or `ANTHROPIC_API_KEY`.

Re-running the seed replaces only `@demo.pathfinder.local` accounts. Don't run it against a database with real users ([why](docs/DEPLOYMENT.md#demo-data-optional)).

| Check | Command |
| --- | --- |
| Lint, server tests, client tests and build | `npm run check` |
| Playwright end-to-end flows | `npm run e2e` |
| Load test | `npm run load-test --prefix server` |
| Is the live site set up right? | `node scripts/verify-live-config.js` |
| Interview grader eval (needs an AI key) | `npm run eval:interview` |
| Re-capture the screenshots and GIF | `npm run build --prefix client && npm run screenshots --prefix client` |

## Known limits

- The interview grader marks against a written scale with no randomness, but its consistency has not been measured on a live model yet ([what that takes](docs/EVALS.md#3-mock-interview-grader-consistency)).
- Voice input needs Chrome or Edge. Typing works everywhere.
- The live listings are mostly remote or in Germany. There is no free source for India whose terms allow this use.
- The ATS scorer knows a role only by its keywords, so it can't judge depth or truth.
- Everything runs on one small free server. [PERFORMANCE](docs/PERFORMANCE.md) shows where that stops being enough.

## Documentation

| | |
| --- | --- |
| [Features](docs/FEATURES.md) | Every module in detail, plus the project structure |
| [Evaluations](docs/EVALS.md) | ATS golden set, AI output validation, grader eval and code runner limits |
| [Performance](docs/PERFORMANCE.md) | Load tests of live updates and the jobs endpoints |
| [Deployment](docs/DEPLOYMENT.md) | Render + MongoDB Atlas, Docker, environment variables, backups and security notes |
| [Project status](PROJECT_STATUS.md) | What works, what doesn't, and the open risks |
| [Demo script](docs/DEMO_SCRIPT.md) | A two-minute video, shot by shot |
| [Owner's to-do list](OWNER_TODO.md) | What still needs an account, a key or a decision |
