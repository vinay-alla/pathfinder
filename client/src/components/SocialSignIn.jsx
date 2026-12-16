import { useEffect, useRef, useState } from "react";
import { ArrowRight, Mail } from "lucide-react";
import { api, post } from "../lib/api.js";
import { APPLE_SDK, GOOGLE_SDK, loadScript } from "../lib/social.js";
import { loadOnboarding } from "../lib/onboarding.js";

const NOT_SET_UP = {
  google: "Google sign-in isn't set up yet. The admin adds GOOGLE_CLIENT_ID to server/.env to turn it on.",
  apple: "Apple sign-in isn't set up yet. The admin adds APPLE_CLIENT_ID to server/.env to turn it on.",
  github: "GitHub sign-in isn't set up yet. The admin adds GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET to server/.env to turn it on.",
};

/**
 * "Continue with Google / Apple / GitHub / email". Social sign-up creates a student account;
 * existing accounts with the same email are linked.
 * onSession({token, user}) is called with the new session; onError(message) with problems.
 */
export default function SocialSignIn({ mode, openToRecruiters, onSession, onError }) {
  const [providers, setProviders] = useState(null);
  const [emailOpen, setEmailOpen] = useState(false);
  const googleRef = useRef(null);
  // Keep the latest callbacks for the Google SDK, which is initialised once
  const latest = useRef({});
  useEffect(() => {
    latest.current = { onSession, onError, openToRecruiters };
  });

  useEffect(() => {
    api("/auth/providers")
      .then(setProviders)
      .catch(() => setProviders({ email: true }));
  }, []);

  // Google renders its own official button into our container
  const googleId = providers?.google?.clientId;
  useEffect(() => {
    if (!googleId || !googleRef.current) return;
    let cancelled = false;
    loadScript(GOOGLE_SDK)
      .then(() => {
        if (cancelled) return;
        window.google.accounts.id.initialize({
          client_id: googleId,
          callback: ({ credential }) =>
            post("/auth/google", { credential, profile: loadOnboarding() || {}, openToRecruiters: latest.current.openToRecruiters })
              .then((d) => latest.current.onSession(d))
              .catch((e) => latest.current.onError(e.message)),
        });
        window.google.accounts.id.renderButton(googleRef.current, {
          theme: "outline",
          size: "large",
          shape: "pill",
          text: mode === "signup" ? "signup_with" : "continue_with",
          width: googleRef.current.offsetWidth || 320,
        });
      })
      .catch((e) => onError(e.message));
    return () => {
      cancelled = true;
    };
  }, [googleId, mode, onError]);

  const apple = async () => {
    if (!providers?.apple) return onError(NOT_SET_UP.apple);
    try {
      await loadScript(APPLE_SDK);
      window.AppleID.auth.init({ clientId: providers.apple.clientId, scope: "name email", redirectURI: `${window.location.origin}/login`, usePopup: true });
      const r = await window.AppleID.auth.signIn();
      const n = r.user?.name;
      const d = await post("/auth/apple", {
        idToken: r.authorization.id_token,
        name: n ? `${n.firstName || ""} ${n.lastName || ""}`.trim() : "",
        profile: loadOnboarding() || {},
        openToRecruiters,
      });
      onSession(d);
    } catch (e) {
      if (e?.error === "popup_closed_by_user") return;
      onError(e.message || "Apple sign-in failed. Please try again.");
    }
  };

  const github = () => {
    if (!providers?.github) return onError(NOT_SET_UP.github);
    window.location.assign("/api/auth/github/start");
  };

  return (
    <div className="space-y-2.5">
      {googleId ? (
        <div ref={googleRef} className="flex min-h-11 justify-center" />
      ) : (
        <ProviderButton onClick={() => onError(NOT_SET_UP.google)} icon={<GoogleIcon />} label="Continue with Google" off={providers && !providers.google} />
      )}
      <ProviderButton onClick={apple} icon={<AppleIcon />} label="Continue with Apple" off={providers && !providers.apple} />
      <ProviderButton onClick={github} icon={<GithubIcon />} label="Continue with GitHub" off={providers && !providers.github} />
      <ProviderButton onClick={() => setEmailOpen((o) => !o)} icon={<Mail className="size-4 text-brand-600" />} label="Email me a sign-in link" expanded={emailOpen} />
      {emailOpen && <EmailLinkForm mode={mode} openToRecruiters={openToRecruiters} onError={onError} />}
    </div>
  );
}

