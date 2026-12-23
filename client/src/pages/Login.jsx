import { useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, Eye, EyeOff, KeyRound, Lock, Mail, User } from "lucide-react";
import { useAuth } from "../lib/auth.jsx";
import { loadOnboarding } from "../lib/onboarding.js";
import { ErrorNote, LoadingButton } from "../components/ui.jsx";
import Logo from "../components/Logo.jsx";
import SocialSignIn from "../components/SocialSignIn.jsx";
import { useFinishSignIn } from "../lib/useFinishSignIn.js";
import { OAUTH_ERRORS } from "../lib/social.js";

// Admin accounts are created by the operator (npm run create-user), so they can only sign in
const SIGNIN_ROLES = ["student", "recruiter", "college", "mentor", "admin"];
const SIGNUP_ROLES = ["student", "recruiter", "college", "mentor"];

export default function Login() {
  const [params] = useSearchParams();
  const [mode, setMode] = useState(params.get("mode") === "signup" ? "signup" : "signin");
  const [role, setRole] = useState("student");
  const [form, setForm] = useState({ name: "", email: "", password: "", signupCode: "" });
  const [openToRecruiters, setOpenToRecruiters] = useState(false);
  const [show, setShow] = useState(false);
  const [error, setError] = useState(() => OAUTH_ERRORS[params.get("error")] || "");
  const [canEmail, setCanEmail] = useState(false); // only offer a reset email when this server can send one
  const finishSocial = useFinishSignIn();
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState("");
  const { user: current, login, register } = useAuth();
  const navigate = useNavigate();
  const roles = mode === "signup" ? SIGNUP_ROLES : SIGNIN_ROLES;

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    setNotice("");
    try {
      const { user, message } =
        mode === "signin"
          ? { user: await login(form.email, form.password, role) }
          : await register({ ...form, role, openToRecruiters: role === "student" && openToRecruiters, profile: loadOnboarding() || {} });
      if (!user) return setNotice(message);
      navigate(user.role === "student" && !user.onboarded ? "/start" : "/app");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const field = (key) => ({ value: form[key], onChange: (e) => setForm({ ...form, [key]: e.target.value }) });

  if (current && !loading) return <Navigate to="/app" replace />;

  return (
    <div className="grid min-h-screen place-items-center bg-gradient-to-br from-ink-50 to-slate-100 p-4">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-3xl bg-white shadow-xl md:grid-cols-2">
        <form onSubmit={submit} className="space-y-4 p-8 md:p-10">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-extrabold text-ink-900">{mode === "signin" ? "Sign In" : "Create Account"}</h1>
              <p className="text-xs text-slate-500">Select user role and enter credentials</p>
            </div>
            <div className="flex rounded-full bg-slate-100 p-1 text-xs font-semibold">
              {[
                ["signin", "Sign In"],
                ["signup", "Sign Up"],
              ].map(([m, l]) => (
                <button
                  type="button"
                  key={m}
                  onClick={() => {
                    setMode(m);
                    setError("");
                    if (m === "signup" && role === "admin") setRole("student");
                  }}
                  className={`rounded-full px-3 py-1 whitespace-nowrap ${mode === m ? "bg-ink-900 text-white" : "text-slate-500"}`}
                >
                  {l}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="label">Operating role</span>
            <div className="flex flex-wrap gap-1.5">
              {roles.map((r) => (
                <button
                  type="button"
                  key={r}
                  onClick={() => setRole(r)}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold capitalize ${
                    role === r ? "border-aqua-500 bg-ink-50 text-ink-700" : "border-ink-950/10 text-slate-500"
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
            {mode === "signup" && role === "college" && (
              <p className="mt-2 text-[11px] text-slate-600">For placement cells. A Pathfinder admin verifies college accounts before students can link to them.</p>
            )}
            {mode === "signup" && role === "mentor" && (
              <p className="mt-2 text-[11px] text-slate-600">Students invite you by this email, or an admin assigns them to you.</p>
            )}
          </div>

          {(mode === "signin" || role === "student") && (
            <SocialSignIn
              mode={mode}
              openToRecruiters={openToRecruiters}
              onSession={(d) => finishSocial(d).catch((e) => setError(e.message))}
              onError={setError}
              onProviders={(p) => setCanEmail(Boolean(p?.email))}
            />
          )}

          {mode === "signup" && (
            <IconInput icon={User} label="Full name" placeholder="Your name" required {...field("name")} />
          )}
          <IconInput icon={Mail} label="Email address" type="email" placeholder="student@university.edu" required {...field("email")} />
          <div className="relative">
            <IconInput
              icon={Lock}
              label="Password"
              type={show ? "text" : "password"}
              placeholder="••••••••"
              minLength={mode === "signup" ? 8 : undefined}
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              required
              {...field("password")}
            />
            <button type="button" onClick={() => setShow(!show)} className="absolute right-3 bottom-2.5 text-slate-500" aria-label="Toggle password">
              {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>

          {mode === "signup" && <p className="-mt-2 text-[11px] text-slate-600">At least 8 characters, with a letter and a number.</p>}
          {mode === "signin" && canEmail && (
            <div className="-mt-2 text-right">
              <Link to="/forgot-password" className="text-xs font-semibold text-ink-700 hover:text-ink-900">
                Forgot password?
              </Link>
            </div>
          )}

          {mode === "signup" && role === "recruiter" && (
            <IconInput icon={KeyRound} label="Recruiter access code" placeholder="Provided by the Pathfinder admin" required {...field("signupCode")} />
          )}

          {mode === "signup" && role === "student" && (
            <label className="flex items-start gap-2 rounded-xl bg-white/50 p-3 text-xs text-slate-600">
              <input type="checkbox" className="mt-0.5 accent-ink-600" checked={openToRecruiters} onChange={(e) => setOpenToRecruiters(e.target.checked)} />
              <span>
                Let recruiters on Pathfinder see my name, email, scores and resume. It's off unless you tick it, and you can change it anytime in Settings.
              </span>
            </label>
          )}

          <ErrorNote error={error} />
          {notice && (
            <p className="rounded-xl border border-ink-100 bg-ink-50 p-3 text-sm text-slate-700" role="status">
              {notice}
            </p>
          )}

          <LoadingButton loading={loading} loadingText="Please wait..." className="btn-primary w-full py-3" type="submit">
            {mode === "signin" ? "Sign In to Pathfinder" : "Create my account"} <ArrowRight className="size-4" />
          </LoadingButton>

          <p className="text-center text-xs text-slate-500">
            {mode === "signin" ? (
              <>
                Don't have an account?{" "}
                <Link to="/start" className="font-semibold text-ink-600">
                  Create Account
                </Link>
              </>
            ) : (
              <>
                Already registered?{" "}
                <button type="button" onClick={() => setMode("signin")} className="font-semibold text-ink-600">
                  Sign in
                </button>
              </>
            )}
          </p>
          <p className="text-center text-xs text-slate-500">
            <Link to="/privacy" className="underline hover:text-ink-700">
              Privacy policy
            </Link>
          </p>
        </form>

        <div className="relative hidden flex-col items-center justify-center gap-6 bg-gradient-to-br from-ink-100 via-white to-ink-50 p-10 md:flex">
          <Logo subtitle={false} />
          <div className="text-center font-serif text-2xl text-brand-600 italic">
            Learn
            <br />
            Plan
            <br />
            Grow
          </div>
          <p className="max-w-xs text-center text-sm text-slate-500">Small steps, big futures. Your AI placement co-pilot is waiting.</p>
        </div>
      </div>
    </div>
  );
}

function IconInput({ icon: Icon, label, ...props }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      <div className="relative">
        <Icon className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-500" />
        <input className="input pl-9" {...props} />
      </div>
    </label>
  );
}
