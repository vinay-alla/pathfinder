import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { BellRing, Code2, Download, Eye, KeyRound, Trash2, UserRound } from "lucide-react";
import { api, getToken, setToken } from "../lib/api.js";
import { useAuth } from "../lib/auth.jsx";
import CodingProfiles from "../components/CodingProfiles.jsx";
import { ErrorNote, LoadingButton, PageHeader } from "../components/ui.jsx";

function Section({ icon: Icon, title, children, danger }) {
  return (
    <div className={`card space-y-4 ${danger ? "border-red-200" : ""}`}>
      <h2 className={`flex items-center gap-2 font-bold ${danger ? "text-red-700" : "text-ink-900"}`}>
        <Icon className="size-5" /> {title}
      </h2>
      {children}
    </div>
  );
}

function Saved({ show, text = "Saved" }) {
  return show ? <span className="text-sm text-emerald-700">✓ {text}</span> : null;
}

export default function Settings() {
  const { user, setUser, logout } = useAuth();
  const navigate = useNavigate();
  const student = user.role === "student";
  // Recruiters/mentors: company shown to students. Colleges: the institution name students link to (locked once verified).
  const companyField = {
    recruiter: ["Company (shown to students you contact)", "e.g. Acme Technologies"],
    admin: ["Company (shown to students you contact)", "e.g. Acme Technologies"],
    mentor: ["Organisation (shown to students you mentor)", "e.g. Acme Technologies, or your university"],
    college: ["Institution name (students choose this when linking)", "e.g. VIT Vellore"],
  }[user.role];
  const companyLocked = user.role === "college" && user.verified;
  // Google/Apple/GitHub/email-link accounts may not have a password yet
  const hasPassword = user.hasPassword !== false;

  // Profile
  const [name, setName] = useState(user.name);
  const [company, setCompany] = useState(user.company || "");
  const [profileState, setProfileState] = useState({ busy: false, saved: false, error: "" });
  const saveProfile = async (patch) => {
    setProfileState({ busy: true, saved: false, error: "" });
    try {
      const r = await api("/account/settings", { method: "PUT", body: patch });
      setUser(r.user);
      setProfileState({ busy: false, saved: true, error: "" });
      setTimeout(() => setProfileState((s) => ({ ...s, saved: false })), 2000);
    } catch (e) {
      setProfileState({ busy: false, saved: false, error: e.message });
    }
  };

  // Password
  const [pw, setPw] = useState({ currentPassword: "", newPassword: "", confirm: "" });
  const [pwState, setPwState] = useState({ busy: false, saved: false, error: "" });
  const changePassword = async (e) => {
    e.preventDefault();
    if (pw.newPassword !== pw.confirm) return setPwState({ busy: false, saved: false, error: "New passwords don't match" });
    setPwState({ busy: true, saved: false, error: "" });
    try {
      const r = await api("/account/password", { method: "POST", body: { currentPassword: pw.currentPassword, newPassword: pw.newPassword } });
      setToken(r.token);
      if (!hasPassword) setUser({ ...user, hasPassword: true });
      setPw({ currentPassword: "", newPassword: "", confirm: "" });
      setPwState({ busy: false, saved: true, error: "" });
    } catch (err) {
      setPwState({ busy: false, saved: false, error: err.message });
    }
  };

  // Export
  const [exporting, setExporting] = useState(false);
  const exportData = async () => {
    setExporting(true);
    try {
      const res = await fetch("/api/account/export", { headers: { Authorization: `Bearer ${getToken()}` } });
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = Object.assign(document.createElement("a"), { href: url, download: "pathfinder-data.json" });
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  };

  // Delete
  const [delPw, setDelPw] = useState("");
  const [delState, setDelState] = useState({ busy: false, error: "" });
  const deleteAccount = async () => {
    if (!confirm("Permanently delete your account and all your data? This can't be undone.")) return;
    setDelState({ busy: true, error: "" });
    try {
      await api("/account", { method: "DELETE", body: hasPassword ? { password: delPw } : { confirmEmail: delPw } });
      logout();
      navigate("/");
    } catch (e) {
      setDelState({ busy: false, error: e.message });
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader tag="Account" title="Settings" subtitle="Manage your profile, privacy, password and data." />

      <Section icon={UserRound} title="Profile">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="label">Name</span>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
          </label>
          <label className="block">
            <span className="label">Email</span>
            <input className="input bg-white/50" value={user.email} disabled />
          </label>
          {companyField && (
            <label className="block sm:col-span-2">
              <span className="label">{companyField[0]}</span>
              <input
                className={`input ${companyLocked ? "bg-white/50" : ""}`}
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                maxLength={80}
                placeholder={companyField[1]}
                disabled={companyLocked}
              />
              {companyLocked && <span className="mt-1 block text-[11px] text-slate-600">Verified by Pathfinder. Ask the admin if your institution's name changes.</span>}
            </label>
          )}
        </div>
        <div className="flex items-center gap-3">
          <LoadingButton
            loading={profileState.busy}
            loadingText="Saving..."
            disabled={!name.trim() || (name === user.name && company === (user.company || ""))}
            onClick={() => saveProfile(!companyField || companyLocked ? { name } : { name, company })}
          >
            Save profile
          </LoadingButton>
          <Saved show={profileState.saved} />
        </div>
        <ErrorNote error={profileState.error} />
      </Section>

      {student && (
        <Section icon={Eye} title="Recruiter visibility">
          <label className="flex cursor-pointer items-start justify-between gap-4">
            <span className="text-sm text-slate-600">
              <b className="block text-ink-900">Let recruiters find me</b>
              Recruiters on Pathfinder can see your name, email, target role, scores, resume and Skill Vault, and can shortlist you or schedule interviews.
            </span>
            <input
              type="checkbox"
              className="mt-1 size-5 shrink-0 accent-ink-600"
              checked={!!user.openToRecruiters}
              onChange={(e) => saveProfile({ openToRecruiters: e.target.checked })}
            />
          </label>
          <p className={`text-xs ${user.openToRecruiters ? "text-emerald-700" : "text-slate-500"}`}>
            {user.openToRecruiters ? "Your profile is visible to recruiters." : "Your profile is hidden from recruiters."}
          </p>
        </Section>
      )}

      {student && (
        <Section icon={Code2} title="Coding profiles">
          <CodingProfiles isDemo={user.isDemo} />
        </Section>
      )}

      {student && (
        <Section icon={BellRing} title="Job alerts">
          <label className="flex cursor-pointer items-start justify-between gap-4">
            <span className="text-sm text-slate-600">
              <b className="block text-ink-900">Tell me about strong matches</b>
              When new live listings match your profile by 70% or more, you get one notification, at most once a day.
            </span>
            <input type="checkbox" className="mt-1 size-5 shrink-0 accent-ink-600" checked={!user.jobAlertsOff} onChange={(e) => saveProfile({ jobAlerts: e.target.checked })} />
          </label>
        </Section>
      )}

      <Section icon={KeyRound} title={hasPassword ? "Change password" : "Set a password"}>
        <form onSubmit={changePassword} className="space-y-3">
          {!hasPassword && <p className="text-sm text-slate-600">You sign in with Google, Apple, GitHub or an email link. Add a password to also sign in with your email and password.</p>}
          <div className={`grid gap-3 ${hasPassword ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
            {[
              hasPassword && ["currentPassword", "Current password", "current-password"],
              ["newPassword", "New password", "new-password"],
              ["confirm", "Confirm new password", "new-password"],
            ].filter(Boolean).map(([k, l, ac]) => (
              <label key={k} className="block">
                <span className="label">{l}</span>
                <input className="input" type="password" autoComplete={ac} value={pw[k]} onChange={(e) => setPw({ ...pw, [k]: e.target.value })} required />
              </label>
            ))}
          </div>
          <p className="text-[11px] text-slate-600">At least 8 characters, with a letter and a number. Other devices will be signed out.</p>
          <div className="flex items-center gap-3">
            <LoadingButton loading={pwState.busy} loadingText="Updating..." type="submit">
              {hasPassword ? "Update password" : "Set password"}
            </LoadingButton>
            <Saved show={pwState.saved} text="Password saved" />
          </div>
          <ErrorNote error={pwState.error} />
        </form>
      </Section>

      <Section icon={Download} title="Your data">
        <p className="text-sm text-slate-600">Download everything Pathfinder stores about you as a JSON file.</p>
        <LoadingButton loading={exporting} loadingText="Preparing..." className="btn-ghost" onClick={exportData}>
          <Download className="size-4" /> Download my data
        </LoadingButton>
      </Section>

      <Section icon={Trash2} title="Delete account" danger>
        <p className="text-sm text-slate-600">
          Permanently deletes your account, resume, projects, scores and {
            {
              recruiter: "job posts and pipeline",
              college: "college account (students linked to it are unlinked)",
              mentor: "mentorships, and the goals and feedback you've given",
            }[user.role] || "recruiter pipeline entries, mentorships and mentor feedback"
          }.
        </p>
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            className="input sm:max-w-xs"
            type={hasPassword ? "password" : "email"}
            aria-label={hasPassword ? "Your password" : "Your email"}
            placeholder={hasPassword ? "Enter your password to confirm" : "Type your email to confirm"} value={delPw} onChange={(e) => setDelPw(e.target.value)} />
          <LoadingButton loading={delState.busy} loadingText="Deleting..." className="btn bg-red-600 text-white hover:bg-red-700" disabled={!delPw} onClick={deleteAccount}>
            <Trash2 className="size-4" /> Delete my account
          </LoadingButton>
        </div>
        <ErrorNote error={delState.error} />
      </Section>
    </div>
  );
}
