# Pathfinder: project status

Updated 24 December 2026. What is left needs your accounts or a decision: see [OWNER_TODO.md](OWNER_TODO.md).

**What is live.** `main` at commit `347279a`, deployed on 24 December (India time). The files it serves are identical to a build of that commit. Afterwards its health check answered with the database, live updates, AI and job feeds working, the public pages and live listings loaded without console errors, and the sign-in page showed Google and GitHub. Signed-in pages were not checked on the live site: that is the first item in [OWNER_TODO.md](OWNER_TODO.md).

**What is not live.** A second try and a plain message when Python can't be downloaded, a fix that stops the sign-in form jumping while Google's button loads, three more page checks, an update to the load-test tool and these documents, on the branch `finish-pathfinder-2`.

**What Pathfinder is for.** A student picks a target role, finds out what they are missing, learns and practises it, and builds evidence that recruiters, colleges and mentors can trust.

**How this was checked.** 310 server tests, 99 client tests and 78 Playwright tests through the built app, lint and build, a load test ([docs/PERFORMANCE.md](docs/PERFORMANCE.md)), and full backups and restores between two real MongoDB servers (3,034 documents on 23 December, 3,501 on 24 December, identical afterwards). The Playwright tests include the whole path from sign-up to a recruiter's live answer at desktop and phone size, every page of all five portals while slow, failing and empty in light and dark mode, and axe-core accessibility checks (WCAG 2.1 AA). The job sites' real replies were checked by hand once; the tests use recorded shapes.

---

## 1. Tech stack and running it locally

| Part | What is used |
| --- | --- |
| Frontend | React 19, Vite 7, Tailwind CSS 4 (design tokens, light and dark themes), React Router. Student code runs in browser workers (JavaScript, and Python through Pyodide loaded from a CDN) |
| Backend | Node 20.19+, Express 5, Mongoose 9, Helmet, rate limiting. Accepted solutions are re-run on the server: JavaScript in QuickJS in a worker thread, Python in a locked-down process. Socket.IO for live updates |
| Database | MongoDB. Atlas free cluster when live. Locally, an embedded MongoDB starts by itself if `MONGODB_URI` is not set |
| Auth | Email and password (bcrypt), 7-day session in an httpOnly cookie, with CSRF protection and revocation, Google, GitHub, Apple, email link, password reset, email verification |
| AI | Gemini or Anthropic behind one service. Falls back to clearly flagged sample results that never count as scores |
| Email | Nodemailer, only if `SMTP_URL` is set |
| Hosting | Render free plan (one service serves API and client), deployed on every push to `main` |
| Tests | Node test runner (server), Vitest (client), Playwright (end to end), GitHub Actions |

**Run it**

```powershell
npm run install:all
npm run seed --prefix server
npm run server
npm run client
```

Run the last two in separate terminals, then open http://localhost:5173. No `.env` is needed for a first run. Stop the server before seeding again, because the embedded database allows one process at a time. Add `GEMINI_API_KEY` to `server/.env` for real AI. `npm run check` runs lint, tests and the build; `npm run e2e` runs the browser flows.

**Live configuration**

| Set | Not set, so switched off |
| --- | --- |
| Database, JWT secret, app URL, Gemini key, Google ID, GitHub ID and secret | Email (`SMTP_URL`, so verification and password reset are off and "Forgot password" is hidden), recruiter sign-up code, Apple ID |

---

## 2. Features

✅ fully working · ⚠️ partly working · ❌ missing

### Accounts

