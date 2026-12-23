// Seeds demo students, a recruiter with pipeline activity, a verified college placement cell,
// a mentor with mentees, goals and feedback, and an admin, so every portal has data.
// Safe to re-run: it only replaces accounts on the @demo.pathfinder.local domain.
// Stop the API server first when using the embedded database.
//
//   npm run seed
import { pathToFileURL } from "node:url";
import bcrypt from "bcryptjs";
import { connectDB, disconnectDB } from "./db.js";
import User from "./models/User.js";
import Job from "./models/Job.js";
import Application from "./models/Application.js";
import Activity from "./models/Activity.js";
import Attempt from "./models/Attempt.js";
import BankProgress from "./models/BankProgress.js";
import Interview from "./models/Interview.js";
import Quiz from "./models/Quiz.js";
import TalentStats from "./models/TalentStats.js";
import Pipeline from "./models/Pipeline.js";
import Project from "./models/Project.js";
import Mentorship from "./models/Mentorship.js";
import Goal from "./models/Goal.js";
import Feedback from "./models/Feedback.js";
import { ROLE_KEYWORDS, scoreResume } from "./services/ats.js";
import { DEMO_DOMAIN } from "./services/demo.js";
import { dayOf } from "./services/day.js";

export const DOMAIN = DEMO_DOMAIN;
export const PASSWORD = "demo1234";

const STUDENTS = [
  ["Priya Patel", "AI / Machine Learning Engineer", "IIT Hyderabad", ["Python", "PyTorch", "FastAPI", "RAG", "LLM", "Machine Learning", "Docker", "NLP", "Deep Learning"], "RAG-Based Knowledge Assistant", [92, 95, 88, 90]],
  ["Aarav Sharma", "Full Stack Developer", "VIT Vellore", ["React", "TypeScript", "Node.js", "Express", "MongoDB", "REST API", "Git", "Docker", "AWS"], "Campus Placement Tracker", [88, 86, 84, 85]],
  ["Rohan Verma", "DevOps / Cloud Engineer", "NIT Trichy", ["Linux", "Docker", "Kubernetes", "AWS", "Terraform", "CI/CD", "Bash"], "Infrastructure Automation Setup", [76, 72, 74, 70]],
  ["Ananya Iyer", "Frontend Developer", "BITS Pilani", ["JavaScript", "React", "Next.js", "Tailwind", "CSS", "HTML", "Redux", "Jest"], "Design System Component Library", [84, 78, 90, 80]],
  ["Karthik Reddy", "Backend Developer", "VIT Vellore", ["Java", "Spring Boot", "PostgreSQL", "Redis", "Microservices", "REST API", "Docker"], "Order Management Microservices", [80, 88, 70, 76]],
  ["Sneha Kulkarni", "Data Analyst", "Pune University", ["SQL", "Excel", "Power BI", "Python", "Pandas", "Data Visualization", "Statistics"], "Retail Sales Dashboard", [72, 60, 82, 68]],
  ["Vikram Singh", "Software Engineer", "NIT Trichy", ["C++", "Java", "Data Structures", "Algorithms", "SQL", "Git", "OOP"], "Distributed Key-Value Store", [70, 92, 62, 74]],
  ["Meera Nair", "Cybersecurity Engineer", "IIT Hyderabad", ["Linux", "Python", "Network Security", "OWASP", "Wireshark", "Burp Suite"], "Web Vulnerability Scanner", [64, 58, 66, 55]],
  ["Arjun Mehta", "Full Stack Developer", "IIT Hyderabad", ["JavaScript", "React", "Node.js", "MongoDB", "HTML", "CSS"], "Event Booking Platform", [55, 48, 52, 50]],
  ["Divya Rao", "Data Scientist", "IIT Hyderabad", ["Python", "Machine Learning", "Scikit-learn", "Pandas", "NumPy", "SQL", "TensorFlow"], "Customer Churn Predictor", [78, 70, 72, 66]],
];

