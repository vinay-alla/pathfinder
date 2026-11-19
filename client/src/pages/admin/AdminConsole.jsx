import { useCallback, useEffect, useState } from "react";
import { Activity, Ban, BadgeCheck, CheckCircle2, ChevronLeft, ChevronRight, CircleAlert, HeartHandshake, Search, ShieldCheck, Trash2, Users, X } from "lucide-react";
import { api } from "../../lib/api.js";
import { useAuth } from "../../lib/auth.jsx";
import { ErrorNote, LoadingButton, PageHeader, Select } from "../../components/ui.jsx";
import Modal from "../../components/Modal.jsx";
import Spinner from "../../components/Spinner.jsx";

const ROLES = ["student", "recruiter", "college", "mentor", "admin"];
const fmtDay = (d) => new Date(d + "T00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" });

export default function AdminConsole() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api("/admin/stats").then(setStats).catch((e) => setError(e.message));
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader tag="Admin" title="Admin Console" subtitle="Platform health, growth and user management." />
      <ErrorNote error={error} />
      {stats ? <Overview s={stats} /> : !error && <div className="grid h-40 place-items-center"><Spinner /></div>}
      <UserTable />
    </div>
  );
}

function Overview({ s }) {
  const tiles = [
    ["Total users", s.users.total, Users],
    ["Active this week", s.users.active7, Activity],
    ["Students / recruiters", `${s.users.roles.student} / ${s.users.roles.recruiter}`, Users],
    ["Projects completed", `${s.projects.completed} / ${s.projects.total}`, CheckCircle2],
  ];
  const services = [
    ["Database", s.services.database, "Connected", "Down"],
    ["Gemini AI", s.services.ai, "Live", "Sample responses"],
    ["Email", s.services.email, "SMTP configured", "Console only"],
  ];
  const max = Math.max(1, ...s.signups.map((d) => d.signups));
  const total30 = s.signups.reduce((a, d) => a + d.signups, 0);

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {tiles.map(([label, value, Icon]) => (
          <div key={label} className="card">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 uppercase">
              <Icon className="size-3.5 text-aubergine-600" /> {label}
            </div>
            <div className="mt-2 text-3xl font-black tracking-tight text-aubergine-950">{value}</div>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="card lg:col-span-2">
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="font-bold text-aubergine-900">New sign-ups</h2>
            <span className="text-xs text-slate-500">{total30} in the last 30 days</span>
          </div>
          {/* Single-series bars; each bar has a hover tooltip, and the summary is announced for screen readers */}
          <p className="sr-only">
            {s.signups.map((d) => `${fmtDay(d.day)}: ${d.signups}`).join(", ")}
          </p>
          <div aria-hidden className="flex h-40 items-end gap-[3px]">
            {s.signups.map((d) => (
              <div key={d.day} className="group relative flex h-full flex-1 items-end">
                <div
                  className="w-full rounded-t-[4px] bg-aubergine-600 transition group-hover:bg-marigold-500"
                  style={{ height: d.signups ? `max(${(d.signups / max) * 100}%, 4px)` : "2px", opacity: d.signups ? 1 : 0.25 }}
                />
                <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 rounded-lg bg-aubergine-950 px-2 py-1 text-[11px] whitespace-nowrap text-white group-hover:block">
                  {fmtDay(d.day)}: {d.signups}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-2 flex justify-between text-[11px] text-slate-500">
            <span>{fmtDay(s.signups[0].day)}</span>
            <span>Today</span>
          </div>
        </div>
        <div className="card space-y-3">
          <h2 className="font-bold text-aubergine-900">Services</h2>
          {services.map(([name, ok, good, bad]) => (
            <div key={name} className="flex items-center justify-between rounded-2xl bg-white/50 px-3 py-2.5 text-sm">
              <span className="font-medium text-aubergine-950">{name}</span>
              <span className={`flex items-center gap-1 text-xs font-semibold ${ok ? "text-emerald-700" : "text-amber-700"}`}>
                {ok ? <CheckCircle2 className="size-3.5" /> : <CircleAlert className="size-3.5" />} {ok ? good : bad}
              </span>
            </div>
          ))}
          <div className="flex items-center justify-between px-1 pt-1 text-xs text-slate-500">
            <span>Suspended accounts</span>
            <b className="text-aubergine-950">{s.users.disabled}</b>
          </div>
        </div>
      </div>
    </>
  );
}

function UserTable() {
  const { user: me } = useAuth();
  const [q, setQ] = useState("");
  const [role, setRole] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [assignFor, setAssignFor] = useState(null);

  const load = useCallback(() => {
    const params = new URLSearchParams({ q, role, page: String(page) });
    return api(`/admin/users?${params}`).then(setData).catch((e) => setError(e.message));
  }, [q, role, page]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  const update = async (u, patch) => {
    setBusyId(u.id);
    setError("");
    try {
      await api(`/admin/users/${u.id}`, { method: "PATCH", body: patch });
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyId("");
    }
  };

  return (
    <div className="card space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="flex items-center gap-2 font-bold text-aubergine-900">
          <ShieldCheck className="size-5 text-aubergine-600" /> Users {data && <span className="text-sm font-normal text-slate-500">({data.total})</span>}
        </h2>
        <div className="flex flex-wrap gap-2">
          <label className="relative">
            <span className="sr-only">Search users</span>
            <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-500" />
            <input
              className="input w-60 pl-9"
              placeholder="Search name or email"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
            />
          </label>
          <div className="w-40">
            <Select
              value={role}
              onChange={(v) => {
                setRole(v);
                setPage(1);
              }}
              options={[["", "All roles"], ...ROLES.map((r) => [r, r[0].toUpperCase() + r.slice(1)])]}
            />
          </div>
        </div>
      </div>
      <ErrorNote error={error} />

      {!data ? (
        <div className="grid h-32 place-items-center">
          <Spinner />
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="text-left text-[11px] text-slate-500 uppercase">
              <tr>
                <th className="px-3 py-2 font-semibold">User</th>
                <th className="px-3 py-2 font-semibold">Role</th>
                <th className="px-3 py-2 font-semibold">Status</th>
                <th className="px-3 py-2 font-semibold">Joined</th>
                <th className="px-3 py-2 font-semibold">Last active</th>
                <th className="px-3 py-2 font-semibold">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-aubergine-950/10">
              {data.users.map((u) => {
                const self = u.id === me._id;
                return (
                  <tr key={u.id} className={u.disabled ? "opacity-60" : ""}>
                    <td className="px-3 py-3">
                      <div className="font-semibold text-aubergine-950">
                        {u.name} {self && <span className="chip ml-1 bg-marigold-50 text-marigold-800">You</span>}
                      </div>
                      <div className="text-xs text-slate-500">{u.email}</div>
                      {u.role === "college" && <div className="text-xs text-aubergine-600">{u.company || "Institution name not set"}</div>}
                    </td>
                    <td className="px-3 py-3">
                      <select
                        aria-label={`Role for ${u.name}`}
                        className="input w-32 py-1.5"
                        value={u.role}
                        disabled={self || busyId === u.id}
                        onChange={(e) => update(u, { role: e.target.value })}
                      >
                        {ROLES.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap gap-1">
                        <span className={`chip ${u.disabled ? "bg-red-50 text-red-600" : "bg-emerald-50 text-emerald-700"}`}>{u.disabled ? "Suspended" : "Active"}</span>
                        {u.role === "college" && (
                          <span className={`chip ${u.verified ? "bg-aubergine-50 text-aubergine-700" : "bg-marigold-50 text-marigold-800"}`}>{u.verified ? "Verified" : "Unverified"}</span>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap text-slate-600">{new Date(u.createdAt).toLocaleDateString("en-IN")}</td>
                    <td className="px-3 py-3 whitespace-nowrap text-slate-600">{u.lastActive || "Never"}</td>
                    <td className="px-3 py-3">
                      {!self && (
                        <div className="flex justify-end gap-2">
                          {u.role === "college" && (
                            <button
                              className="btn-ghost px-3 py-1.5 text-xs"
                              disabled={busyId === u.id || (!u.verified && !u.company)}
                              title={!u.verified && !u.company ? "The college must set its institution name first" : undefined}
                              onClick={() => update(u, { verified: !u.verified })}
                            >
                              <BadgeCheck className="size-3.5" /> {u.verified ? "Unverify" : "Verify"}
                            </button>
                          )}
                          {u.role === "student" && (
                            <button className="btn-ghost px-3 py-1.5 text-xs" onClick={() => setAssignFor(u)} aria-label={`Assign a mentor to ${u.name}`}>
                              <HeartHandshake className="size-3.5" /> Mentor
                            </button>
                          )}
                          <LoadingButton
                            loading={busyId === u.id}
                            loadingText=""
                            className="btn-ghost px-3 py-1.5 text-xs"
                            onClick={() => update(u, { disabled: !u.disabled })}
                          >
                            {u.disabled ? (
                              <>
                                <CheckCircle2 className="size-3.5" /> Restore
                              </>
                            ) : (
                              <>
                                <Ban className="size-3.5" /> Suspend
                              </>
                            )}
                          </LoadingButton>
                          <button className="btn border border-red-200 bg-red-50 px-3 py-1.5 text-xs text-red-600 hover:bg-red-100" onClick={() => setConfirmDelete(u)} aria-label={`Delete ${u.name}`}>
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {data.users.length === 0 && <p className="py-8 text-center text-sm text-slate-500">No users match.</p>}
        </div>
      )}

      {data && data.pages > 1 && (
        <div className="flex items-center justify-end gap-2 text-sm">
          <button className="btn-ghost px-3 py-1.5" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} aria-label="Previous page">
            <ChevronLeft className="size-4" />
          </button>
          <span className="text-slate-600">
            Page {data.page} of {data.pages}
          </span>
          <button className="btn-ghost px-3 py-1.5" disabled={page >= data.pages} onClick={() => setPage((p) => p + 1)} aria-label="Next page">
            <ChevronRight className="size-4" />
          </button>
        </div>
      )}

      {assignFor && <AssignMentor student={assignFor} onClose={() => setAssignFor(null)} />}
      {confirmDelete && <DeleteUser user={confirmDelete} onClose={() => setConfirmDelete(null)} onDone={() => (setConfirmDelete(null), load())} />}
    </div>
  );
}

function DeleteUser({ user, onClose, onDone }) {
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const remove = async () => {
    setBusy(true);
    try {
      await api(`/admin/users/${user.id}`, { method: "DELETE" });
      onDone();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };
  return (
    <Modal label={`Delete ${user.name}`} onClose={onClose} className="glass-strong w-full max-w-md space-y-4 rounded-[2rem] p-6">
      <h2 className="flex items-center gap-2 font-bold text-red-600">
        <Trash2 className="size-5" /> Delete account permanently?
      </h2>
      <p className="text-sm text-slate-600">
        This deletes <b className="text-aubergine-950">{user.name}</b> ({user.email}) with their resume, projects, scores and recruiter pipeline entries. It can't be undone.
      </p>
      <label className="block">
        <span className="label">Type the email to confirm</span>
        <input className="input" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={user.email} />
      </label>
      <ErrorNote error={error} />
      <div className="flex justify-end gap-2">
        <button className="btn-ghost" onClick={onClose}>
          Cancel
        </button>
        <LoadingButton loading={busy} loadingText="Deleting..." className="btn bg-red-600 text-white hover:bg-red-700" disabled={typed.trim().toLowerCase() !== user.email} onClick={remove}>
          Delete account
        </LoadingButton>
      </div>
    </Modal>
  );
}

function AssignMentor({ student, onClose }) {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const assign = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const r = await api("/admin/mentorships", { method: "POST", body: { studentId: student.id, mentorEmail: email } });
      setDone(`${r.mentor} now mentors ${r.student}.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal label={`Assign a mentor to ${student.name}`} onClose={onClose} className="glass-strong w-full max-w-md rounded-[2rem] p-6">
      <form onSubmit={assign} className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-bold text-aubergine-900">
            <HeartHandshake className="size-5 text-aubergine-600" /> Assign a mentor
          </h2>
          <button type="button" onClick={onClose} className="rounded-lg p-1 hover:bg-aubergine-50" aria-label="Close">
            <X className="size-4" />
          </button>
        </div>
        <p className="text-sm text-slate-600">
          The mentor gets access to <b className="text-aubergine-950">{student.name}</b>'s progress straight away. The student can end the mentorship at any time.
        </p>
        <label className="block">
          <span className="label">Mentor's email</span>
          <input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="mentor@example.com" />
        </label>
        <ErrorNote error={error} />
        {done && <p className="text-sm text-emerald-600">✓ {done}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onClose}>
            {done ? "Close" : "Cancel"}
          </button>
          <LoadingButton loading={busy} loadingText="Assigning..." className="btn-accent" type="submit" disabled={!email.trim()}>
            Assign mentor
          </LoadingButton>
        </div>
      </form>
    </Modal>
  );
}
