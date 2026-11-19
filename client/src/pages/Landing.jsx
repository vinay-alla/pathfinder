import { Link } from "react-router-dom";
import { ArrowRight, Search } from "lucide-react";
import Logo from "../components/Logo.jsx";
import { Bloom, Caps, FlutedGlass, MotionFilters, MotionType, Rule } from "../components/editorial.jsx";

const STEPS = [
  ["Target goal & profile", "Choose your target career or dream company and bring in your resume."],
  ["AI skill analysis", "An evidence-based skill gap breakdown with company-specific weights."],
  ["Adaptive learning", "Roadmap modules, coding challenges and mock interviews tuned to you."],
  ["Recruiter verified", "Earn a verified employability score and get matched with recruiters."],
];

const STATS = [
  ["82%", "Avg employability index"],
  ["20+", "Tech skill roadmaps"],
  ["500+", "Hiring partners"],
  ["50k+", "Active students"],
];

const NAV = [
  ["Explore", "/start"],
  ["Method", "#method"],
  ["About", "#about"],
  ["Sign in", "/login"],
];

function NavLink({ label, to }) {
  const cls = "text-[10px] font-semibold tracking-[0.28em] uppercase text-aubergine-900 transition hover:text-marigold-700";
  return to.startsWith("#") ? (
    <a href={to} className={cls}>
      {label}
    </a>
  ) : (
    <Link to={to} className={cls}>
      {label}
    </Link>
  );
}

