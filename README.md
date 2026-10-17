# Pathfinder: AI Employability OS

An AI placement-readiness platform for students: skill gap analysis, personalized roadmaps, a coding and MCQ practice lab, and AI mock interviews.

**Stack:** React 19 + Vite + Tailwind v4 (client) · Express 5 + MongoDB/Mongoose + JWT (server) · Google Gemini (AI)

## Getting started

Requirements: Node.js 20 or later.

```bash
npm run install:all
```

1. Copy `server/.env.example` to `server/.env`.
2. Get a free Gemini key at https://aistudio.google.com/apikey and set `GEMINI_API_KEY`.
   Without a key, the app runs on built-in sample AI responses.
3. MongoDB: leave `MONGODB_URI` empty to use an embedded local database, saved in `server/.data`.
   The first run downloads MongoDB, which is about 600 MB. Set `MONGODB_URI` to a MongoDB Atlas URL for deployment.

Optional: load demo data (10 students with resumes and scores, plus a recruiter account).
Stop the server first if you're using the embedded database:

```bash
npm run seed --prefix server
```

Demo logins (password `demo1234`): `recruiter@demo.pathfinder.local` (choose the Recruiter role) and students such as `priya@demo.pathfinder.local`.
Don't run the seed against your production database.
Re-running the seed replaces only `@demo.pathfinder.local` accounts.

Run the backend and frontend in two terminals:

```bash
npm run server   # http://localhost:5000
npm run client   # http://localhost:5173
```

Run the automated API tests (uses a throwaway in-memory database):

```bash
npm test
```

## Deploying

Pathfinder deploys as **one web service**: in production the Express server also serves the built React app, so there's no separate frontend host and no CORS setup.

You need:
- A **MongoDB Atlas** cluster (the free M0 tier is enough). Create a database user, allow network access from anywhere (`0.0.0.0/0`) or your host's IPs, and copy the `mongodb+srv://...` connection string.
- Optionally a **Gemini API key**. Without one, the app uses its built-in sample AI responses.

### Option A: Render (no Docker needed)

1. Push this folder to a GitHub repository.
2. In Render, choose **New → Blueprint** and select the repo. `render.yaml` configures everything.
3. Fill in `MONGODB_URI` (and optionally `GEMINI_API_KEY`, `RECRUITER_SIGNUP_CODE`). `JWT_SECRET` is generated for you.
4. Deploy. Render runs `npm run build`, then `npm start`, and checks `/api/health`.

The same commands work on Railway, Fly.io, Heroku-style hosts and plain VPSs:

```bash
npm run build
```

```bash
NODE_ENV=production npm start
```

### Option B: Docker

```bash
docker build -t pathfinder .
```

```bash
docker run -p 5000:5000 -e NODE_ENV=production -e MONGODB_URI="mongodb+srv://..." -e JWT_SECRET="<48+ random chars>" pathfinder
```

### Production environment variables

| Variable | Required | Notes |
| --- | --- | --- |
| `NODE_ENV` | yes | `production`. The server refuses to start without `JWT_SECRET` and `MONGODB_URI` |
| `MONGODB_URI` | yes | MongoDB Atlas connection string |
| `JWT_SECRET` | yes | Random string of 32+ characters |
| `PORT` | no | Set automatically by most hosts (default 5000) |
| `GEMINI_API_KEY` | no | Enables real AI; otherwise sample responses |
| `GEMINI_MODEL` | no | Default `gemini-2.5-flash` |
| `RECRUITER_SIGNUP_CODE` | no | If set, recruiters can self-register with this code. If empty, recruiter sign-up is closed |
| `CLIENT_ORIGIN` | no | Only if you host the frontend on a different domain |

### First admin / recruiter accounts

Admins can't sign up from the website. Create them (or recruiters) from your machine, pointing at the production database:

```bash
MONGODB_URI="mongodb+srv://..." npm run create-user --prefix server -- --role admin --email you@company.com --name "Your Name" --password "S3curePassw0rd"
```

### Security & privacy built in

- Passwords hashed with bcrypt (8+ characters, letters and numbers); sessions are JWTs that expire after 7 days and are revoked on password change.
- Rate limits on sign-in/sign-up (30 per 15 min) and AI endpoints (40 per min), plus security headers (Helmet, strict Content Security Policy).
- Students choose at sign-up whether recruiters can see them, and can change it in **Settings**, where they can also change their password, download their data, or delete their account.
- Recruiters only see students who opted in; admin accounts can't be self-created.

## Features (MVP)