function ProviderButton({ icon, label, onClick, off, expanded }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={expanded}
      className="flex w-full items-center justify-center gap-3 rounded-full border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
    >
      {icon}
      <span>{label}</span>
      {off && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">not set up</span>}
    </button>
  );
}

function EmailLinkForm({ mode, openToRecruiters, onError }) {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [askName, setAskName] = useState(mode === "signup");
  const [sent, setSent] = useState(null);
  const [busy, setBusy] = useState(false);

  const send = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      setSent(await post("/auth/email-link", { email, name, profile: loadOnboarding() || {}, openToRecruiters }));
    } catch (err) {
      if (/name/i.test(err.message)) setAskName(true);
      onError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (sent)
    return (
      <div className="rounded-xl border border-blue-100 bg-blue-50 p-3 text-xs text-slate-700" role="status">
        {sent.message}
        {sent.devLoginUrl && (
          <a href={sent.devLoginUrl} className="mt-2 block font-semibold break-all text-brand-600 underline">
            Dev mode (no email server): open your sign-in link
          </a>
        )}
      </div>
    );

  // A nested <form> isn't allowed inside the password form, so this is a div with its own submit
  return (
    <div className="space-y-2 rounded-xl border border-slate-200 p-3">
      {askName && (
        <input className="input" aria-label="Your name" placeholder="Your name (for new accounts)" value={name} onChange={(e) => setName(e.target.value)} />
      )}
      <div className="flex gap-2">
        <input
          className="input"
          type="email"
          aria-label="Email for sign-in link"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send(e)}
        />
        <button type="button" className="btn-accent shrink-0" disabled={busy || !email} onClick={send}>
          {busy ? "Sending..." : "Send"} <ArrowRight className="size-4" />
        </button>
      </div>
    </div>
  );
}

const GoogleIcon = () => (
  <svg viewBox="0 0 48 48" className="size-4" aria-hidden="true">
    <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
    <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
    <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
  </svg>
);
const AppleIcon = () => (
  <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden="true">
    <path d="M16.37 12.9c-.02-2.3 1.88-3.4 1.96-3.46-1.07-1.56-2.73-1.78-3.32-1.8-1.41-.14-2.76.83-3.47.83-.72 0-1.82-.81-3-.79-1.54.02-2.96.9-3.76 2.27-1.6 2.78-.41 6.9 1.15 9.16.76 1.1 1.67 2.34 2.86 2.3 1.15-.05 1.58-.74 2.97-.74 1.38 0 1.77.74 2.98.72 1.23-.02 2.01-1.12 2.76-2.23.87-1.28 1.23-2.52 1.25-2.58-.03-.01-2.4-.92-2.42-3.66zM14.1 6.14c.63-.77 1.06-1.83.94-2.89-.91.04-2.01.61-2.66 1.37-.58.67-1.09 1.75-.96 2.79 1.02.08 2.05-.52 2.68-1.27z" />
  </svg>
);
const GithubIcon = () => (
  <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden="true">
    <path d="M12 .5a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2.2c-3.3.7-4-1.4-4-1.4-.6-1.4-1.4-1.8-1.4-1.8-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.7-1.6-2.7-.3-5.5-1.3-5.5-5.9 0-1.3.5-2.4 1.2-3.2-.1-.3-.5-1.5.1-3.2 0 0 1-.3 3.3 1.2a11.5 11.5 0 0 1 6 0C17.3 4.7 18.3 5 18.3 5c.7 1.7.3 2.9.1 3.2.8.8 1.2 1.9 1.2 3.2 0 4.6-2.8 5.6-5.5 5.9.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A12 12 0 0 0 12 .5z" />
  </svg>
);
