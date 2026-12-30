# What only the owner can do

Everything here needs your accounts, keys or a decision. The code for each is finished and tested, and the site works without all of it. Paste keys straight into Render or GitHub: never into this repository, a chat or a command line.

**Where things go.** "Render" is your service's **Environment** page. "GitHub secrets" is this repository's **Settings → Secrets and variables → Actions**.

## 1. The new version is live: five minutes of checking

Commit `ac2062f` was deployed on 29 December. The public parts of the live site were checked from outside. Signed-in pages were not, because that means typing a password on a public site.

1. Open https://pathfinder-a22q.onrender.com and wait. The first visit can take a minute, sometimes longer.
2. Sign in as `arjun@demo.pathfinder.local`, password `demo1234`, role Student. The dot at the top should be green (**Live**).
3. Open **Jobs**. Listings should appear with a source and a match score.
4. Open **Practice Lab → Valid Parentheses**, switch to **Python**, submit this, and stay on the page. After "Accepted" it can take half a minute for the server to confirm it.

   ```python
   def is_valid(s):
       pair, stack = {")": "(", "]": "[", "}": "{"}, []
       for c in s:
           if c not in pair:
               stack.append(c)
           elif not stack or stack.pop() != pair[c]:
               return False
       return not stack
   ```

5. Go to **Jobs → My applications**. In an Incognito window sign in as `recruiter@demo.pathfinder.local`, role Recruiter, open **Interview Pipeline** and move Arjun. The first window should change without a reload.

**If something is wrong**, go back: in Render open the service, then **Events** (or **Deploys**), find an earlier deploy and choose **Rollback**: `347279a` undoes only the small fixes of 29 December, `b8e16f1` also undoes the large update of 24 December. That switches automatic deploys off, so turn them on again in **Settings** afterwards. To undo them for good, revert the merges on `main`, newest first, then push: `git revert -m 1 8d8c594` for the small fixes, then `git revert -m 1 347279a` for the large update. Neither touches the database.

## 2. One long random token (3 minutes): dependable refreshes and full checks

1. Make it: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
2. Add it as `INTERNAL_CRON_TOKEN` in **Render** and, the same value, in **GitHub secrets**.
3. In GitHub, run **Actions → Scheduled jobs → Run workflow**. Without this, listings refresh only while someone is using the site.

It also lets **Actions → Check live configuration → Run workflow** test every setting below and print pass, fail or not set. Run that after each step.

## 3. Backups (10 minutes): nothing is backed up today

**Done:** the private `pathfinder-backups` repository and the secret `BACKUP_REPO`. **Missing:** `BACKUP_PASSPHRASE`, `BACKUP_REPO_TOKEN` and `MONGODB_URI`. Until they are added the nightly run fails and names them.

Follow [DEPLOYMENT: Backups](docs/DEPLOYMENT.md#backups). In short: a **private** `pathfinder-backups` repository with a README, a fine-grained token that can write only to it, a read-only Atlas user, and four GitHub secrets (`MONGODB_URI`, `BACKUP_PASSPHRASE`, `BACKUP_REPO`, `BACKUP_REPO_TOKEN`). Keep the passphrase in a password manager too: without it no backup opens. Then run **Actions → Database backup**.

## 4. Email (15 minutes): password reset and verification

Follow [DEPLOYMENT: Email](docs/DEPLOYMENT.md#email) with a free Brevo account, then set `SMTP_URL` (port **2525**: Render's free plan blocks the usual ones) and `MAIL_FROM` in Render. Send yourself a "Forgot password" to check it.

## 5. Error reports (10 minutes)

Follow [DEPLOYMENT: Error reports](docs/DEPLOYMENT.md#error-reports) with a free Sentry account, then set `SENTRY_DSN` and `VITE_SENTRY_DSN` in Render.

## 6. Google sign-in for everyone (5 minutes)

The Google app is in Testing mode, so only listed test users can use it. In Google Cloud Console open **Google Auth Platform → Audience → Publish app**. The privacy page it asks for is `/privacy` on the live site.

## 7. Measure the interview grader (10 minutes)

Needs an AI key, which this work did not have. Put `GEMINI_API_KEY` in `server/.env`, then run `npm run eval:interview`. That is 60 calls: free on Gemini's free tier, about $0.05 on the paid one, about $0.45 with Claude ([cost table](docs/EVALS.md#3-mock-interview-grader-consistency)). Copy the mean and maximum spread into that table. If the maximum is above 2 points, the script fails and the grader needs more work.

## 8. Smaller things

- **Old Gemini key:** in Google AI Studio, check that the key you replaced is deleted.
- **Recruiter sign-up:** closed until you set `RECRUITER_SIGNUP_CODE` in Render.
- **More GitHub profiles:** `GITHUB_TOKEN` in Render, a token with no permissions, raises the daily refresh from 15 profiles.
- **Demo video:** record it with [the two-minute script](docs/DEMO_SCRIPT.md).
- **Before charging money:** Arbeitnow's listings are free for non-commercial use only. Get their agreement, or set `JOB_FEEDS=remotive`.
- **If one server isn't enough:** a bigger Render plan first (CPU is the limit). `REDIS_URL` is needed only to run several copies.