| Module | What it does |
| --- | --- |
| Landing + onboarding | Hero page, then a 6-step wizard (interests, level, goal, study hours), then sign-up |
| Auth | Email/password with JWT and role selection (student, recruiter, college, mentor, admin) |
| Home Hub | Greeting, learning streak, roadmap progress, employability metrics, badges, recent activity |
| Skill Gap | Target role and dream company (plus optional resume text), giving readiness, missing skills, industry demand and the next best action |
| Roadmap | AI 5-stage roadmap by role, level and hours. Tick topics to track progress; target date is estimated |
| Learn Module | Each roadmap stage becomes a module and each topic a lesson, so lesson progress and roadmap progress are the same data. AI-written lessons (overview, sections, key takeaways, code example, common mistakes, practice task, 3-question quiz), generated once and cached; pass the quiz (60%+) or mark complete; "continue where you left off"; module progress and time estimates; synced module cards on Home. Regenerating the roadmap keeps progress for topics with the same name |
| Practice Lab | AI coding challenges with hints and an AI code reviewer, plus a timed MCQ test with explanations |
| Project Library | AI recommendation engine (stack, language, domain, difficulty, keywords → 4 distinct ideas with features, suggested structure and 7-9 testable milestones); project library with difficulty filter; milestone checklists; repo/demo links and notes; save progress evidence or submit a completed project (all milestones + repo link required); add a project to your resume with starter bullets and skills. **Skill Vault**: skills backed by project evidence, "verified" once the project is submitted; recruiters see verified skills, repo links and a Portfolio score |
| Communication Lab | 2-minute speech practice (AI or built-in topics with 3 structure hints, timer, live mic transcription, typed fallback) scored on fluency, confidence, vocabulary, clarity and pace (WPM) with strengths/weaknesses/tips; GD simulator with 4 AI personas holding different views, voice or typed turns, and a participation/relevance/argument/engagement/communication evaluation; daily 5-word vocabulary with pronunciation, sentence check and quiz; progress analytics (trend chart per metric, table view, averages, GD history). Feeds a Communication score into the dashboard and recruiter view |
| ATS Resume | Resume builder with live preview, auto-save and PDF download. Rule-based ATS score (keywords, impact, action verbs, completeness, formatting), keyword match by role or pasted job description, one-click add of missing skills, AI bullet rewriter |
| Recruiter portal | For `recruiter` / `admin` accounts. Smart candidate ranking (employability, role match, ATS, coding, communication) with search and filters by status, college and skill; job postings with required skills and AI-recommended matches; shortlist, schedule interview and reject; drag-and-drop interview pipeline; candidate profile with verified scores, resume, private notes and history; talent analytics (funnel, score averages, score bands, top skills, campus distribution) |
| AI Mock Interview | HR, Technical, Behavioral or Full Panel rounds. Voice answers (Chrome/Edge; voice input everywhere needs Chrome or Edge and mic permission), text-to-speech questions, per-answer scoring, adaptive follow-ups |

Not built yet: College and Mentor portals (those roles see the student portal for now).

## Project structure

```
server/src
  index.js            startup: env checks, DB connection, graceful shutdown
  app.js              Express app: security headers, rate limits, routes, serves client/dist
  routes/account.js   settings, password change, data export, account deletion
  create-user.js      CLI to create admin/recruiter accounts
  db.js               Mongo connection (embedded fallback)
  models/User.js      user, profile, roadmap, activities
  routes/auth.js      register, login, me, profile
  routes/ai.js        skill-gap, roadmap, practice, interview
  routes/dashboard.js metrics, streak, badges
  routes/resume.js    resume save, ATS score, bullet rewrite
  routes/recruiter.js candidates, pipeline, jobs, analytics
  models/Job.js, Pipeline.js  recruiter jobs and per-candidate hiring status
  services/metrics.js scores shared by student dashboard and recruiter portal
  routes/communication.js     speech, GD, vocabulary, progress
  routes/projects.js          recommendations, library, milestones, evidence, Skill Vault
  routes/learn.js             modules from the roadmap, lessons, quizzes, completion
  services/projects.js        recommendation prompt + built-in project templates
  models/Project.js           a student's project and its milestones
  services/communication.js   speech metrics, personas, topic/word banks, prompts
  seed.js             demo data
  services/ats.js     deterministic ATS scoring + role keywords
  services/gemini.js  Gemini REST wrapper with sample fallback
  services/prompts.js all prompts + sample data
server/test/api.test.js  end-to-end API tests
client/src
  pages/              Landing, Onboarding, Login, Settings, NotFound
  pages/portal/       Home, SkillGap, Roadmap, Practice, Interview, Resume
  pages/portal/resume Builder, ResumePreview, AtsInsights, Rewriter
  pages/recruiter/    Dashboard, Pipeline, CandidateProfile, Analytics
  pages/portal/communication  SpeechPractice, GdSimulator, Vocabulary, Progress
  pages/portal/projects       Recommend, ProjectDetail, SkillVault
  pages/portal/Learn.jsx, learn/Lesson.jsx   module overview and lesson view
  lib/useSpeechInput.js       browser speech-to-text hook
  components/         PortalLayout (sidebar), ErrorBoundary, ui helpers
Dockerfile, render.yaml  deployment
```
