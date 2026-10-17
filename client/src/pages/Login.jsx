import { useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, Eye, EyeOff, KeyRound, Lock, Mail, User } from "lucide-react";
import { loadOnboarding, useAuth } from "../lib/auth.jsx";
import { ErrorNote, LoadingButton } from "../components/ui.jsx";
import Logo from "../components/Logo.jsx";

// Admin accounts are created by the operator (npm run create-user), so they can only sign in
const SIGNIN_ROLES = ["student", "recruiter", "college", "mentor", "admin"];
const SIGNUP_ROLES = ["student", "recruiter", "college", "mentor"];

export default function Login() {
  const [params] = useSearchParams();
  const [mode, setMode] = useState(params.get("mode") === "signup" ? "signup" : "signin");
  const [role, setRole] = useState("student");
  const [form, setForm] = useState({ name: "", email: "", password: "", signupCode: "" });
  const [openToRecruiters, setOpenToRecruiters] = useState(true);
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { user: current, login, register } = useAuth();
  const navigate = useNavigate();
  const roles = mode === "signup" ? SIGNUP_ROLES : SIGNIN_ROLES;

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const user =
        mode === "signin"
          ? await login(form.email, form.password, role)
          : await register({ ...form, role, openToRecruiters: role === "student" && openToRecruiters, profile: loadOnboarding() || {} });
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
    <div className="grid min-h-screen place-items-center bg-gradient-to-br from-blue-50 to-slate-100 p-4">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-3xl bg-white shadow-xl md:grid-cols-2">
        <form onSubmit={submit} className="space-y-4 p-8 md:p-10">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-extrabold text-navy-900">{mode === "signin" ? "Sign In" : "Create Account"}</h1>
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
                  className={`rounded-full px-3 py-1 ${mode === m ? "bg-navy-900 text-white" : "text-slate-500"}`}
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
                  className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-bold uppercase ${
                    role === r ? "border-brand-500 bg-blue-50 text-brand-600" : "border-slate-200 text-slate-500"
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
            {["college", "mentor"].includes(role) && (
              <p className="mt-2 text-[11px] text-slate-400">College and mentor portals aren't built yet; these accounts see the student portal for now.</p>
            )}
          </div>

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
            <button type="button" onClick={() => setShow(!show)} className="absolute right-3 bottom-2.5 text-slate-400" aria-label="Toggle password">
              {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>

          {mode === "signup" && <p className="-mt-2 text-[11px] text-slate-400">At least 8 characters, with a letter and a number.</p>}

          {mode === "signup" && role === "recruiter" && (
            <IconInput icon={KeyRound} label="Recruiter access code" placeholder="Provided by the Pathfinder admin" required {...field("signupCode")} />
          )}

          {mode === "signup" && role === "student" && (
            <label className="flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
              <input type="checkbox" className="mt-0.5 accent-brand-500" checked={openToRecruiters} onChange={(e) => setOpenToRecruiters(e.target.checked)} />
              <span>
                Let recruiters on Pathfinder see my profile, scores and resume. You can change this anytime in Settings.
              </span>
            </label>
          )}

          <ErrorNote error={error} />

          <LoadingButton loading={loading} loadingText="Please wait..." className="btn-primary w-full py-3" type="submit">
            {mode === "signin" ? "Sign In to Pathfinder" : "Create my account"} <ArrowRight className="size-4" />
          </LoadingButton>

          <p className="text-center text-xs text-slate-500">
            {mode === "signin" ? (
              <>
                Don't have an account?{" "}
                <Link to="/start" className="font-semibold text-brand-500">
                  Create Account
                </Link>
              </>
            ) : (
              <>
                Already registered?{" "}
                <button type="button" onClick={() => setMode("signin")} className="font-semibold text-brand-500">
                  Sign in
                </button>
              </>
            )}
          </p>
        </form>

        <div className="relative hidden flex-col items-center justify-center gap-6 bg-gradient-to-br from-blue-100 via-white to-blue-50 p-10 md:flex">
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
        <Icon className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
        <input className="input pl-9" {...props} />
      </div>
    </label>
  );
}
