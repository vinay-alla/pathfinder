# Pathfinder

**An AI placement coach for engineering students: it finds your skill gaps, builds the roadmap, drills you on code and interviews, scores your resume, and puts you in front of recruiters.**

**[Live demo: pathfinder-a22q.onrender.com](https://pathfinder-a22q.onrender.com)** (free hosting: the first visit after a quiet spell can take about a minute to wake up)

**Try it with a demo login** (password `demo1234`; pick the matching role tab): student `priya@demo.pathfinder.local`, recruiter `recruiter@demo.pathfinder.local`, college `college@demo.pathfinder.local`, mentor `mentor@demo.pathfinder.local`. These accounts are shared and public, so don't enter real personal details.

[![CI](https://github.com/vinay-alla/pathfinder/actions/workflows/ci.yml/badge.svg)](https://github.com/vinay-alla/pathfinder/actions/workflows/ci.yml)

![60-second tour: skill gap, roadmap, lesson, coding practice, mock interview, ATS scan, college and mentor portals](docs/demo.gif)

| | | |
| --- | --- | --- |
| ![Home](docs/screenshots/1-home.png) **Home**: placement journey and live scores | ![Skill gap](docs/screenshots/2-skill-gap.png) **Skill Gap**: readiness for a role and company | ![Lesson](docs/screenshots/3-learn-lesson.png) **Learn**: each roadmap topic becomes a lesson |
| ![Practice](docs/screenshots/4-practice-coding.png) **Practice**: JS/Python graded on hidden and stress tests | ![Mock interview](docs/screenshots/5-mock-interview.png) **Mock Interview**: timed, voice or typed, graded per answer | ![Recruiter pipeline](docs/screenshots/6-recruiter-pipeline.png) **Recruiter Pipeline**: shortlist → interview → hire |
| ![College dashboard](docs/screenshots/7-college-dashboard.png) **College Portal**: cohort readiness, placements and at-risk students | ![Mentor view of a mentee](docs/screenshots/8-mentor-mentee.png) **Mentor Portal**: scores, goals with due dates and feedback | ![Mentors & College](docs/screenshots/9-mentors-and-college.png) **Mentors & College**: students choose who sees their progress |

## Engineering highlights

- **Swappable LLM provider with validated output.** All 19 AI features go through one `generateJSON()` call. `LLM_PROVIDER` picks Gemini or Claude, and without a key the app runs on built-in samples. Every reply is checked against a schema taken from that feature's sample. Invalid replies are retried once with the exact errors sent back to the model ([details](docs/EVALS.md#2-schema-validation-and-retry-for-every-ai-json-response)).
- **Measured, not assumed.** The ATS scorer has a 15-resume golden set with expected score bands and ranking checks. It found two real limitations, both documented: strong resumes all score 96–100, and scoring against the wrong role costs too little. The interview grader has a consistency eval: 20 answers × 3 runs ([EVALS.md](docs/EVALS.md)).
- **Sandboxed code judge in the browser.** Students' JavaScript or Python (Pyodide/WebAssembly) runs in a Web Worker with its own Content-Security-Policy, so it has no network and no DOM access. Each submission runs 127 hidden edge cases plus stress inputs that brute force can't finish within the time limit, and memory errors are reported as such. Every test case is checked against reference solutions.
- **Tested at three levels, all in CI.** 110 API, LLM and ATS tests run against an in-memory MongoDB. 73 Vitest + React Testing Library tests cover components and the sandbox. 9 Playwright flows run against a freshly seeded server: onboarding → skill gap → roadmap, practice submission, mock interview, resume score, recruiter shortlisting, and the college and mentor portals.
- **Production basics done properly.** One deployable service (Express serves the React build) with Helmet CSP, rate limits, and bcrypt plus JWT revocation on password change. Sign-in covers Google, Apple, GitHub and single-use email links. Students choose whether recruiters can see them, can export their data and can delete their account.

## Architecture

```mermaid
flowchart LR
  subgraph Browser["Browser · React 19 + Vite + Tailwind"]
    UI["Student · Recruiter · Admin portals"]
    JS["JS runner worker<br/>(CSP: no network)"]
    PY["Python runner worker<br/>(Pyodide / WASM)"]
    UI -- "code + tests" --> JS
    UI -- "code + tests" --> PY
  end

  subgraph Server["Node · Express 5 (one service, also serves the build)"]
    API["REST API<br/>auth · dashboard · learn · practice<br/>interview · resume · recruiter · admin"]
    ATS["ATS scorer<br/>(deterministic)"]
    LLM["generateJSON()<br/>schema check · repair retry · fallback"]
    API --> ATS
    API --> LLM
  end

  UI -- "JSON / JWT" --> API
  API --> DB[("MongoDB Atlas<br/>(embedded MongoDB locally)")]
  LLM -- "LLM_PROVIDER" --> G["Gemini"]
  LLM --> C["Claude"]
  LLM -. "no key / failure" .-> S["Built-in sample responses"]
  API -. "OAuth / ID tokens" .-> IDP["Google · Apple · GitHub"]
```

## Run it locally

Requires Node.js 20.19 or later. No database or API key is needed: an embedded MongoDB and sample AI responses are used by default.

```bash
npm run install:all
```

```bash
npm run seed --prefix server
```

Demo logins (password `demo1234`): students such as `priya@demo.pathfinder.local`, plus `recruiter@`, `college@` (verified IIT Hyderabad placement cell, 4 linked students), `mentor@` (2 mentees, 1 pending invitation) and, on a local database only, `admin@demo.pathfinder.local`; pick the matching role tab when signing in. Re-running the seed replaces only `@demo.pathfinder.local` accounts. Don't run it against a database with real users ([why](docs/DEPLOYMENT.md#demo-data-optional)).

```bash
npm run server
```

```bash
npm run client
```

Open http://localhost:5173. To use real AI, copy `server/.env.example` to `server/.env` and set `GEMINI_API_KEY` or `ANTHROPIC_API_KEY`.

| Check | Command |
| --- | --- |
| Lint, server tests, client tests, build (what CI runs) | `npm run check` |
| Playwright end-to-end flows | `npm run e2e` |
| Interview grader eval (needs an AI key) | `npm run eval:interview` |
| Re-capture README screenshots and GIF | `npm run build --prefix client && npm run screenshots --prefix client` |

## More

- [docs/FEATURES.md](docs/FEATURES.md): every module in detail, plus the project structure
- [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md): a 10-minute demo video script covering all five roles
- [docs/EVALS.md](docs/EVALS.md): ATS golden set, AI output validation, interview grader eval, code runner limits
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md): Render + MongoDB Atlas, Docker, environment variables, security notes