| | Feature | Notes |
| --- | --- | --- |
| ✅ | Email and password sign-up and sign-in | Failed sign-ins limited per account and address. The session is an httpOnly cookie with CSRF protection |
| ⚠️ | Google and GitHub sign-in | Configured live; the Google app is still in Testing mode, so only listed test users can use it |
| ⚠️ | Email verification, email link, password reset | Built and tested. Off live until `SMTP_URL` is set ([steps](docs/DEPLOYMENT.md#email); Render's free plan needs port 2525) |
| ⚠️ | Apple sign-in | Built, not configured, hidden |
| ✅ | Settings: theme, change password, export data, delete account | Export and deletion include interviews, practice sessions, problem progress and applications |
| ✅ | Privacy page | Published, and updated for interviews, practice sessions and applications |

### Student

| | Feature | Notes |
| --- | --- | --- |
| ✅ | Onboarding and first-run welcome | Interests feed the skill gap and roadmap; the study window sizes the daily plan |
| ✅ | Today's plan | Built on the server each day, ticked by real activity, with an optional target date and pace check |
| ✅ | Home: journey, streak, metrics, badges | Streaks use India time (`APP_TIMEZONE`) |
| ✅ | Skill Gap | Uses the saved resume. Sample results are labelled and never scored |
| ✅ | Roadmap | Covers the skill gap's high-priority missing skills |
| ✅ | Learn: lessons and quizzes | |
| ✅ | Problem Bank | Progress saved to the account. JavaScript and Python solves are re-checked on the server before they score |
| ✅ | Python solutions | Re-run on the server in a locked-down Pyodide process. Took 25 s at 0.1 CPU, the free plan's share, so the result arrives shortly after submitting |
| ✅ | AI coding practice | Reviews saved and readable again from Progress |
| ✅ | Topic quizzes and AI MCQs | Graded on the server; answers never reach the browser before submitting |
| ✅ | DSA sheet (149 problems) | Ticks are self-reported, since problems open on LeetCode, and don't change scores |
| ✅ | Projects and Skill Vault | A skill is verified only by a real, non-fork, non-empty GitHub repository owned by the student |
| ✅ | Communication Lab | Speeches, group discussions and Language Studio progress are saved to the account |
| ✅ | Resume builder, PDF, ATS score, AI rewrite, recruiter visibility switch | |
| ✅ | Resume import | PDF (read in the browser) or pasted text, sorted by AI or built-in rules; reviewed before it replaces anything. Scanned image PDFs and Word files need pasting or saving as PDF |
| ✅ | Mock interview | Every answer and its feedback is saved as it is graded; continue, review or delete past interviews |
| ✅ | Jobs | Ranked by fit with missing skills, apply with a note, withdraw, follow the stage, add missing skills to the roadmap |
| ✅ | Progress | Weekly trends, employability over time, days practised, history with full feedback |
| ✅ | Mentor and college links | |
| ✅ | Notifications | Pushed live to the in-app bell over Socket.IO; checked every minute while the connection is down. No email or phone push |
| ⚠️ | Live job listings | Remotive and Arbeitnow, refreshed every 6 hours, on Jobs and a public page. No India-specific source: Adzuna needs a paid licence for this use. Arbeitnow is free for non-commercial use only |
| ⚠️ | Skill demand | Real figures from the live listings, with sample size shown. The sample is small and mostly German or remote, so it says little about India. Trends appear after a week of collecting |
| ✅ | Coding profiles | GitHub and Codeforces, proven with a code or GitHub sign-in. Without `GITHUB_TOKEN`, 15 GitHub profiles are refreshed a day |
| ⚠️ | Scheduled jobs | Work while the server is awake. The dependable GitHub schedule needs `INTERNAL_CRON_TOKEN` set in both places |
| ✅ | Streaming AI | Follow-up questions, code review, bullet rewrites and discussion replies type out live, with Stop. Scores wait for the complete, validated reply |
| ✅ | Live updates | Applications, mentor feedback, the recruiter board and applicants, and college approval update without a reload. A Live indicator shows the connection |
| ✅ | Dark mode | Light, dark or match device |
| ✅ | Loading, empty and error states | Every page says when it is loading or failed and offers another try. When the server is full, it says "Retrying…" and does |

### Recruiter, college, mentor, admin

| | Feature | Notes |
| --- | --- | --- |
| ✅ | Candidate search and ranking | Only students who opted in or applied to this recruiter; demo and real accounts never mix. Scores are stored, so ranking and paging happen in the database (2 ms a page with 5,000 students) |
| ✅ | Jobs with applicants, close and reopen, pipeline, scheduling, analytics | Bell for new applicants. Analytics reads stored totals, not every student |
| ✅ | College portal with admin approval | |
| ✅ | Mentor portal | |
| ✅ | Admin console | |

### Operations

| | Feature | Notes |
| --- | --- | --- |
| ✅ | Load test | Live updates and jobs endpoints, on a laptop and in a container the size of the free plan |
| ✅ | CI (with accessibility checks), automatic deployment, health check | |
| ✅ | Structured logs, health report | JSON lines with a request id; `/api/health` covers the database, live connection, AI and job feeds |
| ✅ | Usage counts | Daily totals of page views and feature use on the admin's Usage page. Nobody is identified |
| ✅ | Data sources page | Each feed's last run, counts, errors and limit, with "Refresh now" |
| ⚠️ | Error reports (Sentry) | Built, tested against a stand-in server, off until `SENTRY_DSN` and `VITE_SENTRY_DSN` are set |
| ⚠️ | Nightly encrypted backups | Stored in a private repository, never as public files. A full restore was tested. **Nothing is backed up until four secrets are set** |
| ✅ | Configuration check | `scripts/verify-live-config.js` prints pass, fail or not set for every service, never a value |
| ✅ | Several copies through Redis | Optional. Without `REDIS_URL` one server works from memory as before |

---

## 3. Hardcoded data, mocks, TODOs and dead code

- **Landing numbers are real counts** of the content in the app (149 DSA problems, 41 coding problems, 28 roles, 22 companies). The invented student and partner numbers are gone.
- **Sample AI results** appear only without a key or when the AI call fails. They are labelled on screen and saved without a score.
- **Content kept in code** (needs a deploy to change): DSA sheet, problem bank (the server copy in `server/src/data/problems.json` is exported from the client and a test keeps them in sync), quiz bank, language lessons, project catalog, company profiles, group discussion personas, vocabulary and role keywords. Role keywords cover all 28 roles.
- **Kept only in the browser:** the theme choice. Older Problem Bank and Language Studio progress kept in the browser by earlier versions is moved to the account once and then removed.
- **TODOs and dead code:** none marked.

---

## 4. Bugs, security, and fresh clone

All critical and high items from the first audit are fixed: demo accounts can't see real students and can't change their own password or be deleted; visibility to recruiters is opt-in; scores are graded and capped on the server; sample results never score; email ownership is proven before linking (once email is on); verified skills need a real repository; server errors on bad input are now clear messages; resume edits are flushed when leaving; GitHub sign-in is tied to the browser that started it; sign-in limits are per account; streaks use local time; failed saves show an error.

**Still open**

| | Issue |
| --- | --- |
| Medium | Live has no email, so verification and password reset are off. A student who forgets a password can still sign in with Google or GitHub, but can't reset it |
| Low | Until email is on, sign-up has to say when an address is already registered |
| Low | Python needs a JavaScript engine around it, so its sandbox is several layers (separate process, no environment, no files, no network) rather than one sealed one |
| Low | The resume score knows a role only by its keywords, so it can't judge depth or truth |
| High | There are no backups at all until the owner sets the secrets |
| Low | The interview grader now uses a written scale and no randomness, but its consistency on a live model hasn't been measured: that needs a key |
| Low | The server judge runs one submission per language at a time (20 queued at most) on the free plan's small CPU |

**Remaining risks**

| | Risk | What would fix it |
| --- | --- | --- |
| Medium | The deploy of 24 December changed how every page loads its data, and nobody has used the signed-in pages live since | Run the five-minute check in OWNER_TODO. Render can [roll back](OWNER_TODO.md#1-the-new-version-is-live-five-minutes-of-checking) to the previous deploy |
| Medium | The live site has 0.1 CPU. In a container that size, a class of 60 opening Jobs together now waits up to 5.6 to 6.6 s, down from 9.9 s. A whole campus would queue | A paid instance |
| Medium | A sleeping free server can take several minutes to answer its first visitor. The app itself starts in about 13 s at that size; the rest is Render waking it | The schedule in OWNER_TODO keeps data fresh; only a paid instance never sleeps |
| Medium | Live data depends on two small free sources. Either can change its format or terms, and neither covers India. Arbeitnow allows non-commercial use only | Watch the Data sources page; get a licensed Indian source and Arbeitnow's agreement before charging money |
| Medium | Several parts have never run for real: Sentry, the backup and schedule workflows, email, and streaming with the live model. They were tested against stand-ins | Set them up (list below) and check each once |
| Medium | Python solutions run in a process on the web server. It has no files, network, secrets or child processes, but it isn't a container, and it shares the free plan's 512 MB | Move code checking to its own service when there is money for one, or set `PYTHON_JUDGE=off` |
| Low | Several copies were tested together through Redis, but never under load. Rate limits stay separate on each | Load test before relying on a second copy |
| Low | GitHub turns schedules off after 60 days without a commit, which would quietly stop refreshes and backups | Check the Actions tab, and the dates on the Data sources page |
| Low | Page views can be inflated by anyone who sends requests on purpose, since nobody is identified | Treat the counts as a guide |

**Fresh clone:** works with no `.env`. The first run downloads a MongoDB program; end-to-end tests need a Playwright browser; the live demo takes a minute or more to wake.

---

## 5. Roadmap

Done: P0 safety, P1 five core flows, P2 daily plan, progress timeline and job matching, P3 design system, dark mode and first-run welcome, and from P4: Language Studio on the account, paged candidates, activity archive, resume import, updated tooling with no audit warnings, accessibility checks in CI, and refreshed screenshots. Then the real-time phases, and the loading states, load handling, private backups and configuration check that followed.

**Left:** everything in [OWNER_TODO.md](OWNER_TODO.md). It needs the owner's accounts, keys or decisions.
