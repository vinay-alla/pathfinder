# Demo video script

A walkthrough of about 10 minutes covering every module, ending with the College and Mentor portals. Read the **Say** column aloud while doing the **Show** column.

## Before recording

Start a fresh copy with demo data. It uses a throwaway database, so every take begins from the same state: stop it with Ctrl+C and start it again to reset.

```bash
npm run build --prefix client
```

```bash
node server/scripts/e2e-server.js
```

Open http://localhost:5055 in Chrome (voice input needs Chrome or Edge, with microphone permission).

- All demo accounts use the password `demo1234` and end in `@demo.pathfinder.local`. Pick the matching role when signing in.
- This copy always shows built-in sample AI replies, marked as samples on screen. To record live AI, set a key in `server/.env` and use `npm run server` and `npm run client` instead.
- Use a browser window at least 1280 px wide, so tables fit without scrolling.

## Part 1: Student (about 6 minutes)

| Time | Show | Say |
| --- | --- | --- |
| 0:00 | Landing page, then **Explore** and the onboarding steps: interests, level, career goal, study time | "Pathfinder is an AI placement coach for engineering students. It starts by asking what you like, where you are now, the job you want and when you can study." |
| 0:35 | Sign-in page: roles, email link, password | "There are five roles: student, recruiter, college, mentor and admin. You can use a password or a one-time email link." |
| 0:50 | Sign in as `priya`. **Home Hub** | "Home shows my placement journey, streak, scores and recruiter updates." |
| 1:10 | **Skill Gap**: choose a role and company, **Analyze skill gap** | "It compares my skills with the role and company, and tells me what's missing and what to do next." |
| 1:35 | **Roadmap**: **Generate my roadmap**, tick a topic | "That becomes a five-stage roadmap based on my level and study hours." |
| 1:55 | **Learn Module**: open a lesson, scroll to the quiz | "Every topic is a lesson with examples and a quiz. Finishing it updates the roadmap." |
| 2:20 | **Practice Lab**: open Two Sum, **Run examples**, **Submit** | "There are 41 problems in JavaScript or Python. Submitting runs hidden tests, and slow solutions can time out on the stress test." |
| 2:55 | **DSA Practice**: filter, mark one solved | "The DSA sheet tracks 149 must-do interview problems by pattern." |
| 3:15 | **Project Library**: recommendations, then a project's milestones | "It suggests projects and breaks them into milestones. Finished work becomes evidence for my skills." |
| 3:45 | **Communication Lab**: speech practice, GD simulator, vocabulary | "I can practise a two-minute speech, or join a group discussion with four AI participants." |
| 4:20 | **ATS Resume**: builder, **ATS Insights**, **Run ATS scan**, **Company Readiness** | "My resume is marked out of 100 with a breakdown and the top fixes. Company Readiness shows how close I am to a specific company." |
| 5:00 | **AI Mock Interview**: start an HR round, answer one question | "Interviews cover HR, technical, behavioral and full panel rounds, by voice or typing, and every answer is graded." |

## Part 2: Recruiter (about 1 minute)

| Time | Show | Say |
| --- | --- | --- |
| 5:45 | Sign in as `recruiter`. **Recruiter Dashboard**: ranked candidates, shortlist Vikram | "Recruiters see students who chose to be visible, ranked by verified scores." |
| 6:05 | **Interview Pipeline**: move a card | "They move candidates from shortlist to interview to hired, and the student is notified." |
| 6:25 | **Talent Analytics** | "Analytics show the hiring funnel and campus distribution." |

## Part 3: New, the College portal (about 1 minute 15 seconds)

| Time | Show | Say |
| --- | --- | --- |
| 6:45 | Sign in as `sneha`. **Mentors & College**: choose IIT Hyderabad, tick the consent box, **Link my profile** | "A college sees nothing until the student agrees, and the student can stop sharing at any time." |
| 7:10 | Sign in as `college`. **Cohort Dashboard** | "The placement cell sees its whole cohort: readiness, module progress and placement outcomes. Sneha has just joined it." |
| 7:35 | **Students**, then the **At risk** filter, then Arjun | "Students who have gone quiet or are scoring low are flagged, so the college can step in early. Recruiters' private notes are never shown here." |

## Part 4: New, the Mentor portal (about 1 minute 30 seconds)

| Time | Show | Say |
| --- | --- | --- |
| 8:00 | Sign in as `mentor`. **My Mentees**: accept Ananya's request | "A student invites a mentor, and the mentor accepts." |
| 8:20 | Open Ananya: scores, resume, speaking practice | "The mentor sees the student's scores, resume, projects and speaking sessions." |
| 8:35 | **Set a goal** with a due date, then **Write feedback** | "They set goals with due dates and write feedback on specific work." |
| 9:00 | Sign in as `ananya`. Notification bell, then **Mentors & College**: tick the goal | "Ananya is notified, reads the feedback and ticks the goal off." |

## Part 5: Admin and close (about 40 seconds)

| Time | Show | Say |
| --- | --- | --- |
| 9:30 | Sign in as `admin`. **Admin Console**: stats, then **Assign a mentor** on a student | "Admins see platform health, manage users, verify colleges and assign mentors." |
| 9:55 | Back to the landing page | "Students, mentors, colleges and recruiters, all working from the same verified progress. That's Pathfinder." |

## Short version (about 2 minutes)

Use the rows at 0:50, 1:10, 2:20, 4:20, 6:05, 7:10, 8:35 and 9:55.
