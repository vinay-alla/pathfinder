import { Link } from "react-router-dom";
import { ArrowRight, BadgeCheck, Brain, Route as RouteIcon, Target } from "lucide-react";
import { Topo } from "../components/editorial.jsx";
import Logo from "../components/Logo.jsx";

const STEPS = [
  { icon: Target, title: "Target Goal & Profile", text: "Select your target career or dream company and sync your resume." },
  { icon: Brain, title: "AI Skill Analysis", text: "Get an evidence-based skill gap breakdown with company-specific weights." },
  { icon: RouteIcon, title: "Adaptive Learning", text: "Complete curated roadmap modules, coding challenges and mock interviews." },
  { icon: BadgeCheck, title: "Get Found", text: "Back your skills with real projects and choose whether recruiters can see you." },
];

const STATS = [
  ["149", "Interview problems on the DSA sheet"],
  ["41", "Coding problems that run in your browser"],
  ["28", "Target roles to plan for"],
  ["22", "Company readiness checks"],
];

export default function Landing() {
  return (
    <div className="bg-white">
      {/* Hero */}
      <section className="relative flex min-h-screen flex-col overflow-hidden bg-navy-950 text-white">
        {/* A contour map with the route drawing itself to the summit: the one animated moment */}
        <Topo tone="dark" className="absolute inset-0 h-full w-full opacity-70" />
        <div className="absolute inset-0 bg-gradient-to-b from-navy-950/30 via-transparent to-navy-950" />

        <header className="relative z-10 flex items-center justify-between p-6">
          <Logo light subtitle={false} />
          <nav aria-label="Main" className="flex items-center gap-4">
            <Link to="/live-jobs" className="text-sm font-semibold hover:underline">
              Live jobs
            </Link>
            <Link to="/login" className="rounded-xl border border-white/20 px-4 py-2 text-sm font-semibold hover:bg-white/10">
              Sign in
            </Link>
          </nav>
        </header>

        <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-6 text-center">
          <p className="mb-4 font-serif text-lg tracking-[0.5em] text-ink-100 md:text-2xl">LEARN · EXPLORE · GROW</p>
          <h1 className="bg-gradient-to-b from-white to-ink-200 bg-clip-text text-6xl font-extrabold tracking-tight text-transparent md:text-8xl">
            PATHFINDER
          </h1>
          <p className="mt-5 max-w-xl text-ink-100/80">
            Your AI employability operating system: find your skill gaps, follow a personalized roadmap, practice, and get placement-ready.
          </p>
          <Link
            to="/start"
            className="group mt-10 inline-flex items-center gap-3 rounded-full bg-white py-2 pr-2 pl-6 font-semibold text-navy-900 shadow-lg shadow-black/30"
          >
            Explore
            <span className="grid size-9 place-items-center rounded-full bg-aqua-400 text-onblaze transition group-hover:translate-x-1">
              <ArrowRight className="size-4" />
            </span>
          </Link>
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-6xl px-6 py-20">
        <h2 className="mb-10 text-center text-3xl font-extrabold text-navy-900">How Pathfinder works</h2>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(({ icon: Icon, title, text }, i) => (
            <div key={title} className="card transition hover:-translate-y-1 hover:shadow-md">
              <div className="mb-4 flex items-center justify-between">
                <span className="grid size-9 place-items-center rounded-full bg-ink-50 text-xs font-bold text-brand-600">0{i + 1}</span>
                <Icon className="size-5 text-brand-500" />
              </div>
              <h3 className="font-bold text-navy-900">{title}</h3>
              <p className="mt-1 text-sm text-slate-500">{text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* About */}
      <section className="mx-auto max-w-6xl px-6 pb-24">
        <div className="grid items-center gap-8 rounded-3xl bg-gradient-to-br from-navy-950 to-navy-800 p-8 text-white md:grid-cols-2 md:p-12">
          <div>
            <span className="chip bg-white/10 text-ink-200">ABOUT PATHFINDER</span>
            <h2 className="mt-4 text-3xl font-extrabold">Bridging the gap between academic learning and industry expectations.</h2>
            <p className="mt-4 text-sm text-ink-100/80">
              Pathfinder combines AI, real-time code evaluation, and company-specific employability scoring to give students a clear,
              actionable path to top tech placements.
            </p>
            <Link to="/start" className="btn mt-6 bg-white text-navy-900 hover:bg-ink-50">
              Join Pathfinder Today <ArrowRight className="size-4" />
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-4">
            {STATS.map(([n, l]) => (
              <div key={l} className="rounded-2xl border border-white/10 bg-white/5 p-5">
                <div className="text-3xl font-extrabold">{n}</div>
                <div className="mt-1 text-xs text-ink-200">{l}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-100 py-8 text-center text-sm text-slate-500">
        © {new Date().getFullYear()} Pathfinder ·{" "}
        <Link to="/privacy" className="font-semibold underline hover:text-slate-700">
          Privacy policy
        </Link>
      </footer>
    </div>
  );
}
