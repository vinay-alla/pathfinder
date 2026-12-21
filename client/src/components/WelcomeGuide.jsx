import { useState } from "react";
import { CalendarCheck, Code2, Send } from "lucide-react";
import Modal from "./Modal.jsx";

const STEPS = [
  { icon: CalendarCheck, title: "Follow today's plan", text: "Each day you get a short list sized to your study time, aimed at your weakest areas. It ticks itself off as you work." },
  { icon: Code2, title: "Practise for real scores", text: "Quizzes, coding problems, mock interviews and speaking practice are checked by the server, so your scores mean something to recruiters." },
  { icon: Send, title: "Get found, or apply", text: "Build your resume, then let recruiters find you or apply to jobs that fit. You choose who sees your profile." },
];

const seenKey = (id) => `pf_welcomed_${id}`;
const seen = (id) => {
  try {
    return !!localStorage.getItem(seenKey(id));
  } catch {
    return true;
  }
};

/** A one-time welcome for a student's first visit. */
export default function WelcomeGuide({ user }) {
  const [open, setOpen] = useState(() => user.role === "student" && !user.isDemo && !seen(user._id || user.id));
  if (!open) return null;
  const close = () => {
    try {
      localStorage.setItem(seenKey(user._id || user.id), "1");
    } catch {
      /* it may show again next time */
    }
    setOpen(false);
  };
  return (
    <Modal label="Welcome to Pathfinder" onClose={close} className="glass-strong w-full max-w-lg rounded-3xl">
      <div className="space-y-5 p-7">
        <div>
          <h2 className="text-2xl font-extrabold text-ink-900">Welcome, {user.name.split(" ")[0]}</h2>
          <p className="mt-1 text-slate-600">Pathfinder plans a route from where you are to your first job. Here's how it works.</p>
        </div>
        <ol className="space-y-4">
          {STEPS.map(({ icon: Icon, title, text }, i) => (
            <li key={title} className="flex gap-4">
              <span className="relative grid size-10 shrink-0 place-items-center rounded-xl bg-ink-50 text-ink-700">
                <Icon className="size-5" />
                <span className="absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-full bg-aqua-400 text-[11px] font-bold text-onblaze">{i + 1}</span>
              </span>
              <div>
                <h3 className="font-bold text-ink-900">{title}</h3>
                <p className="text-sm text-slate-600">{text}</p>
              </div>
            </li>
          ))}
        </ol>
        <button className="btn-accent w-full" onClick={close}>
          Show me today's plan
        </button>
      </div>
    </Modal>
  );
}
