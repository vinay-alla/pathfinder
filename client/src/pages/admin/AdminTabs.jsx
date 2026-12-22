import { NavLink } from "react-router-dom";
import { PageHeader } from "../../components/ui.jsx";

const TABS = [
  ["/app/admin", "Overview and users"],
  ["/app/admin/usage", "Usage"],
  ["/app/admin/sources", "Data sources"],
];

export default function AdminTabs({ title, subtitle }) {
  return (
    <>
      <PageHeader tag="Admin" title={title} subtitle={subtitle} />
      <nav aria-label="Admin pages" className="flex flex-wrap gap-2">
        {TABS.map(([to, label]) => (
          <NavLink key={to} to={to} end className={({ isActive }) => `rounded-full px-4 py-2 text-sm font-semibold ${isActive ? "bg-ink-900 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}>
            {label}
          </NavLink>
        ))}
      </nav>
    </>
  );
}
