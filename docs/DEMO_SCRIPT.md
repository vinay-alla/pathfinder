# Two-minute demo video

One student, one recruiter, one live update. Read **Say** aloud while doing **Show**; it is about 260 words, which is two minutes at a normal pace.

## Before recording (5 minutes)

```bash
npm run build --prefix client
```

```bash
node server/scripts/e2e-server.js
```

This starts a throwaway copy with demo data at http://localhost:5055. Every restart puts it back to the same state, so a bad take costs nothing: Ctrl+C, start it again, reload.

1. Open **window A** in Chrome, 1280 px wide or more. Sign in as `arjun@demo.pathfinder.local`, password `demo1234`, role Student.
2. Open **window B** as an Incognito window (it needs its own sign-in). Sign in as `recruiter@demo.pathfinder.local`, same password, role Recruiter. Open **Interview Pipeline** and leave it.
3. In window A, visit **Skill Gap** and **Practice Lab** once, so nothing loads for the first time on camera. Go back to **Home Hub**.
4. Turn off notifications and hide the bookmarks bar.

This copy has no AI key, so its AI replies are samples and say so on screen. Don't describe them as live AI. To show the real thing, record on the live site or put a key in `server/.env` and use `npm run server` and `npm run client`.

## The script

| Time | Show | Say |
| --- | --- | --- |
| 0:00 | Window A, **Home Hub**. Point at the employability index and Today's plan | "Final-year students are told to be job-ready, but nobody tells them what's missing. Pathfinder does. This number is worked out on the server from what Arjun has actually done, and every day it turns into a short plan." |
| 0:17 | **Skill Gap** → **Analyze skill gap** | "He picks a role and a dream company. Pathfinder compares them with his resume, shows what's missing, and checks it against what live job adverts ask for right now." |
| 0:35 | **Practice Lab** → **Valid Parentheses** → type or paste a solution → **Submit** | "Practice is real. His code runs against hidden tests, and then runs again on our server. The browser can't award itself a score." |
| 0:55 | **AI Mock Interview** → **Start interview** → answer one question → **Submit answer** | "Mock interviews ask a follow-up based on what he said, and every answer comes back with feedback he can reread later." |
| 1:13 | **Jobs**. Point at a match score, then the source label | "Jobs are ranked by how well they fit him, from recruiters here and from live listings that always name their source." |
| 1:25 | **My applications**. Put window B beside it, drag Arjun from **New** to **Shortlisted** | "This is the recruiter's side. Watch the student's screen. No refresh: he knows the moment it happens." |
| 1:43 | Window B, click Arjun's name | "Recruiters only see students who applied or chose to be visible, and they see evidence, not claims." |
| 1:52 | Back to window A, **Home Hub** | "Pathfinder: know what's missing, practise it, prove it. The link is below." |

## If something goes wrong

- **The live update doesn't show:** check for the green **Live** dot at the top of window A. If it says "Not live", reload that window.
- **You run over:** drop the 0:55 row. The live update is the part people remember.

## After recording

Trim the ends, export at 1080p, upload it (YouTube "Unlisted" works), and add the link to the top of `README.md` under the live demo link.

A one-minute version without sound is already in the README as `docs/demo.gif`. Rebuild it with `npm run screenshots --prefix client`.
