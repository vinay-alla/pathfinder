import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { post } from "../lib/api.js";
import { useAuth } from "../lib/auth.jsx";
import Spinner from "../components/Spinner.jsx";

// Link from the "confirm your email" message. It only works in the account it was sent for.
export default function VerifyEmail() {
  const [params] = useSearchParams();
  const { user, loading, setUser } = useAuth();
  const [state, setState] = useState({ status: "checking", error: "" });
  const ran = useRef(false);

  useEffect(() => {
    if (loading || !user || ran.current) return;
    ran.current = true;
    post("/auth/verify-email", { token: params.get("token") || "" })
      .then((d) => {
        setUser(d.user);
        setState({ status: "done", error: "" });
      })
      .catch((e) => setState({ status: "failed", error: e.message }));
  }, [loading, user, params, setUser]);

  const [title, body, to, label] =
    !loading && !user
      ? ["Sign in to finish", "Sign in to the account you created, then open this link again.", "/login", "Sign in"]
      : state.status === "done"
        ? ["Email confirmed", "Thanks. Your account is fully set up.", "/app", "Go to my dashboard"]
        : state.status === "failed"
          ? ["That link didn't work", state.error, "/app", "Back to Pathfinder"]
          : [];

  return (
    <main className="grid min-h-screen place-items-center p-4">
      <div className="card max-w-md text-center">
        {title ? (
          <>
            <h1 className="text-lg font-bold text-ink-900">{title}</h1>
            <p className="mt-2 text-sm text-slate-600">{body}</p>
            <Link to={to} className="btn-primary mt-4 inline-flex">
              {label}
            </Link>
          </>
        ) : (
          <>
            <Spinner />
            <p className="mt-3 text-sm text-slate-600">Confirming your email...</p>
          </>
        )}
      </div>
    </main>
  );
}
