import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api, post } from "../lib/api.js";
import { useFinishSignIn } from "../lib/useFinishSignIn.js";
import Spinner from "../components/Spinner.jsx";

function Status({ error }) {
  return (
    <div className="grid min-h-screen place-items-center bg-gradient-to-br from-ink-50 to-slate-100 p-4">
      <div className="card max-w-md text-center">
        {error ? (
          <>
            <h1 className="text-lg font-bold text-navy-900">Sign-in didn't work</h1>
            <p className="mt-2 text-sm text-slate-600">{error}</p>
            <Link to="/login" className="btn-primary mt-4 inline-flex">
              Back to sign in
            </Link>
          </>
        ) : (
          <>
            <Spinner />
            <p className="mt-3 text-sm text-slate-600">Signing you in...</p>
          </>
        )}
      </div>
    </div>
  );
}

// GitHub sign-in ends here, with the session cookie already set
export function OAuthComplete() {
  const finish = useFinishSignIn();
  const [error, setError] = useState("");
  const ran = useRef(false);
  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    api("/auth/me")
      .then((d) => finish({ user: d.user }))
      .catch((e) => setError(e.message));
  }, [finish]);
  return <Status error={error} />;
}

// Link from the "sign in with email" message
export function EmailLinkComplete() {
  const [params] = useSearchParams();
  const finish = useFinishSignIn();
  const [error, setError] = useState("");
  const ran = useRef(false);
  useEffect(() => {
    if (ran.current) return;
    ran.current = true; // the link is single-use, so never verify it twice
    post("/auth/email-link/verify", { token: params.get("token") || "" })
      .then(finish)
      .catch((e) => setError(e.message));
  }, [params, finish]);
  return <Status error={error} />;
}
