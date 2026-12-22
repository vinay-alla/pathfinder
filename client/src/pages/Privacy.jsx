import { useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import Logo from "../components/Logo.jsx";
import { Caps } from "../components/editorial.jsx";

// Keep this in step with the code: what User.js stores, who the college/mentor/recruiter routes show it to,
// and which outside services are called. Change the date whenever the meaning changes.
const UPDATED = "22 December 2026";
const CONTACT = "https://github.com/vinay-alla/pathfinder/issues";

const SECTIONS = [
  {
    title: "What we store",
    items: [
      ["Account", "Your name, email, role, and a scrambled (hashed) version of your password if you set one."],
      ["Google or GitHub sign-in", "Your name, email and account ID from that service, plus your GitHub username. We never see your Google or GitHub password, and we can't read your Gmail, Drive or private repositories."],
      ["Career details", "Your target role, level, study plan and resume, including any contact details you put in it."],
      ["Your work", "Practice results and the code you save, your mock interview answers, speeches and group discussions with the feedback they got, projects, notes, your daily plan and target date, and the days you were active."],
      ["Coding profiles you link", "If you add a GitHub or Codeforces username, we read that public profile from the site once a day until you unlink it in Settings. We only store a LeetCode link."],
      ["Job applications", "The jobs you apply to and any note you add for the recruiter."],
      ["People you work with", "Links to your college and mentors, goals and feedback from mentors, and recruiters' hiring stages, interview dates and notes."],
    ],
  },
  {
    title: "How we use it",
    text: "Only to run Pathfinder: to sign you in, build your roadmap, score your practice and show your progress. We don't sell your data, show ads or use tracking cookies. We count how often pages and features are used, as daily totals with no link to you, and skip browsers that ask not to be tracked. Information from Google or GitHub sign-in is used only to create your account and sign you in.",
  },
  {
    title: "Who can see it",
    items: [
      ["Recruiters", "If you turn on “Let recruiters find me”, every recruiter can see your name, email, scores, resume, skill gaps, project evidence and proven coding profiles. If you apply to a job, the recruiter who posted it can see the same, plus your note, until you withdraw."],
      ["Your college", "Only if you link to it. It sees your name, email, progress, recent activity and hiring stage, but not your resume or recruiters' notes."],
      ["Mentors", "Mentors you invite, or that an admin assigns to you. They see your name, email, progress, resume and projects."],
      ["Admins", "The people who run Pathfinder can manage accounts and have access to the database."],
    ],
  },
  {
    title: "AI features",
    text: "When you use an AI feature, the text it needs is sent to Google's Gemini service. That can include your resume text, code, interview answers, and your first name in group discussions. We use Gemini's free plan, so Google may use that text to improve its products and human reviewers may read it. Please leave out anything sensitive, such as your phone number, address or ID numbers.",
  },
  {
    title: "Other services we rely on",
    items: [
      ["Render and MongoDB Atlas", "Host the website and the database, in Singapore."],
      ["Google and GitHub", "Handle sign-in if you choose them. Google also serves our fonts, and GitHub provides your public repository list when you add your username."],
      ["Sentry", "If error reports are turned on, receives technical details when something breaks: the error and the code position. We remove your name, email, address on the site and what you typed, and ask it not to record your IP address."],
      ["GitHub Actions", "If nightly backups are turned on, keeps an encrypted copy of the database for 7 days."],
      ["Codeforces", "Provides your public rating and solved problems if you link it."],
      ["jsDelivr", "Delivers the Python tools when you run Python code. Your code runs in your own browser."],
      ["Your browser's speech service", "Turns your voice into text if you use the microphone. Some browsers, including Chrome, send the audio to their maker to do this. Pathfinder receives only the text."],
    ],
    after: "These services may process standard technical details, such as your IP address.",
  },
  {
    title: "On your device",
    text: "We use two cookies, only to keep you signed in for up to 7 days and to protect your account from forged requests. Your browser also remembers your theme. Clearing this site's data in your browser removes these.",
  },
  {
    title: "Keeping and deleting your data",
    text: "We keep your data until you delete your account. In Settings you can download a copy, hide your profile from recruiters, or delete your account. Deleting it permanently removes your profile, resume, projects, scores, saved practice sessions, job applications, mentor feedback and recruiter entries from our database. It can't recall text already sent to an AI service, and encrypted backups keep a copy for up to 7 more days. Daily usage totals, which don't identify anyone, are kept for 180 days.",
  },
  {
    title: "Age",
    text: "Pathfinder is for people aged 18 and over. Please don't create an account if you're younger.",
  },
  {
    title: "Security",
    text: "Connections to the live site are encrypted and passwords are hashed. No website is perfectly secure, so use a password you don't use anywhere else.",
  },
];

export default function Privacy() {
  useEffect(() => {
    const before = document.title;
    document.title = "Privacy policy · Pathfinder";
    return () => {
      document.title = before;
    };
  }, []);

  return (
    <div className="min-h-screen px-4 py-8 sm:py-12">
      <main className="glass mx-auto max-w-3xl space-y-8 rounded-[2rem] p-6 sm:p-10">
        <Link to="/" aria-label="Pathfinder home" className="inline-block">
          <Logo subtitle={false} />
        </Link>
        <header>
          <Caps className="text-ink-600">Updated {UPDATED}</Caps>
          <h1 className="mt-2 text-3xl font-black tracking-[-0.03em] text-ink-950">Privacy policy</h1>
          <p className="mt-3 text-slate-600">
            Pathfinder is a free student project that helps you prepare for placements. This page explains what it stores about you, who can see it and how to remove it.
          </p>
        </header>

        {SECTIONS.map(({ title, text, items, after }) => (
          <section key={title} className="space-y-3">
            <h2 className="text-lg font-bold text-ink-900">{title}</h2>
            {text && <p className="text-slate-600">{text}</p>}
            {items && (
              <dl className="space-y-3">
                {items.map(([term, detail]) => (
                  <div key={term}>
                    <dt className="font-semibold text-ink-900">{term}</dt>
                    <dd className="text-slate-600">{detail}</dd>
                  </div>
                ))}
              </dl>
            )}
            {after && <p className="text-slate-600">{after}</p>}
          </section>
        ))}

        <section className="space-y-3">
          <h2 className="text-lg font-bold text-ink-900">Changes and questions</h2>
          <p className="text-slate-600">
            If this policy changes, we'll update this page and its date. For questions,{" "}
            <a className="font-semibold text-ink-700 underline" href={CONTACT} target="_blank" rel="noreferrer">
              open an issue on GitHub
            </a>
            . Issues are public, so please don't include personal information.
          </p>
        </section>

        <Link to="/login" className="flex items-center gap-1.5 text-sm font-semibold text-ink-700 hover:text-ink-900">
          <ArrowLeft className="size-4" /> Back to sign in
        </Link>
      </main>
    </div>
  );
}
