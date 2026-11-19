import { useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, Eye, EyeOff, KeyRound, Lock, Mail, User } from "lucide-react";
import { useAuth } from "../lib/auth.jsx";
import { loadOnboarding } from "../lib/onboarding.js";
import { ErrorNote, LoadingButton } from "../components/ui.jsx";
import Logo from "../components/Logo.jsx";
import { Bloom, Caps, FlutedGlass, MotionFilters, MotionType, Rule } from "../components/editorial.jsx";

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
    <div className="grid min-h-screen place-items-center bg-gradient-to-br from-aubergine-50 to-slate-100 p-4">
      <div className="glass grid w-full max-w-4xl overflow-hidden rounded-[2rem] md:grid-cols-2">
        <form onSubmit={submit} className="space-y-4 p-8 md:p-10">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-extrabold text-aubergine-900">{mode === "signin" ? "Sign In" : "Create Account"}</h1>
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
                  className={`rounded-full px-3 py-1 ${mode === m ? "bg-aubergine-900 text-white" : "text-slate-500"}`}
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
                    role === r ? "border-marigold-500 bg-aubergine-50 text-aubergine-700" : "border-aubergine-950/10 text-slate-500"
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
            {mode === "signup" && role === "college" && (
              <p className="mt-2 text-[11px] text-slate-500">For placement cells. A Pathfinder admin verifies college accounts before students can link to them.</p>
            )}
            {mode === "signup" && role === "mentor" && (
              <p className="mt-2 text-[11px] text-slate-500">Students invite you by this email, or an admin assigns them to you.</p>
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
            <button type="button" onClick={() => setShow(!show)} className="absolute right-3 bottom-2.5 text-slate-500" aria-label="Toggle password">
              {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>

          {mode === "signup" && <p className="-mt-2 text-[11px] text-slate-500">At least 8 characters, with a letter and a number.</p>}
          {mode === "signin" && (
            <div className="-mt-2 text-right">
              <Link to="/forgot-password" className="text-xs font-semibold text-aubergine-700 hover:text-aubergine-900">
                Forgot password?
              </Link>
            </div>
          )}

          {mode === "signup" && role === "recruiter" && (
            <IconInput icon={KeyRound} label="Recruiter access code" placeholder="Provided by the Pathfinder admin" required {...field("signupCode")} />
          )}

          {mode === "signup" && role === "student" && (
            <label className="flex items-start gap-2 rounded-xl bg-white/50 p-3 text-xs text-slate-600">
              <input type="checkbox" className="mt-0.5 accent-aubergine-600" checked={openToRecruiters} onChange={(e) => setOpenToRecruiters(e.target.checked)} />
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
                <Link to="/start" className="font-semibold text-aubergine-600">
                  Create Account
                </Link>
              </>
            ) : (
              <>
                Already registered?{" "}
                <button type="button" onClick={() => setMode("signin")} className="font-semibold text-aubergine-600">
                  Sign in
                </button>
              </>
            )}
          </p>
        </form>

        <div className="relative isolate hidden flex-col justify-between overflow-hidden bg-ice-100 p-10 text-aubergine-900 md:flex">
          <MotionFilters />
          <Bloom className="bloom-drift absolute -right-16 -bottom-10 -z-10 h-[105%] w-auto max-w-none" />
          <div aria-hidden className="motion-in pointer-events-none absolute inset-x-8 top-[22%] -z-10 text-[5.5rem] leading-[0.82] font-black tracking-[-0.055em] select-none">
            <MotionType>Learn</MotionType>
            <br />
            <span className="pl-10">
              <MotionType>plan</MotionType>
            </span>
            <br />
            <span className="pl-24">
              <MotionType>grow.</MotionType>
            </span>
          </div>
          <FlutedGlass columns={6} className="-z-10" />
          <div className="flex items-start justify-between">
            <Logo subtitle={false} />
            <Caps className="text-right leading-[1.9]">
              Small steps
              <br />
              big futures
            </Caps>
          </div>
          <div>
            <Rule className="mb-3" />
            <Caps className="leading-[1.9]">
              Your AI placement
              <br />
              co-pilot is waiting
            </Caps>
          </div>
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
