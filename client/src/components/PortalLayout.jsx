import { Suspense, useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  BarChart3,
  BookOpen,
  Briefcase,
  Building2,
  HeartHandshake,
  Bot,
  ChevronDown,
  Code2,
  ListChecks,
  FileText,
  FolderGit2,
  GraduationCap,
  Home,
  KanbanSquare,
  LayoutDashboard,
  LogOut,
  Map,
  Menu,
  Settings,
  ShieldCheck,
  MessagesSquare,
  Target,
  Users,
  X,
  TrendingUp,
  Sun,
  Moon,
  Monitor,
} from "lucide-react";
import Logo from "./Logo.jsx";
import ErrorBoundary from "./ErrorBoundary.jsx";
import Spinner from "./Spinner.jsx";
import AccountNotice from "./AccountNotice.jsx";
import NotificationBell from "./NotificationBell.jsx";
import LiveIndicator from "./LiveIndicator.jsx";
import { useAuth } from "../lib/auth.jsx";
import { useTheme } from "../lib/theme.js";
import { isAdmin, portalOf } from "../lib/roles.js";

const RECRUITER_NAV = [
  { to: "/app", label: "Recruiter Dashboard", icon: LayoutDashboard, end: true },
  { to: "/app/pipeline", label: "Interview Pipeline", icon: KanbanSquare },
  { to: "/app/analytics", label: "Talent Analytics", icon: BarChart3 },
];

const COLLEGE_NAV = [
  { to: "/app", label: "Cohort Dashboard", icon: LayoutDashboard, end: true },
  { to: "/app/students", label: "Students", icon: Users },
];

const MENTOR_NAV = [{ to: "/app", label: "My Mentees", icon: Users, end: true }];

const ADMIN_NAV = { to: "/app/admin", label: "Admin Console", icon: ShieldCheck };

// Grouped the way a student moves: plan the route, walk it, then reach the job
const STUDENT_NAV = [
  { to: "/app", label: "Home Hub", icon: Home, end: true, group: "Plan" },
  { to: "/app/skill-gap", label: "Skill Gap", icon: Target },
  { to: "/app/roadmap", label: "Roadmap", icon: Map },
  { to: "/app/progress", label: "Progress", icon: TrendingUp },
  { to: "/app/learn", label: "Learn Module", icon: BookOpen, group: "Learn and practise" },
  { to: "/app/practice", label: "Practice Lab", icon: Code2 },
  { to: "/app/dsa", label: "DSA Practice", icon: ListChecks },
  { to: "/app/projects", label: "Project Library", icon: FolderGit2 },
  { to: "/app/communication", label: "Communication Lab", icon: MessagesSquare },
  { to: "/app/interview", label: "AI Mock Interview", icon: Bot },
  { to: "/app/resume", label: "ATS Resume", icon: FileText, group: "Get hired" },
  { to: "/app/jobs", label: "Jobs", icon: Briefcase },
  { to: "/app/mentoring", label: "Mentors & College", icon: HeartHandshake },
];

// Per portal: sidebar links, sidebar icon and the header badge (students get the notification bell instead)
const PORTALS = {
  student: { nav: STUDENT_NAV, icon: GraduationCap },
  recruiter: { nav: RECRUITER_NAV, icon: Briefcase, badge: "Recruiter Portal" },
  college: { nav: COLLEGE_NAV, icon: Building2, badge: "Placement Cell" },
  mentor: { nav: MENTOR_NAV, icon: HeartHandshake, badge: "Mentor Portal" },
};

