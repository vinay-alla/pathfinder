import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, KeyRound, Mail } from "lucide-react";
import { post, setToken } from "../lib/api.js";
import { useAuth } from "../lib/auth.jsx";
import { ErrorNote, LoadingButton } from "../components/ui.jsx";
import Logo from "../components/Logo.jsx";
import { Caps } from "../components/editorial.jsx";

function Shell({ title, subtitle, children }) {
  return (
    <div className="grid min-h-screen place-items-center p-4">
      <div className="glass w-full max-w-md space-y-6 rounded-[2rem] p-8">
        <Logo subtitle={false} />
        <div>
          <Caps className="text-aubergine-600">Account recovery</Caps>
          <h1 className="mt-2 text-2xl font-black tracking-[-0.03em] text-aubergine-950">{title}</h1>
          <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
        </div>
        {children}
        <Link to="/login" className="flex items-center gap-1.5 text-sm font-semibold text-aubergine-700 hover:text-aubergine-900">
          <ArrowLeft className="size-4" /> Back to sign in
        </Link>
      </div>
    </div>
  );
}

export function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState({ busy: false, error: "", done: null });

  const submit = async (e) => {
    e.preventDefault();
    setState({ busy: true, error: "", done: null });
    try {
      const r = await post("/auth/forgot", { email });
      setState({ busy: false, error: "", done: r });
    } catch (err) {
      setState({ busy: false, error: err.message, done: null });
    }
  };

  return (
    <Shell title="Forgot your password?" subtitle="Enter your account email and we'll send you a link to choose a new one.">
      {state.done ? (
        <div className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4 text-sm text-emerald-800" role="status">
          <p className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0" /> {state.done.message}
          </p>
          {/* Development only: no email server is configured, so show the link directly */}
          {state.done.devResetUrl && (
            <p className="text-xs text-emerald-700">
              Development mode (no email server):{" "}
              <a className="font-semibold underline" href={state.done.devResetUrl}>
                open the reset link
              </a>
            </p>
          )}
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <label className="block">
            <span className="label">Email address</span>
            <div className="relative">
              <Mail className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-500" />
              <input className="input pl-9" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="student@university.edu" />
            </div>
          </label>
          <ErrorNote error={state.error} />
          <LoadingButton loading={state.busy} loadingText="Sending..." className="btn-primary w-full py-3" type="submit">
            Send reset link
          </LoadingButton>
        </form>
      )}
    </Shell>
  );
}

export function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const [pw, setPw] = useState({ password: "", confirm: "" });
  const [state, setState] = useState({ busy: false, error: "" });
  const { setUser } = useAuth();
  const navigate = useNavigate();

  const submit = async (e) => {
    e.preventDefault();
    if (pw.password !== pw.confirm) return setState({ busy: false, error: "Passwords don't match" });
    setState({ busy: true, error: "" });
    try {
      const r = await post("/auth/reset", { token, password: pw.password });
      setToken(r.token);
      setUser(r.user);
      navigate("/app", { replace: true });
    } catch (err) {
      setState({ busy: false, error: err.message });
    }
  };

  if (!token)
    return (
      <Shell title="Link not valid" subtitle="This page needs the link from your password reset email.">
        <Link to="/forgot-password" className="btn-accent w-full">
          Request a new link
        </Link>
      </Shell>
    );

  return (
    <Shell title="Choose a new password" subtitle="At least 8 characters, with a letter and a number. Other devices will be signed out.">
      <form onSubmit={submit} className="space-y-4">
        {[
          ["password", "New password"],
          ["confirm", "Confirm new password"],
        ].map(([k, l]) => (
          <label key={k} className="block">
            <span className="label">{l}</span>
            <div className="relative">
              <KeyRound className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-500" />
              <input className="input pl-9" type="password" autoComplete="new-password" minLength={8} required value={pw[k]} onChange={(e) => setPw({ ...pw, [k]: e.target.value })} />
            </div>
          </label>
        ))}
        <ErrorNote error={state.error} />
        {state.error.includes("expired") && (
          <Link to="/forgot-password" className="block text-sm font-semibold text-aubergine-700 underline">
            Request a new link
          </Link>
        )}
        <LoadingButton loading={state.busy} loadingText="Saving..." className="btn-primary w-full py-3" type="submit">
          Save new password & sign in
        </LoadingButton>
      </form>
    </Shell>
  );
}
