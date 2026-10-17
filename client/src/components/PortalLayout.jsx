import { Suspense, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  BarChart3,
  BookOpen,
  Briefcase,
  Bot,
  ChevronDown,
  Code2,
  FileText,
  Flame,
  FolderGit2,
  GraduationCap,
  Home,
  KanbanSquare,
  LayoutDashboard,
  LogOut,
  Map,
  Menu,
  Settings,
  MessagesSquare,
  Target,
  X,
} from "lucide-react";
import Logo from "./Logo.jsx";
import ErrorBoundary from "./ErrorBoundary.jsx";
import Spinner from "./Spinner.jsx";
import { useAuth } from "../lib/auth.jsx";

export const isRecruiter = (user) => user.role === "recruiter" || user.role === "admin";

const RECRUITER_NAV = [
  { to: "/app", label: "Recruiter Dashboard", icon: LayoutDashboard, end: true },
  { to: "/app/pipeline", label: "Interview Pipeline", icon: KanbanSquare },
  { to: "/app/analytics", label: "Talent Analytics", icon: BarChart3 },
];

const STUDENT_NAV = [
  { to: "/app", label: "Home Hub", icon: Home, end: true },
  { to: "/app/skill-gap", label: "Skill Gap", icon: Target },
  { to: "/app/roadmap", label: "Roadmap", icon: Map },
  { to: "/app/learn", label: "Learn Module", icon: BookOpen },
  { to: "/app/practice", label: "Practice Lab", icon: Code2 },
  { to: "/app/projects", label: "Project Library", icon: FolderGit2 },
  { to: "/app/communication", label: "Communication Lab", icon: MessagesSquare },
  { to: "/app/resume", label: "ATS Resume", icon: FileText },
  { to: "/app/interview", label: "AI Mock Interview", icon: Bot },
];

export default function PortalLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const recruiter = isRecruiter(user);
  const NAV = recruiter ? RECRUITER_NAV : STUDENT_NAV;

  const sidebar = (
    <nav className="flex h-full flex-col gap-1 p-4">
      <div className="mb-3 flex items-center gap-2 px-2 text-xs font-bold tracking-wider text-navy-900 uppercase">
        {recruiter ? <Briefcase className="size-4" /> : <GraduationCap className="size-4" />} {user.role} portal
      </div>
      {NAV.map(({ to, label, icon: Icon, end, soon }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={() => setOpen(false)}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
              isActive ? "bg-gradient-to-r from-navy-900 to-brand-600 text-white shadow" : "text-slate-600 hover:bg-slate-100"
            }`
          }
        >
          <Icon className="size-4" />
          <span className="flex-1">{label}</span>
          {soon && <span className="chip bg-slate-100 text-[9px] text-slate-400">SOON</span>}
        </NavLink>
      ))}
      <div className="mt-auto rounded-xl bg-slate-50 p-3 text-xs">
        <div className="font-bold text-navy-900">Pathfinder OS</div>
        <div className="text-brand-500">AI Employability OS</div>
      </div>
    </nav>
  );

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur md:px-6">
        <div className="flex items-center gap-3">
          <button className="rounded-lg p-2 hover:bg-slate-100 lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu">
            <Menu className="size-5" />
          </button>
          <Logo />
        </div>
        <div className="flex items-center gap-3">
          {recruiter ? (
            <span className="chip hidden gap-1 border border-blue-200 bg-blue-50 py-1 text-brand-600 sm:inline-flex">
              <Briefcase className="size-3.5" /> Recruiter Portal
            </span>
          ) : (
            <span className="chip hidden gap-1 border border-orange-200 bg-orange-50 py-1 text-orange-600 sm:inline-flex">
              <Flame className="size-3.5" /> Streak
            </span>
          )}
          <div className="relative">
            <button className="flex items-center gap-2 rounded-xl px-2 py-1 hover:bg-slate-100" onClick={() => setMenu((m) => !m)}>
              <div className="grid size-8 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-navy-900 text-sm font-bold text-white">
                {user.name[0]?.toUpperCase()}
              </div>
              <div className="hidden text-left leading-tight sm:block">
                <div className="text-sm font-semibold">{user.name}</div>
                <div className="text-[10px] font-semibold text-slate-400 uppercase">{user.role}</div>
              </div>
              <ChevronDown className="size-4 text-slate-400" />
            </button>
            {menu && <div className="fixed inset-0 z-10" onClick={() => setMenu(false)} />}
            {menu && (
              <div className="absolute right-0 z-20 mt-2 w-44 rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
                <NavLink
                  to="/app/settings"
                  onClick={() => setMenu(false)}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
                >
                  <Settings className="size-4" /> Settings
                </NavLink>
                <button
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-red-600 hover:bg-red-50"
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

      <div className="flex">
        <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-64 shrink-0 border-r border-slate-200 bg-white lg:block">{sidebar}</aside>

        {open && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <div className="absolute inset-0 bg-black/30" onClick={() => setOpen(false)} />
            <aside className="absolute inset-y-0 left-0 w-72 bg-white shadow-xl">
              <button className="absolute top-3 right-3 rounded-lg p-2 hover:bg-slate-100" onClick={() => setOpen(false)} aria-label="Close menu">
                <X className="size-5" />
              </button>
              <div className="pt-10 h-full">{sidebar}</div>
            </aside>
          </div>
        )}

        <main className="min-w-0 flex-1 p-4 md:p-8">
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