export default function PortalLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const portal = PORTALS[portalOf(user)];
  const NAV = isAdmin(user) ? [...portal.nav, ADMIN_NAV] : portal.nav;
  const PortalIcon = portal.icon;
  const [theme, setTheme] = useTheme();

  // Escape closes the account menu and the mobile drawer
  useEffect(() => {
    if (!menu && !open) return;
    const onKey = (e) => {
      if (e.key === "Escape") {
        setMenu(false);
        setOpen(false);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [menu, open]);

  const sidebar = (
    <nav aria-label="Main" className="flex h-full flex-col gap-0.5 overflow-y-auto p-4">
      <div className="mb-2 flex items-center gap-2 px-3 text-xs font-semibold text-slate-500 capitalize">
        <PortalIcon className="size-4" /> {user.role} portal
      </div>
      {NAV.map(({ to, label, icon: Icon, end, group }) => [
        group && (
          <div key={group} className="px-3 pt-4 pb-1 text-xs font-semibold text-slate-500">
            {group}
          </div>
        ),
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={() => setOpen(false)}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
              isActive ? "relative bg-ink-50 font-semibold text-ink-900 before:absolute before:inset-y-2 before:-left-3 before:w-1.5 before:rounded-r before:bg-aqua-400" : "text-slate-600 hover:bg-slate-100"
            }`
          }
        >
          <Icon className="size-4" />
          <span className="flex-1">{label}</span>
        </NavLink>,
      ])}
      <ThemeSwitch theme={theme} onChange={setTheme} />
    </nav>
  );

  return (
    <div className="min-h-screen">
      <a href="#main" className="sr-only rounded-full bg-ink-900 px-4 py-2 text-sm font-semibold text-white focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50">
        Skip to content
      </a>
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur md:px-6">
        <div className="flex items-center gap-3">
          <button className="rounded-lg p-2 hover:bg-ink-50 lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu">
            <Menu className="size-5" />
          </button>
          <Logo />
        </div>
        <div className="flex items-center gap-3">
          {portal.badge && (
            <span className="chip hidden gap-1 border border-ink-200 bg-ink-50 py-1 text-ink-700 sm:inline-flex">
              <PortalIcon className="size-3.5" /> {portal.badge}
            </span>
          )}
          <LiveIndicator />
          {["student", "recruiter", "college"].includes(user.role) && <NotificationBell role={user.role} />}
          <div className="relative">
            <button
              className="flex items-center gap-2 rounded-xl px-2 py-1 hover:bg-slate-100"
              onClick={() => setMenu((m) => !m)}
              aria-haspopup="menu"
              aria-expanded={menu}
            >
              <div aria-hidden="true" className="grid size-8 place-items-center rounded-full bg-navy-900 text-sm font-bold text-white">
                {user.name[0]?.toUpperCase()}
              </div>
              <div className="hidden text-left leading-tight sm:block">
                <div className="text-sm font-semibold">{user.name}</div>
                <div className="text-xs text-slate-500 capitalize">{user.role}</div>
              </div>
              <ChevronDown className="size-4 text-slate-500" />
              <span className="sr-only">Account menu</span>
            </button>
            {menu && <button type="button" tabIndex={-1} aria-label="Close menu" className="fixed inset-0 z-10 cursor-default" onClick={() => setMenu(false)} />}
            {menu && (
              <div role="menu" className="glass-strong absolute right-0 z-20 mt-3 w-48 rounded-2xl p-1.5">
                <NavLink
                  role="menuitem"
                  to="/app/settings"
                  onClick={() => setMenu(false)}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-ink-50/60"
                >
                  <Settings className="size-4" /> Settings
                </NavLink>
                <button
                  role="menuitem"
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-red-700 hover:bg-red-50"
                  onClick={() => {
                    logout();
                    navigate("/login");
                  }}
                >
                  <LogOut className="size-4" /> Sign out
                </button>
              </div>
            )}
          </div>
        </div>
      </header>
      <AccountNotice />

      <div className="flex">
        <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-64 shrink-0 border-r border-slate-200 bg-white lg:block">{sidebar}</aside>

        {open && (
          <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
            <button type="button" tabIndex={-1} aria-label="Close menu" className="theme-fixed absolute inset-0 cursor-default bg-ink-950/40 backdrop-blur-sm" onClick={() => setOpen(false)} />
            <aside className="absolute inset-y-0 left-0 w-72 bg-white shadow-xl">
              <button className="absolute top-3 right-3 z-10 rounded-lg p-2 hover:bg-slate-100" onClick={() => setOpen(false)} aria-label="Close menu">
                <X className="size-5" />
              </button>
              <div className="h-full pt-10">{sidebar}</div>
            </aside>
          </div>
        )}

        <main id="main" tabIndex={-1} className="min-w-0 flex-1 p-4 outline-none md:p-8">
          <div className="mx-auto max-w-6xl">
            <ErrorBoundary resetKey={location.pathname}>
              {/* Pages are code-split; show a spinner while one downloads */}
              <Suspense fallback={<div className="grid h-64 place-items-center"><Spinner /></div>}>
                <Outlet />
              </Suspense>
            </ErrorBoundary>
          </div>
        </main>
      </div>
    </div>
  );
}

const THEMES = [
  ["light", "Light", Sun],
  ["dark", "Dark", Moon],
  ["system", "Match device", Monitor],
];

function ThemeSwitch({ theme, onChange }) {
  return (
    <div role="radiogroup" aria-label="Theme" className="mt-auto flex gap-1 rounded-xl border border-slate-200 p-1 pt-1">
      {THEMES.map(([id, label, Icon]) => (
        <button
          key={id}
          role="radio"
          aria-checked={theme === id}
          title={label}
          onClick={() => onChange(id)}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs transition-colors ${theme === id ? "bg-slate-100 font-semibold text-ink-900" : "text-slate-500 hover:text-slate-700"}`}
        >
          <Icon className="size-3.5" />
          <span className={id === "system" ? "sr-only" : ""}>{label}</span>
        </button>
      ))}
    </div>
  );
}
