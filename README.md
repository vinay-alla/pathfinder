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

[Try it](#try-it-in-two-minutes) · [Features](#what-it-does) · [Engineering](#engineering-highlights) · [Architecture](#architecture) · [Run locally](#run-it-locally) · [Docs](#documentation)

![60-second tour: skill gap, roadmap, lesson, coding practice, mock interview, ATS scan, college and mentor portals](docs/demo.gif)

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
> The demo runs on free hosting, so the first visit after a quiet spell can take about a minute to wake up. AI features run on Gemini's free tier and fall back to built-in sample responses when the daily limit is reached; the app labels those as samples. The accounts are shared and public, so please don't enter real personal details.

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
| **Jobs** | Openings ranked by how well you fit, with matched and missing skills (one click adds the missing ones to your roadmap), applications you can follow from applied to offer |
| **Progress** | Weekly score trends, your employability index over time, days practised, and a history where every past review, speech and interview can be read again |

| For everyone else | |
| --- | --- |
| **Recruiters** | Job posts with applicants, candidates ranked by verified scores, job matching, a drag-and-drop pipeline, interview scheduling and talent analytics |
| **Colleges** | Cohort readiness bands, at-risk students and placement outcomes, after an admin verifies the institution |
| **Mentors** | Mentees' progress, written feedback, and goals with due dates |
| **Admins** | Platform stats, service health, user management and college verification |

Every module is described in [docs/FEATURES.md](docs/FEATURES.md).

## Screenshots

| | | |
| --- | --- | --- |
| ![Home](docs/screenshots/1-home.png) **Home**: placement journey and live scores | ![Skill gap](docs/screenshots/2-skill-gap.png) **Skill Gap**: readiness for a role and company | ![Lesson](docs/screenshots/3-learn-lesson.png) **Learn**: each roadmap topic becomes a lesson |
| ![Practice](docs/screenshots/4-practice-coding.png) **Practice**: JS/Python graded on hidden and stress tests | ![Mock interview](docs/screenshots/5-mock-interview.png) **Mock Interview**: timed, voice or typed, graded per answer | ![Recruiter pipeline](docs/screenshots/6-recruiter-pipeline.png) **Recruiter Pipeline**: shortlist → interview → hire |
| ![Jobs](docs/screenshots/10-jobs.png) **Jobs**: ranked by fit, missing skills one click from the roadmap | ![Progress](docs/screenshots/11-progress.png) **Progress**: weekly trends and every past session | ![Dark mode](docs/screenshots/12-home-dark.png) **Dark mode**: with today's plan on Home |
| ![College dashboard](docs/screenshots/7-college-dashboard.png) **College Portal**: cohort readiness, placements and at-risk students | ![Mentor view of a mentee](docs/screenshots/8-mentor-mentee.png) **Mentor Portal**: scores, goals with due dates and feedback | ![Mentors & College](docs/screenshots/9-mentors-and-college.png) **Mentors & College**: students choose who sees their progress |

## Engineering highlights

- **Swappable LLM provider with validated output.** All 19 AI features go through one `generateJSON()` call. `LLM_PROVIDER` picks Gemini or Claude, and without a key the app runs on built-in samples. Every reply is checked against a schema taken from that feature's sample, and an invalid reply is retried with the exact errors sent back to the model ([details](docs/EVALS.md#2-schema-validation-and-retry-for-every-ai-json-response)).
- **Scoring that is tested, with its limits written down.** The ATS scorer is deterministic, so the same resume always gets the same score. A 15-resume golden set checks score bands and rankings, and it exposed two real limitations: strong resumes all score 96–100, and applying for the wrong role costs too little ([results](docs/EVALS.md#1-ats-scorer-golden-set)).
- **Two sandboxes for student code.** In the browser, code runs in a Web Worker with its own Content-Security-Policy and no DOM access, for instant feedback. An accepted JavaScript solution is then run again on the server inside QuickJS (a JavaScript engine compiled to WebAssembly) in a worker thread with memory, stack and time limits, so a score can't be faked from the browser. The 41 problems share 127 hidden edge cases, and 14 add a stress input that brute force can't finish in time. Every case is checked against a reference solution, in both sandboxes.
- **Tested at three levels, all in CI.**

  | Level | Tests | What they cover |
  | --- | --- | --- |
  | Server | 164 | API, the five core flows, resume import, daily plan rules, job matching, server code judge, LLM layer and ATS scorer, against an in-memory MongoDB |
  | Client | 82 | Components, problem bank and code sandbox (Vitest + React Testing Library) |
  | End to end | 15 | 11 user journeys (onboarding to roadmap, coding in both languages, mock interview including resuming after a refresh, resume, applying to a job, recruiter, college, mentor and admin) plus axe-core WCAG 2.1 AA checks of the main screens in light and dark mode (Playwright) |

- **Privacy is the student's choice.** Students decide whether recruiters can see them (applying to a job shares the profile with that recruiter only), confirm their own college, and can end a mentorship at any time. Recruiters' private notes never reach students or colleges. Anyone can export their data or delete their account.
- **Production basics.** Helmet CSP, rate limits, bcrypt, sessions revoked on password change, single-use reset and sign-in links, and Google, Apple and GitHub sign-in when configured.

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

| Layer | Built with |
| --- | --- |
| Client | React 19, React Router 7, Vite 7, Tailwind CSS 4, Web Workers, Pyodide, Web Speech API |
| Server | Node.js, Express 5, Mongoose 9, JWT, bcrypt, Helmet |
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

You need Node.js 20.19 or later. No database or API key is required.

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
| Interview grader eval (needs an AI key) | `npm run eval:interview` |
| Re-capture the screenshots and GIF | `npm run build --prefix client && npm run screenshots --prefix client` |

## Known limits

- The interview grader's consistency eval (20 answers × 3 runs) is built, but so far it has only run on the offline samples, not a live model.
- Voice input needs Chrome or Edge. Typing works everywhere.
- The ATS scorer separates weak from strong resumes well, but not good from excellent.

## Documentation

| | |
| --- | --- |
| [Features](docs/FEATURES.md) | Every module in detail, plus the project structure |
| [Evaluations](docs/EVALS.md) | ATS golden set, AI output validation, grader eval and code runner limits |
| [Deployment](docs/DEPLOYMENT.md) | Render + MongoDB Atlas, Docker, environment variables and security notes |
| [Demo script](docs/DEMO_SCRIPT.md) | A 10-minute walkthrough covering all five roles |
