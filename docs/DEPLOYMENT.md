# Deploying Pathfinder

Pathfinder deploys as **one web service**: in production the Express server also serves the built React app, so there's no separate frontend host and no CORS setup.

You need:
- A **MongoDB Atlas** cluster (the free M0 tier is enough). Create a database user, allow network access from anywhere (`0.0.0.0/0`) or your host's IPs, and copy the `mongodb+srv://...` connection string.
- Optionally an AI key: **Gemini** (`GEMINI_API_KEY`) or **Anthropic** (`ANTHROPIC_API_KEY`). Without one, the app uses its built-in sample AI responses.

## Option A: Render (no Docker needed)

1. Push this folder to a GitHub repository.
2. In Render, choose **New → Blueprint** and select the repo. `render.yaml` configures everything.
3. Fill in `MONGODB_URI` and `APP_URL` (and optionally an AI key, `RECRUITER_SIGNUP_CODE`). `JWT_SECRET` is generated for you.
4. Deploy. Render runs `npm run build`, then `npm start`, and checks `/api/health`.

The same commands work on Railway, Fly.io, Heroku-style hosts and plain VPSs:

```bash
npm run build
```

```bash
NODE_ENV=production npm start
```

## Option B: Docker

```bash
docker build -t pathfinder .
```

```bash
docker run -p 5000:5000 -e NODE_ENV=production -e MONGODB_URI="mongodb+srv://..." -e JWT_SECRET="<48+ random chars>" pathfinder
```

## Production environment variables

