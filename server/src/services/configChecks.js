// Checks that the optional services are set up correctly, by asking each one. Answers are only
// "pass", "fail" or "not set", with a hint written here: errors from a library or a service can
// repeat an address, a user name or a key, so they are never passed on.
import nodemailer from "nodemailer";
import { smtpOptions } from "./mailer.js";

const pass = (hint) => ({ status: "pass", ...(hint && { hint }) });
const fail = (hint) => ({ status: "fail", hint });
const notSet = (hint) => ({ status: "not set", ...(hint && { hint }) });

const ask = (url, options) => fetch(url, { ...options, signal: AbortSignal.timeout(10_000) });
/** Runs a check. A service that can't be reached is a failure to report, not a crash. */
const safely = async (fn) => {
  try {
    return await fn();
  } catch {
    return fail("The service couldn't be reached, or gave an answer that made no sense.");
  }
};
/** All set, none set, or the names of the missing ones */
const missing = (env, names) => names.filter((n) => !env[n]?.trim());

export const checkEmail = async (env, connect = (options) => nodemailer.createTransport(options).verify()) => {
  if (!env.SMTP_URL) return notSet();
  let options;
  try {
    options = smtpOptions(env.SMTP_URL);
    const url = new URL(env.SMTP_URL);
    if (!/^smtps?:$/.test(url.protocol) || !url.username || !url.password) throw new Error("incomplete");
    if (env.RENDER && ["", "25", "465", "587"].includes(url.port)) return fail("Render's free plan blocks this port. Use 2525 (Brevo) or 2587 (Resend).");
  } catch {
    return fail("SMTP_URL must look like smtp://user:password@host:2525, with special characters URL-encoded.");
  }
  if (!/@[^@\s>]+\.[^@\s>]+>?$/.test(env.MAIL_FROM?.trim() || "")) return fail("MAIL_FROM is missing or isn't an email address.");
  try {
    await connect(options);
    return pass("The mail server accepted the sign-in. Send yourself a password reset to check that the sender is verified.");
  } catch (e) {
    if (e.code === "EAUTH") return fail("The mail server refused the user name or password.");
    return fail("The mail server couldn't be reached over an encrypted connection. Check the host and port.");
  }
};

// With no secret and a made-up code, Google says whether it knows the client before anything else
export const checkGoogle = (env) =>
  safely(async () => {
    if (!env.GOOGLE_CLIENT_ID) return notSet();
    if (!/^[\w-]+\.apps\.googleusercontent\.com$/.test(env.GOOGLE_CLIENT_ID.trim())) return fail("GOOGLE_CLIENT_ID should end in .apps.googleusercontent.com");
    const r = await ask("https://oauth2.googleapis.com/token", {
      method: "POST",
      body: new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID.trim(), code: "check", grant_type: "authorization_code", redirect_uri: "https://localhost" }),
    });
    const { error, error_description: why = "" } = await r.json();
    if (error === "invalid_client" && /not found|deleted|disabled/i.test(why)) return fail("Google doesn't know this client. It may be mistyped or deleted.");
    if (["invalid_request", "invalid_grant", "invalid_client", "unauthorized_client", "redirect_uri_mismatch"].includes(error)) return pass("Google knows this client. The site's address must also be in its authorized JavaScript origins.");
    return fail("Google gave an unexpected answer. Try again later.");
  });

export const checkGitHub = (env) =>
  safely(async () => {
    const gone = missing(env, ["GITHUB_CLIENT_ID", "GITHUB_CLIENT_SECRET"]);
    if (gone.length === 2) return notSet();
    if (gone.length) return fail(`${gone[0]} is missing.`);
    const r = await ask("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify({ client_id: env.GITHUB_CLIENT_ID.trim(), client_secret: env.GITHUB_CLIENT_SECRET.trim(), code: "check" }),
    });
    const error = r.status === 404 ? "incorrect_client_credentials" : (await r.json()).error;
    if (error === "bad_verification_code") return pass("GitHub accepted the client and secret.");
    if (error === "incorrect_client_credentials") return fail("GitHub refused the client ID or secret.");
    return fail("GitHub gave an unexpected answer. Try again later.");
  });

export const SENTRY = { forMs: 25_000, everyMs: 4000 }; // shorter in tests
/** Sends an empty status note, which makes no issue in Sentry. (Without any content, even a wrong key is accepted.) */
const checkSentryKey = (dsn) =>
  safely(async () => {
    if (!dsn) return notSet();
    const m = /^https:\/\/([0-9a-f]+)@([\w.-]+)\/(\d+)$/i.exec(dsn.trim());
    if (!m) return fail("This isn't a Sentry DSN. It looks like https://key@something.ingest.sentry.io/123");
    const [, key, host, project] = m;
    // Sentry accepts anything until it has looked the key up, which takes around 15 seconds
    let answered = 0;
    for (const until = Date.now() + SENTRY.forMs; ; ) {
      const r = await fetch(`https://${host}/api/${project}/envelope/`, {
        method: "POST",
        headers: { "Content-Type": "application/x-sentry-envelope", "X-Sentry-Auth": `Sentry sentry_version=7, sentry_key=${key}` },
        body: '{}\n{"type":"client_report"}\n{}\n',
        signal: AbortSignal.timeout(5000),
      }).catch(() => null);
      if ([401, 403, 404].includes(r?.status)) return fail("Sentry refused this DSN. The project or key may have been deleted.");
      if (r?.ok) answered++;
      if (Date.now() + SENTRY.everyMs > until) break;
      await new Promise((done) => setTimeout(done, SENTRY.everyMs));
    }
    if (!answered) return fail("Sentry didn't answer properly. Check the address, or try again later.");
    return pass("Sentry kept accepting the key.");
  });
export const checkSentry = (env) => checkSentryKey(env.SENTRY_DSN);
export const checkBrowserSentry = (env) => checkSentryKey(env.VITE_SENTRY_DSN);

export const checkCronToken = (env) => {
  if (!env.INTERNAL_CRON_TOKEN) return notSet();
  return env.INTERNAL_CRON_TOKEN.length < 24 ? fail("INTERNAL_CRON_TOKEN needs at least 24 characters.") : pass();
};

/** What the web server itself needs. Backups have their own secrets, on GitHub (scripts/verify-live-config.js). */
export async function serverChecks(env = process.env) {
  const [email, google, github, sentry, browser] = await Promise.all([checkEmail(env), checkGoogle(env), checkGitHub(env), checkSentry(env), checkBrowserSentry(env)]);
  return {
    "Email": email,
    "Google sign-in": google,
    "GitHub sign-in": github,
    "Sentry, server": sentry,
    "Sentry, browser": browser,
    "Cron token": checkCronToken(env),
  };
}
