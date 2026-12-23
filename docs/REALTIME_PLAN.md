# Real-time plan

Written 22 December 2026, before any of the work. Baseline at `64a3e6b`: 164 server tests, 82 client tests, 15 Playwright tests, lint and build clean. `safety.test.js` failed about half of its runs because of a race between two set-up hooks; that is fixed first.

## Data sources: what their terms allow

Read on 22 December 2026.

| Source | Decision | Why |
| --- | --- | --- |
| **Adzuna** | **Skipped** | Its [terms](https://developer.adzuna.com/docs/terms_of_service) require a commercial licence to "show listings behind a login" or to publish figures derived from listings. Pathfinder's Jobs page needs sign-in and Phase 4 publishes such figures |
| **Remotive** | Used, with conditions | [Free API](https://github.com/remotive-com/remote-jobs-api). Must link to the Remotive URL and name Remotive; at most ~4 requests a day; showing listings in order to collect sign-ups is a breach, so **market jobs also get a public page with no account needed**; must not be passed on to other job sites. Small: 13 listings when checked |
| **Arbeitnow** | Used, non-commercial only | [Free public API](https://www.arbeitnow.com/blog/job-board-api), no key; asks for a link back and no abuse, and to get in touch before commercial use. Mostly jobs in Germany, many in German |
| **GitHub REST** | Used | 60 requests an hour without a token, 5,000 with `GITHUB_TOKEN` |
| **Codeforces API** | Used | Public, no key; one request every 2 seconds |
| **LeetCode** | **Not synced** | No API, and its [terms](https://leetcode.com/terms/) strictly forbid crawling and scraping. Students can add their profile link, shown as a plain unverified link |

**Consequence:** without Adzuna there is no India-specific feed. Every demand figure must say how many listings it is based on and from where, and percentages are only shown once there is enough data.

## Shared rules

`services/http.js`: 8s timeout, retry with backoff, circuit breaker per source. Missing configuration or a failed call means "unavailable" or "last updated ...", never made-up data. Scheduled work runs through `POST /api/internal/jobs/:name` (`INTERNAL_CRON_TOKEN`), called by GitHub Actions, since Render's free plan sleeps.

## Phases

| Phase | Main files | New env vars | Risks |
| --- | --- | --- | --- |
| **1. Transport** | `server/src/realtime.js`, `index.js`, `routes/{recruiter,jobs,mentor,admin}.js`; `client/src/lib/realtime.js`, `PortalLayout`, `Pipeline`, `Jobs` | none | Events are hints to refetch through the normal, permission-checked API, so a socket can never leak data. One instance only: scaling out needs a Redis adapter |
| **2. Streaming** | `services/llm/stream.js`, both providers, `routes/stream.js`; `client/src/lib/stream.js` | none | SSE through `compression` must be flushed. Text is streamed; scores still come from the validated JSON call, saved before the stream starts |
| **3. Job market** | `services/jobFeeds/*`, `models/{ExternalJob,FeedRun}.js`, `routes/{market,internal}.js`, `Jobs.jsx`, `.github/workflows/scheduled.yml` | `INTERNAL_CRON_TOKEN`, `JOB_FEEDS` | Terms above; Atlas 512 MB (descriptions are cut, 30-day TTL) |
| **4. Demand** | `services/skillDemand.js`, `services/skills.js`, `models/SkillDemand.js`, Skill Gap, Roadmap, Home, college dashboard | none | Small and Germany-heavy sample: show sample size, hide trends below a minimum |
| **5. Coding profiles** | `services/profiles/*`, `models/CodingProfile.js`, `routes/profiles.js`, Settings, Skill Vault, candidate card | `GITHUB_TOKEN` (exists) | Linking proves the account exists, not that it is theirs. A code placed in the public profile proves ownership; until then the numbers are shown but not scored |
| **6. Open gaps** | cookie sessions + CSRF, sign-up privacy, Python judge, stored candidate scores, ATS calibration | `COOKIE_SECURE` (tests) | The largest regression risk: sessions touch every request |
| **7. Operations** | Sentry, pino, health, backups, `models/Event.js`, admin pages | `SENTRY_DSN`, `VITE_SENTRY_DSN`, `LOG_LEVEL`; repo secrets `MONGODB_URI`, `BACKUP_PASSPHRASE` | The repository is public, so **backup artifacts can be downloaded by any signed-in GitHub user**: they must be encrypted, and the job refuses to run without a passphrase. *(Since 23 December 2026 they go to a separate private repository instead.)* |
| **8. Proof** | Playwright, autocannon, `docs/PERFORMANCE.md`, README | none | Numbers are measured on a laptop, and labelled so |