| Variable | Required | Notes |
| --- | --- | --- |
| `NODE_ENV` | yes | `production`. The server refuses to start without `JWT_SECRET` and `MONGODB_URI` |
| `MONGODB_URI` | yes | MongoDB Atlas connection string |
| `JWT_SECRET` | yes | Random string of 32+ characters |
| `PORT` | no | Set automatically by most hosts (default 5000) |
| `LLM_PROVIDER` | no | `gemini`, `anthropic` or `none`. Unset: the first provider with a key (Gemini, then Anthropic), else offline samples |
| `GEMINI_API_KEY` | no | Enables Gemini |
| `GEMINI_MODEL` | no | Default `gemini-3.5-flash-lite` |
| `ANTHROPIC_API_KEY` | no | Enables Claude |
| `ANTHROPIC_MODEL` | no | Default `claude-opus-5-5` |
| `LLM_RETRIES` | no | Repair retries when a reply fails schema validation (default 1) |
| `RECRUITER_SIGNUP_CODE` | no | If set, recruiters can self-register with this code. If empty, recruiter sign-up is closed |
| `APP_URL` | yes, live | Your public URL (e.g. `https://pathfinder.onrender.com`). Email links are only built from this in production, and an `https` address makes the session cookie `Secure` |
| `SMTP_URL` | no | Turns on email: verification, sign-in links, password reset and private sign-up. See [Email](#email) below; **on Render's free plan the port must be 2525 (Brevo) or 2587 (Resend)** |
| `MAIL_FROM` | with `SMTP_URL` | Sender, e.g. `Pathfinder <you@example.com>`. It must be an address the provider has verified |
| `CLIENT_ORIGIN` | no | Only if you host the frontend on a different domain |
| `GOOGLE_CLIENT_ID` | no | Turns on "Continue with Google". Create an OAuth client ID (Web) in Google Cloud Console and add your site to Authorized JavaScript origins |
| `APPLE_CLIENT_ID` | no | Turns on "Continue with Apple" (a Services ID; needs a paid Apple developer account). Register your domain and `<APP_URL>/login` as the return URL |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | no | Turns on "Continue with GitHub". Create an OAuth App with callback `<APP_URL>/api/auth/github/callback` |
| `GITHUB_TOKEN` | no | A GitHub token with no permissions. Raises GitHub's limit from 60 to 5,000 requests an hour; without it 15 linked GitHub profiles are refreshed a day |
| `INTERNAL_CRON_TOKEN` | no | Random string that lets GitHub Actions start scheduled jobs. See [Scheduled jobs](#scheduled-jobs) |
| `JOB_FEEDS` | no | Which job sources to use, e.g. `remotive,arbeitnow`. `none` turns live listings off |
| `PROFILE_SYNC` | no | Which coding profiles to read, e.g. `github,codeforces`. `none` turns it off |
| `PYTHON_JUDGE` | no | `off` stops the server re-running Python solutions, which needs about 100 MB while one runs. Python solves then don't score |

## Email

Without email, nobody can reset a forgotten password, addresses aren't verified, and the sign-up form has to say when an address is already registered. Setting `SMTP_URL` fixes all three.

**Render's free plan blocks ports 25, 465 and 587.** Use a provider that also listens on another port:

| | Brevo | Resend |
| --- | --- | --- |
| Free plan | 300 emails a day | 100 a day, 3,000 a month |
| Needs your own domain | No: one verified sender address is enough | Yes, to email anyone but yourself |
| `SMTP_URL` | `smtp://LOGIN:KEY@smtp-relay.brevo.com:2525` | `smtp://resend:API_KEY@smtp.resend.com:2587` |

**With Brevo:**

1. Create a free account at brevo.com and finish its account check.
2. Open **Senders, Domains & Dedicated IPs → Senders**, add the address emails should come from, and confirm the code sent to it.
3. Open **SMTP & API → SMTP** and create an SMTP key (not an API key). Note the login shown there.
4. In Render, open the service's **Environment** page and add:
   - `SMTP_URL` = `smtp://LOGIN:KEY@smtp-relay.brevo.com:2525`, with `@` in the login written as `%40`
   - `MAIL_FROM` = `Pathfinder <the address you verified>`
   - `APP_URL` = the site's address, if it isn't there yet
5. Save, which restarts the site. "Forgot password" now appears on the sign-in page. Send yourself one to check, and look in spam the first time.

A sender on a free address such as Gmail often lands in spam. A domain of your own, authenticated in Brevo, fixes that. The connection is always encrypted: the mailer refuses to send the password otherwise.

**What changes when email is on:** sign-up answers "check your email" whether or not the address is registered. A new address gets a link that creates the account; a registered one gets a note saying so. The chosen password is kept only if the link is opened in the browser that signed up. Otherwise the person is signed in without a password and can set one with "Forgot password". Someone else's sign-up can therefore never set a password on your address.

## Scheduled jobs

Live job listings, skill demand and coding profiles are refreshed on a timer, but a sleeping free server can't run a timer. `.github/workflows/scheduled.yml` wakes it and starts each job.

1. Make a long random string:

   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

2. Add it in Render as `INTERNAL_CRON_TOKEN`, and in GitHub under **Settings → Secrets and variables → Actions** with the same name.
3. In GitHub, open **Actions → Scheduled jobs → Run workflow** to check it.

If your site isn't at the address in the workflow, add a repository variable named `SITE_URL`. GitHub pauses schedules after 60 days without a commit.

**Upgrading from a version before cookie sessions:** everyone is signed out once and has to sign in again.

"Email me a sign-in link" works without any keys: in development the link is shown on screen; in production it is emailed (needs `SMTP_URL` and `APP_URL`). The sign-in page only shows the options that are set up.

## Demo data (optional)

To fill a public demo with sample students, a recruiter, a college, a mentor and a hiring pipeline, set `MONGODB_URI` in `server/.env` to your Atlas string and run `npm run seed --prefix server`. The demo password is public, so the seed skips the demo admin on any non-embedded database. Don't seed a database that holds real users: anyone can sign in as the demo recruiter or the demo college, so they would see every real student who turns on recruiter visibility or links to that college.

## First admin / recruiter accounts

Admins can't sign up from the website. Create them (or recruiters) from your machine, pointing at the production database:

```bash
MONGODB_URI="mongodb+srv://..." npm run create-user --prefix server -- --role admin --email you@company.com --name "Your Name" --password "S3curePassw0rd"
```

## Security & privacy built in

- The privacy policy at `/privacy` describes this deployment (Gemini free plan, Render, Atlas in Singapore). If you host your own copy, edit `client/src/pages/Privacy.jsx` to match.
- Passwords hashed with bcrypt (8+ characters, letters and numbers); sessions last 7 days and are revoked on password change.
- The session is an `httpOnly`, `SameSite=Lax` cookie (`Secure` on https), so page scripts can't read it. Every change also needs an `X-CSRF-Token` header that matches a second cookie.
- Student code is re-run in sandboxes: JavaScript in QuickJS with no access to Node, Python in Pyodide in a separate process with an empty environment, no file access beyond Python itself, no network and a time limit. See [EVALS](EVALS.md#4-practice-code-runner).
- Rate limits on sign-in/sign-up (30 per 15 min) and AI endpoints (40 per min), plus security headers (Helmet, strict Content Security Policy).
- Students choose at sign-up whether recruiters can see them, and can change it in **Settings**, where they can also change their password, download their data, or delete their account.
- Recruiters only see students who opted in; admin accounts can't be self-created.
- With email on, sign-up, sign-in links and password reset give the same answer whether or not an address is registered.
- Password reset with single-use, 30-minute tokens (only a SHA-256 hash is stored), identical responses for unknown emails, and links built only from `APP_URL` in production (no Host-header poisoning).
- Admins can suspend accounts (signed out instantly), change roles and delete users, with guard rails so the last admin can't be removed or lock themselves out.