function buildResume(name, email, role, school, skills, project, weak) {
  const [s0, s1, s2] = skills;
  const resume = {
    personal: {
      name,
      email,
      phone: "+91 90000 00000",
      location: "India",
      linkedin: `linkedin.com/in/${name.toLowerCase().replace(/\s+/g, "-")}`,
      github: `github.com/${name.split(" ")[0].toLowerCase()}`,
      summary: `Final-year engineering student focused on ${role.toLowerCase()} work with hands-on experience in ${s0}, ${s1} and ${s2}, seeking a full-time role.`,
    },
    skills,
    experience: [
      {
        title: `${role} Intern`,
        company: "Demo Tech Pvt Ltd",
        start: "May 2025",
        end: "Jul 2025",
        bullets: [
          `Built internal tooling with ${s0} and ${s1} used by 40+ engineers, cutting manual work by 30%`,
          `Improved ${s2} pipeline reliability, reducing failed runs by 25% over 8 weeks`,
        ],
      },
    ],
    projects: [
      {
        name: project,
        tech: skills.slice(0, 3).join(", "),
        link: "",
        bullets: [`Developed ${project} with ${s0} and ${s1}, serving 500+ users during a campus pilot`, `Designed core modules and automated tests, raising coverage to 80%`],
      },
    ],
    education: [{ degree: "B.Tech in Computer Science", school, start: "2022", end: "2026", score: "CGPA 8.5" }],
    certifications: [],
  };
  // Weaker demo profiles get the kind of resume problems the ATS check flags
  if (weak) {
    resume.personal.phone = "";
    resume.personal.linkedin = "";
    resume.skills = skills.slice(0, 5);
    resume.experience = [];
    resume.projects[0].bullets = [`Worked on ${project}`, "Made the frontend and backend"];
  }
  return resume;
}

const daysAgo = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return dayOf(d);
};

