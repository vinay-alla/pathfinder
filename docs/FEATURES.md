# Pathfinder: full feature list

The [README](../README.md) is the short version. This is everything that ships today.

## Modules

| Module | What it does |
| --- | --- |
| Landing + onboarding | Hero page, then a 6-step wizard: 24 interest domains in 5 groups with descriptions; level; 28 target roles and 50+ dream companies (searchable, or type your own) with an expected package range (LPA); daily study window (from/to time and days, giving hours per day and week); then sign-up |
| Auth | Email/password with an httpOnly session cookie, CSRF protection and role selection (student, recruiter, college, mentor, admin), plus Continue with Google, Apple or GitHub (verified ID tokens / OAuth, accounts linked by verified email) and single-use 15-minute email sign-in links on both sign-in and sign-up. Onboarding answers carry over to social sign-ups; passwordless accounts can add a password in Settings |
| Home Hub | Greeting with the employability index, **Today's plan** (up to 5 tasks sized to the study window, picked from the weakest scores, the next roadmap lesson, resume and project milestones; ticked automatically from that day's activity; rest days get one small task; optional "ready by" date with an on-track / behind pace check), placement journey, learning streak, roadmap progress, metrics, badges, recent activity. New students get a one-time welcome |
| Skill Gap | Target role and dream company, using the resume saved in ATS Resume (or pasted text) and the student's interests, giving readiness, missing skills, industry demand and the next best action |
| Roadmap | AI 5-stage roadmap by role, level and hours that covers every high-priority missing skill from the skill gap. Tick topics to track progress; target date is estimated. Jobs can add their missing skills as an extra stage |
| Learn Module | Each roadmap stage becomes a module and each topic a lesson, so lesson progress and roadmap progress are the same data. AI-written lessons (overview, sections, key takeaways, code example, common mistakes, practice task, 3-question quiz), generated once and cached; pass the quiz (60%+) or mark complete; "continue where you left off"; module progress and time estimates; synced module cards on Home. Regenerating the roadmap keeps progress for topics with the same name |
| Practice Lab | **Problem Bank**: 41 coding problems solvable in **JavaScript or Python** (CPython via Pyodide/WebAssembly). Code runs in a sandboxed Web Worker with no DOM or network; Run executes the 2 examples, Submit adds hidden edge cases (3-4 per problem) and, for 14 problems, a large stress input that brute force can't finish within the time limit (4 s JS, 10 s Python). Out-of-memory signals are reported as "Memory limit exceeded". Filters, hints, and code and progress saved to the account per language. An accepted solution is run again on the server before it counts towards the coding score (Easy 70, Medium 85, Hard 100, once per problem): JavaScript in QuickJS (WebAssembly, worker thread, 64 MB / 3 s limits) before the reply, Python in Pyodide (separate process with no environment, files or network, 256 MB / 20 s limits) just after it, with the result pushed to the page. **Topic Quiz**: 90+ MCQs across DSA, algorithms, JavaScript, Python, Java, SQL, OS, DBMS, networks, OOP and aptitude with instant explanations. Plus AI coding challenges with an AI code reviewer and a timed AI MCQ test |
| Project Library | AI recommendation engine (stack, language, domain, difficulty, keywords → 4 distinct ideas with features, suggested structure and 7-9 testable milestones); project library with difficulty filter; milestone checklists; repo/demo links and notes; save progress evidence or submit a completed project (all milestones + repo link required); add a project to your resume with starter bullets and skills. **Catalog** of 22 ready-made projects across stacks and domains; **GitHub** tab to link your username, browse public repos and import them as projects; per-project git quick start (create, push, branch per milestone). **Skill Vault**: skills backed by project evidence, "verified" once the project is submitted; recruiters see verified skills, repo links and a Portfolio score |
| Communication Lab | 2-minute speech practice (AI or built-in topics with 3 structure hints, timer, live mic transcription, typed fallback) scored on fluency, confidence, vocabulary, clarity and pace (WPM) with strengths/weaknesses/tips; GD simulator with 4 AI personas holding different views, voice or typed turns, and a participation/relevance/argument/engagement/communication evaluation; daily 5-word vocabulary with pronunciation, sentence check and quiz; **Language Studio** for 12 languages (workplace English, Hindi, Telugu, Tamil, Kannada, Malayalam, Bengali, Marathi, French, German, Spanish, Japanese) with native script, pronunciation guide, listen/slow playback, a speak-and-score pronunciation check and a quiz; progress saved to the account; progress analytics (trend chart per metric, table view, averages, GD history). Feeds a Communication score into the dashboard and recruiter view |
| ATS Resume | Import an existing resume: a PDF is read in the browser (pdf.js), or text is pasted, then sorted into sections by AI or, without a key, by built-in rules; the student reviews the result and either fills in what's missing or replaces everything. Resume builder with live preview, auto-save and PDF download. Resume marked out of 100 with a grade (A+ to E) and points per section (keywords 40, impact 20, verbs 15, completeness 15, formatting 10; keywords only listed and never shown in use count half, and writing counts for less when it is about another role), keyword match by role or pasted job description, one-click add of missing skills, AI bullet rewriter. **Company Readiness**: pick one of 22 companies (or your own) for a readiness score out of 100 from resume match on that company's keywords, DSA progress, mock interviews and communication, projects and CGPA, with eligibility filters, hiring rounds, typical fresher package and a fix list |
| DSA Practice | 149 must-do interview problems in 17 patterns linked to LeetCode; To do / Attempted / Solved status, bookmarks and notes saved to the account; topic and difficulty progress; filters and a random-unsolved picker. Solved count feeds Company Readiness |
| Recruiter portal | For `recruiter` / `admin` accounts. Smart candidate ranking (employability, role match, ATS, coding, communication), stored per student, indexed and paged in the database, with search and filters by status, college and skill; candidate list in pages of 24; job postings (type, pay, description, close or reopen) with applicant counts, an "only students who applied" filter, the applicant's note on their card and profile, and a bell for new applicants; AI-recommended matches; shortlist, schedule interview and reject; drag-and-drop interview pipeline; candidate profile with verified scores, resume, private notes and history; talent analytics (funnel, score averages, score bands, top skills, campus distribution) |
| College portal | For `college` accounts (placement cells). An admin verifies the account and its institution name first. Students opt in by confirming their college under **Mentors & College** (suggested from their resume school, never inferred). Cohort dashboard: readiness bands, module progress, ATS / communication / roadmap averages, at-risk students (inactive 14+ days, low employability or ATS, roadmap not started) and placement outcomes from recruiter pipelines (shortlisted / interview / hired, company and stage only, never recruiter notes). Placement cells can remove wrongly linked students. |
| Mentor portal | For `mentor` accounts. Students invite a mentor by email (the mentor accepts), or an admin assigns one from the Admin Console. Mentors see active mentees' scores, roadmap, resume, projects and speaking sessions, write feedback on the resume, projects or speech sessions, and set goals with due dates. Students see the feedback and goals (and get notified), tick goals off, and can end a mentorship at any time. |
| Student notifications | Students see recruiter updates (shortlisted, interview scheduled with date and mode, selected, closed) in a header bell with unread count and an "Your opportunities" panel on Home. Recruiters' private notes are never shown, and editing notes doesn't trigger a notification. The same bell shows mentor updates: invitations accepted or assigned, new feedback and new goals |
| Live job listings | Technology jobs from Remotive and Arbeitnow, collected every 6 hours: cleaned, matched to a target role, skills extracted, the same opening listed once, removed after 30 days. They sit beside recruiter jobs on Jobs with a source badge and the same match score, filters for source, place, remote, date and language, and an "updated ... ago" line; applying opens the original site. The same listings are on a public page (`/live-jobs`), since Remotive does not allow them behind a sign-up. A student gets at most one alert a day when new listings match by 70% or more (senior titles are left out), and can switch it off. If a source fails, the last listings stay, marked older |
| Market pulse | Every night the live listings are counted into skill demand per target role, with top employers and places. An advert repeated for several cities counts once. Home, Skill Gap and the college dashboard chart it; missing skills and roadmap topics carry a chip such as "Demand: High ↑ 12% this week"; skill-gap priorities and new roadmaps take it into account. A role needs 10 adverts for its own figures (otherwise all technology jobs are used, and it says so), a weekly change needs 5 mentions in both weeks, and every figure states its sources, sample size and age |
| Coding profiles | Students can link GitHub and Codeforces (official APIs, refreshed daily or on request every 10 minutes) and add a LeetCode link. Numbers count only once the student proves the account is theirs: by GitHub sign-in, or a one-time code in the public profile. A proven Codeforces account can raise the coding score (40% weight, never lowers it); GitHub adds up to 20 portfolio points. Recruiters see proven profiles of students who chose to be visible. LeetCode is never read, because its terms forbid it. Unlink in Settings; included in the data export |
| Scheduled jobs | `POST /api/internal/jobs/:name` with the `x-internal-cron-token` header, called by GitHub Actions. While awake, the server also runs anything overdue. A lock stops double runs |
| Admin operations | **Usage**: page views and feature use as daily totals, by page, feature and kind of account, with demo accounts left out unless asked for. **Data sources**: every feed's last run, item counts, failures and the source's own limit, plus "Refresh now". Error reports to Sentry with personal details removed, JSON logs with request ids, and nightly encrypted backups that are test-restored and kept in a private repository. Reports and backups are set up in [DEPLOYMENT](DEPLOYMENT.md) |
| Streaming AI | Interview follow-ups, the AI code review, the resume rewriter and group-discussion replies appear as they are written (server-sent events from Gemini or Claude), with a typing cursor and a Stop button. It is one AI call: the reply is still checked against its schema, and the score is saved and shown only after the whole reply passes. Stopping cancels the call and saves nothing. If the AI fails or the quota runs out, the labelled sample appears instead |
| Live updates | Socket.IO on the same server and port as the API (`/api/socket`), signed in with the session cookie. Events only say that something changed, and the page refetches through the normal permission-checked API: new applicant, stage change, interview scheduled, mentor feedback and goals, college approval. All of a person's open tabs update together, reconnecting is automatic and catches up on anything missed, and notifications fall back to a check every minute. Changing a password or suspending an account cuts its live connections |
| Account | Light, dark or match-device theme in the sidebar. Settings (profile, recruiter visibility (also switchable on the resume page), company name for recruiters, password change, data export, account deletion) and a forgot-password flow by email |
| Admin console | Platform stats (users by role, weekly active, 30-day sign-ups chart, project completion, service health for database, AI and email) and user management: search, role changes, suspend/restore, delete with typed confirmation, verify college accounts and assign mentors to students |
| AI Mock Interview | HR, Technical, Behavioral or Full Panel rounds. Voice answers (Chrome/Edge; voice input everywhere needs Chrome or Edge and mic permission), text-to-speech questions, per-answer scoring, adaptive follow-ups. Each answer and its feedback is saved as it is graded, so an interview survives a refresh; past interviews can be continued, reviewed or deleted |
| Jobs | Open jobs from recruiters, ranked by fit (skills 60%, employability 30%, target role 10%) with matched and missing skills, search, type filter and paging. Apply with a note (needs a resume, 30 a day), withdraw, and follow each application through applied, shortlisted, interview (with date and mode) and offer. "Add missing skills to my roadmap" turns a job's gaps into lessons. Matching new jobs show in the notification bell |
| Progress | Weekly average per track (coding, quizzes, interviews, speaking, resume) for 12 weeks, employability index over time (one point a day), days practised, and a paged history; AI code reviews, speeches and group discussions open with the full feedback, interviews open their review |