export default function Landing() {
  return (
    <div className="bg-ice-100 text-aubergine-950">
      <MotionFilters />
      {/* ───────────── Hero ───────────── */}
      <section className="relative isolate flex min-h-[100svh] flex-col overflow-hidden">
        {/* Artwork */}
        <Bloom className="bloom-drift absolute -right-24 top-6 z-0 h-[88%] w-auto max-w-none opacity-95 sm:right-[2%] md:right-[8%] lg:right-[14%]" />

        {/* Headline (sits under the glass so the columns slice it) */}
        <div className="motion-in pointer-events-none absolute inset-x-0 top-[24%] z-10 px-5 font-black leading-[0.82] tracking-[-0.055em] select-none sm:px-10 md:top-[19%]">
          <h1 className="sr-only">Learn, explore, grow with Pathfinder</h1>
          <div aria-hidden className="text-[clamp(4.2rem,15vw,13.5rem)]">
            <MotionType>Learn</MotionType>
          </div>
          <div aria-hidden className="pl-[14vw] text-[clamp(4.2rem,15vw,13.5rem)]" style={{ animationDelay: "120ms" }}>
            <MotionType>explore,</MotionType>
          </div>
          <div aria-hidden className="pl-[34vw] text-[clamp(4.2rem,15vw,13.5rem)]">
            <MotionType>grow.</MotionType>
          </div>
        </div>

        <FlutedGlass columns={10} className="z-20 hidden md:flex" />
        <FlutedGlass columns={5} className="z-20 md:hidden" />

        {/* Top bar */}
        <header className="relative z-30 mx-5 flex items-center justify-between border-b border-aubergine-950/80 py-4 sm:mx-10">
          <Logo subtitle={false} />
          <nav className="hidden items-center gap-10 md:flex">
            {NAV.map(([l, to]) => (
              <NavLink key={l} label={l} to={to} />
            ))}
            <Search className="size-4 text-aubergine-900" aria-hidden />
          </nav>
          <Link to="/login" className="text-[10px] font-semibold tracking-[0.28em] text-aubergine-900 uppercase md:hidden">
            Sign in
          </Link>
        </header>

        {/* Side notes */}
        <div className="relative z-30 flex flex-1 justify-between px-5 pt-8 sm:px-10">
          <div className="text-aubergine-900">
            <Caps className="leading-[1.9]">
              AI placement
              <br />
              co-pilot
            </Caps>
            <Rule className="mt-3" />
          </div>
          <div className="hidden text-right text-aubergine-900 lg:block lg:pt-[24vh]">
            <Caps className="text-left leading-[1.9]">
              Skills
              <br />
              Roadmaps
              <br />
              Practice
              <br />A brighter
              <br />
              career
            </Caps>
            <Rule className="mt-3" />
          </div>
        </div>

        {/* Bottom-left call to action */}
        <div className="relative z-30 flex items-end justify-between px-5 pb-8 sm:px-10">
          <div className="max-w-[15rem]">
            <p className="text-xs leading-relaxed font-medium text-aubergine-900">
              A focused space for sharper skills, honest feedback and brighter placement days.
            </p>
            <Link to="/start" className="group mt-6 flex items-center gap-4 text-aubergine-900">
              <span className="grid size-11 place-items-center rounded-full border border-aubergine-900 transition group-hover:border-marigold-600 group-hover:bg-marigold-500">
                <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
              </span>
              <Caps className="leading-[1.7]">
                Explore
                <br />
                the journey
              </Caps>
            </Link>
          </div>
          <div aria-hidden className="hidden flex-col gap-1 sm:flex">
            {[0, 1, 2, 3, 4].map((i) => (
              <span key={i} className={`h-px w-4 ${i === 0 ? "bg-marigold-600" : "bg-aubergine-900/60"}`} />
            ))}
          </div>
        </div>
      </section>

      {/* ───────────── Method ───────────── */}
      <section id="method" className="mx-5 border-t border-aubergine-950/80 py-16 sm:mx-10 md:py-24">
        <div className="grid gap-10 md:grid-cols-[14rem_1fr]">
          <div className="text-aubergine-900">
            <Caps>The method</Caps>
            <Rule className="mt-3" />
            <h2 className="mt-6 text-3xl leading-[0.95] font-black tracking-[-0.04em] text-aubergine-950 md:text-4xl">
              Four calm
              <br />
              steps to ready.
            </h2>
          </div>
          <ol className="grid border-aubergine-950/15 sm:grid-cols-2 sm:gap-x-6 lg:grid-cols-4 lg:gap-x-0 lg:border-l">
            {STEPS.map(([title, text], i) => (
              <li key={title} className="border-t border-aubergine-950/15 py-6 sm:pr-6 lg:border-t-0 lg:border-r lg:px-6 lg:py-2">
                <span className="text-5xl font-black tracking-[-0.06em] text-marigold-600">0{i + 1}</span>
                <h3 className="mt-4 text-sm font-bold tracking-tight text-aubergine-950">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ───────────── About ───────────── */}
      <section id="about" className="px-5 pb-16 sm:px-10 md:pb-24">
        <div className="relative isolate overflow-hidden rounded-[2rem] bg-aubergine-950 px-6 py-14 text-white md:px-14 md:py-20">
          <Bloom grain={false} className="absolute -right-10 -bottom-24 -z-10 h-[130%] w-auto max-w-none opacity-70" />
          <FlutedGlass columns={8} tone="dark" className="-z-10" />
          <div className="grid items-end gap-12 md:grid-cols-[1.3fr_1fr]">
            <div>
              <Caps className="text-marigold-300">About Pathfinder</Caps>
              <Rule className="mt-3 text-marigold-300" />
              <h2 className="mt-6 text-4xl leading-[0.92] font-black tracking-[-0.045em] md:text-6xl">
                Bridging learning
                <br />
                and <span className="text-marigold-400">industry.</span>
              </h2>
              <p className="mt-6 max-w-md text-sm leading-relaxed text-aubergine-100/85">
                Pathfinder combines AI, real-time code evaluation and company-specific employability scoring to give students a clear,
                actionable path to top tech placements.
              </p>
              <Link to="/start" className="btn-accent mt-8">
                Join Pathfinder today <ArrowRight className="size-4" />
              </Link>
            </div>
            <dl className="grid grid-cols-2 border-t border-white/15">
              {STATS.map(([n, l], i) => (
                <div key={l} className={`border-b border-white/15 py-6 ${i % 2 === 0 ? "pr-4" : "border-l pl-6"}`}>
                  <dt className="sr-only">{l}</dt>
                  <dd>
                    <div className="text-4xl font-black tracking-[-0.05em]">{n}</div>
                    <Caps className="mt-2 text-aubergine-200">{l}</Caps>
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      <footer className="mx-5 flex flex-wrap items-center justify-between gap-4 border-t border-aubergine-950/80 py-6 text-aubergine-900 sm:mx-10">
        <Logo subtitle={false} />
        <Caps>© {new Date().getFullYear()} Pathfinder · Learn · Explore · Grow</Caps>
      </footer>
    </div>
  );
}