/** Replaces the demo accounts (and everything tied to them) in the connected database. */
export async function seedDemo({ log = console.log, admin = true } = {}) {
  const demo = { email: { $regex: `@${DOMAIN.replace(/\./g, "\\.")}$` } };
  const oldIds = (await User.find(demo).select("_id")).map((u) => u._id);
  const anyOf = (...fields) => ({ $or: fields.map((f) => ({ [f]: { $in: oldIds } })) });
  await Promise.all([
    Application.deleteMany(anyOf("recruiter", "student")),
    Interview.deleteMany(anyOf("user")),
    Attempt.deleteMany(anyOf("user")),
    Activity.deleteMany(anyOf("user")),
    BankProgress.deleteMany(anyOf("user")),
    Quiz.deleteMany(anyOf("user")),
    Pipeline.deleteMany(anyOf("recruiter", "candidate")),
    Job.deleteMany(anyOf("recruiter")),
    Project.deleteMany(anyOf("user")),
    Mentorship.deleteMany(anyOf("mentor", "student")),
    Goal.deleteMany(anyOf("mentor", "student")),
    Feedback.deleteMany(anyOf("mentor", "student")),
  ]);
  await TalentStats.deleteMany({ world: "demo" });
  const removed = await User.deleteMany(demo);
  log(`Removed ${removed.deletedCount} old demo accounts`);

  const passwordHash = await bcrypt.hash(PASSWORD, 10);
  const students = {}; // first name -> user
  for (const [name, role, school, skills, project, [readiness, coding, interview, mcq]] of STUDENTS) {
    const first = name.split(" ")[0];
    const email = `${first.toLowerCase()}@${DOMAIN}`;
    const resume = buildResume(name, email, role, school, skills, project, readiness < 70);
    const ats = scoreResume(resume, ROLE_KEYWORDS[role]);
    // Arjun has gone quiet for a few weeks, so the college and mentor portals flag him
    const quietDays = first === "Arjun" ? 19 : 0;
    const activeDays = [2, 1, 0].map((n) => daysAgo(quietDays + n));
    const createdAt = new Date(Date.now() - quietDays * 864e5);
    students[first] = await User.create({
      name,
      email,
      passwordHash,
      role: "student",
      openToRecruiters: true,
      level: readiness > 80 ? "advanced" : "intermediate",
      targetRole: role,
      onboarded: true,
      interests: [],
      resume,
      resumeAts: { ...ats, role, keywordSource: "role", suggestions: [], createdAt: new Date() },
      skillGap: { readiness, role, strongSkills: skills.slice(0, 4), missingSkills: [], summary: "Demo profile" },
      activities: [
        { kind: "coding", title: "Arrays challenge", score: coding, detail: { status: coding >= 80 ? "correct" : "partial" }, createdAt },
        { kind: "mcq", title: "Core concepts MCQ", score: mcq, createdAt },
        { kind: "interview", title: "Technical mock interview", score: interview, createdAt },
        { kind: "resume", title: `ATS check: ${role}`, score: ats.score, createdAt },
        { kind: "speech", title: "Tell me about yourself", score: Math.round((interview + mcq) / 2), detail: { wpm: 128 }, createdAt },
      ],
      activeDays,
    });
    log(`  student  ${email}  (ATS ${ats.score})`);
  }

  const recruiterEmail = `recruiter@${DOMAIN}`;
  const recruiter = await User.create({ name: "Demo Recruiter", email: recruiterEmail, passwordHash, role: "recruiter", company: "Demo Tech Pvt Ltd", onboarded: true });
  log(`  recruiter ${recruiterEmail}`);

  // A job and a hiring funnel in progress, so the recruiter portal isn't empty
  const [fullStack, dataJob] = await Job.create([
    {
      recruiter: recruiter._id,
      title: "Graduate Full Stack Engineer",
      role: "Full Stack Developer",
      type: "Full-time",
      pay: "8-12 LPA",
      skills: ["React", "Node.js", "MongoDB"],
      location: "Bengaluru",
      description: "Build features end to end on our hiring platform with a small product team. You'll ship to production in your first month.",
    },
    {
      recruiter: recruiter._id,
      title: "Data Analyst Intern",
      role: "Data Analyst",
      type: "Internship",
      pay: "30,000 a month",
      skills: ["SQL", "Python", "Power BI", "Statistics"],
      location: "Remote",
      description: "Six months with our analytics team: clean data, build dashboards and present findings to managers every week.",
    },
    {
      recruiter: recruiter._id,
      title: "Backend Developer (Java)",
      role: "Backend Developer",
      type: "Full-time",
      pay: "10-14 LPA",
      skills: ["Java", "Spring Boot", "PostgreSQL", "Docker"],
      location: "Hyderabad",
      description: "Design and run the services behind our payments product. Experience with REST APIs and SQL databases expected.",
    },
  ]);
  const inDays = (n, hour) => {
    const d = new Date(Date.now() + n * 86400000);
    d.setHours(hour, 0, 0, 0);
    return d;
  };
  const funnel = [
    ["Priya", "hired", ["shortlisted", "interview", "hired"], {}],
    ["Aarav", "interview", ["shortlisted", "interview"], { interviewAt: inDays(2, 11), interviewMode: "Online" }],
    ["Ananya", "interview", ["shortlisted", "interview"], { interviewAt: inDays(4, 15), interviewMode: "Onsite" }],
    ["Karthik", "shortlisted", ["shortlisted"], { notes: "Strong backend fundamentals; ask about caching." }],
    ["Divya", "shortlisted", ["shortlisted"], {}],
    ["Meera", "rejected", ["rejected"], {}],
  ];
  for (const [first, status, steps, extra] of funnel) {
    await Pipeline.create({
      recruiter: recruiter._id,
      candidate: students[first]._id,
      status,
      history: ["new", ...steps].map((s) => ({ status: s })),
      ...extra,
    });
  }
  // Two students applied themselves
  await Application.create([
    { job: fullStack._id, recruiter: recruiter._id, student: students.Arjun._id, note: "I built an event booking platform with React and Node.js and would love to grow on a product team." },
    { job: dataJob._id, recruiter: recruiter._id, student: students.Sneha._id, note: "I've built Power BI dashboards for retail sales data and enjoy presenting what the numbers mean." },
  ]);
  log(`  pipeline  ${funnel.length} candidates, 3 jobs, 2 applications`);

  // A verified placement cell; four IIT Hyderabad students confirmed the link
  const collegeEmail = `college@${DOMAIN}`;
  const college = await User.create({
    name: "IIT Hyderabad Placement Cell",
    email: collegeEmail,
    passwordHash,
    role: "college",
    company: "IIT Hyderabad",
    verified: true,
    onboarded: true,
  });
  for (const first of ["Priya", "Meera", "Arjun", "Divya"]) await User.updateOne({ _id: students[first]._id }, { college: college._id, collegeLinkedAt: new Date() });
  log(`  college   ${collegeEmail}  (IIT Hyderabad, 4 students linked)`);

  // A mentor with two active mentees (one assigned by an admin) and one pending invitation
  const mentorEmail = `mentor@${DOMAIN}`;
  const mentor = await User.create({ name: "Demo Mentor", email: mentorEmail, passwordHash, role: "mentor", company: "Demo Tech Pvt Ltd", onboarded: true });
  const now = new Date();
  await Mentorship.create([
    { mentor: mentor._id, student: students.Aarav._id, status: "active", invitedBy: "admin", acceptedAt: now },
    { mentor: mentor._id, student: students.Arjun._id, status: "active", invitedBy: "student", acceptedAt: now },
    { mentor: mentor._id, student: students.Ananya._id, status: "pending", invitedBy: "student" },
  ]);
  await Goal.create([
    { mentor: mentor._id, student: students.Aarav._id, title: "Add TypeScript tests to the placement tracker", detail: "Aim for 70% coverage on the API layer.", dueAt: inDays(10, 18) },
    { mentor: mentor._id, student: students.Aarav._id, title: "Two system design mock interviews", dueAt: inDays(21, 18) },
    { mentor: mentor._id, student: students.Arjun._id, title: "Get back on the roadmap: finish one stage", detail: "30 minutes a day is enough.", dueAt: inDays(-2, 18) },
    { mentor: mentor._id, student: students.Arjun._id, title: "Rewrite resume bullets with numbers", dueAt: inDays(7, 18), done: true, doneAt: now },
  ]);
  await Feedback.create([
    { mentor: mentor._id, student: students.Aarav._id, target: "resume", body: "Strong resume. Lead with the 30% time saving from your internship; it's your best line." },
    { mentor: mentor._id, student: students.Aarav._id, target: "speech", refTitle: "Tell me about yourself", body: "Good pace. Close with why you want this role rather than trailing off." },
    { mentor: mentor._id, student: students.Arjun._id, target: "general", body: "You've been away for a few weeks. Pick one small task this week and let's restart from there." },
  ]);
  log(`  mentor    ${mentorEmail}  (2 mentees, 1 pending invitation)`);

  if (admin) {
    const adminEmail = `admin@${DOMAIN}`;
    await User.create({ name: "Demo Admin", email: adminEmail, passwordHash, role: "admin", onboarded: true });
    log(`  admin     ${adminEmail}`);
  } else log("  admin     skipped: the demo password is public. Use `npm run create-user` for a real admin.");
  log(`\nAll demo accounts use the password: ${PASSWORD}`);
}

// `npm run seed`
if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  try {
    await connectDB();
    // Never put an admin with a published password into a real (non-embedded) database
    await seedDemo({ admin: !process.env.MONGODB_URI });
  } catch (err) {
    console.error(err);
    process.exitCode = 1;
  } finally {
    await disconnectDB();
  }
}