Also included: an installable web app manifest with icons, social link previews (Open Graph image), per-page browser titles, a skip-to-content link, keyboard-accessible dialogs and menus with focus trapping, and a visible focus ring.

## Project structure

```
server/src
  index.js            startup: env checks, DB connection, graceful shutdown
  app.js              Express app: security headers, rate limits, routes, serves client/dist
  realtime.js         Socket.IO server, rooms and notifyUser()
  routes/account.js   settings, password change, notifications, data export, account deletion
  routes/admin.js     admin stats and user management
  services/mailer.js  SMTP email (console fallback in development)
  create-user.js      CLI to create admin/recruiter accounts
  db.js               Mongo connection (embedded fallback)
  models/User.js      user, profile, roadmap, activities
  routes/auth.js      register, login, me, profile
  routes/ai.js        skill-gap, roadmap, practice, interview
  routes/dashboard.js metrics, streak, badges
  routes/resume.js    resume save, ATS score, bullet rewrite
  routes/recruiter.js candidates, pipeline, jobs, analytics
  routes/jobs.js      the student side of jobs: browse, match, apply, withdraw
  routes/progress.js  today's plan, target date, weekly trends, history
  routes/bank.js      Problem Bank progress and server-checked solves
  services/judge.js   runs JavaScript in QuickJS (judge.worker.js) and Python in Pyodide (judge.python.mjs); data/problems.json is exported from the client
  services/log.js, monitoring.js, health.js  logs, Sentry, /api/health
  services/usage.js, sources.js  admin usage counts and data sources
  services/session.js cookies, CSRF tokens
  services/candidates.js  stored student summaries, ranked and paged by the database
  services/plan.js, matching.js  daily plan rules and job fit
  services/resumeParse.js  rule-based resume reader (the AI's fallback)
  models/Activity.js  older activity, moved off the user record past 1,000 entries
  models/Application.js, Attempt.js, BankProgress.js  applications, saved practice sessions, problem progress
  models/Job.js, Pipeline.js  recruiter jobs and per-candidate hiring status
  services/metrics.js scores shared by student dashboard and recruiter portal
  routes/college.js, mentor.js, network.js  college and mentor portals, and the student side of both
  models/Mentorship.js, Goal.js, Feedback.js  mentor links, goals and written feedback
  services/accounts.js        deletes a user's data everywhere
  routes/communication.js     speech, GD, vocabulary, progress
  routes/projects.js          recommendations, library, milestones, evidence, Skill Vault
  routes/learn.js             modules from the roadmap, lessons, quizzes, completion
  services/projects.js        recommendation prompt + built-in project templates
  models/Project.js           a student's project and its milestones
  services/communication.js   speech metrics, personas, topic/word banks, prompts
  seed.js             demo data
  services/ats.js     deterministic ATS scoring + role keywords
  services/llm/       provider interface (Gemini | Anthropic | offline samples), schema validation + repair retry
  services/prompts.js all prompts + sample data (each sample also defines the response schema)
server/test           API tests, LLM layer tests, ATS golden set (fixtures/resumes.js)
server/evals          interview grader consistency eval
server/scripts/e2e-server.js  throwaway seeded server for Playwright
client/src
  pages/              Landing, Onboarding, Login, Settings, NotFound
  pages/portal/       Home, SkillGap, Roadmap, Practice, Interview, Resume
  pages/portal/resume Builder, ResumePreview, AtsInsights, Rewriter
  pages/recruiter/    Dashboard, Pipeline, CandidateProfile, Analytics
  pages/college/      Dashboard, Students, StudentDetail
  pages/mentor/       Dashboard, MenteeDetail
  pages/portal/Mentoring.jsx  Mentors & College (student side)
  pages/portal/communication  SpeechPractice, GdSimulator, Vocabulary, Progress
  pages/portal/projects       Recommend, ProjectDetail, SkillVault
  pages/portal/Learn.jsx, learn/Lesson.jsx   module overview and lesson view
  lib/useSpeechInput.js       browser speech-to-text hook
  components/         PortalLayout, Modal (accessible dialog), NotificationBell, ErrorBoundary, editorial visuals, ui helpers
  lib/                api client, auth, roles, countdown + speech hooks, notifications
  pages/admin/        AdminConsole, Usage, Sources
  pages/PasswordReset.jsx  forgot / reset password
client/public         icons, manifest, Open Graph image, robots.txt, code-runner + python-runner workers
client/test           Vitest + React Testing Library (components, problem bank, sandbox worker)
client/e2e            Playwright flows and the README screenshot/GIF capture script
docs/PERFORMANCE.md        load-test results (server/scripts/load-test.js)
scripts/backup.sh, restore.sh, backup-store.mjs  encrypted backups in a private repository
scripts/verify-live-config.js  is the live site set up right? pass, fail or not set
.github/workflows/backup.yml  nightly backup with a test restore
.github/workflows/ci.yml  lint + unit tests + build + Playwright on every push
Dockerfile, render.yaml  deployment
```
