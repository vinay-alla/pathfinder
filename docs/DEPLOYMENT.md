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
| `APP_URL` | for email | Your public URL (e.g. `https://pathfinder.onrender.com`). Password reset links are only built from this in production |
| `SMTP_URL` | no | `smtps://user:pass@smtp.provider.com:465` to send password reset emails (Resend, SendGrid, Brevo, Gmail app password...) |
| `MAIL_FROM` | no | Sender, e.g. `Pathfinder <no-reply@yourdomain.com>` |
| `CLIENT_ORIGIN` | no | Only if you host the frontend on a different domain |
| `GOOGLE_CLIENT_ID` | no | Turns on "Continue with Google". Create an OAuth client ID (Web) in Google Cloud Console and add your site to Authorized JavaScript origins |
| `APPLE_CLIENT_ID` | no | Turns on "Continue with Apple" (a Services ID; needs a paid Apple developer account). Register your domain and `<APP_URL>/login` as the return URL |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | no | Turns on "Continue with GitHub". Create an OAuth App with callback `<APP_URL>/api/auth/github/callback` |
| `GITHUB_TOKEN` | no | Optional token that raises GitHub's rate limit for the Project Library's repository list |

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
- Passwords hashed with bcrypt (8+ characters, letters and numbers); sessions are JWTs that expire after 7 days and are revoked on password change.
- Rate limits on sign-in/sign-up (30 per 15 min) and AI endpoints (40 per min), plus security headers (Helmet, strict Content Security Policy).
- Students choose at sign-up whether recruiters can see them, and can change it in **Settings**, where they can also change their password, download their data, or delete their account.
- Recruiters only see students who opted in; admin accounts can't be self-created.
- Password reset with single-use, 30-minute tokens (only a SHA-256 hash is stored), identical responses for unknown emails, and links built only from `APP_URL` in production (no Host-header poisoning).
- Admins can suspend accounts (signed out instantly), change roles and delete users, with guard rails so the last admin can't be removed or lock themselves out.
