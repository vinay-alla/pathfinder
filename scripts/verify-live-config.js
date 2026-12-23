// Is the live site's optional configuration right? Prints pass, fail or "not set" for each part, and
// never a value.
//
//   node scripts/verify-live-config.js
//
// The live server checks its own settings, because only it knows them. It answers only to the holder
// of INTERNAL_CRON_TOKEN. Without that token here, the public parts are still checked.
// Backup secrets live on GitHub: run this as the "Check live configuration" workflow to check those.
//
// Reads: SITE_URL, INTERNAL_CRON_TOKEN, MONGODB_URI, BACKUP_PASSPHRASE, BACKUP_REPO, BACKUP_REPO_TOKEN
import { pathToFileURL } from "node:url";
import { store } from "./backup-store.mjs";

const LIVE = "https://pathfinder-a22q.onrender.com";
const pass = (hint) => ({ status: "pass", hint });
const fail = (hint) => ({ status: "fail", hint });
const notSet = (hint) => ({ status: "not set", hint });
const unknown = (hint) => ({ status: "not checked", hint });

/** A sleeping free server can take a few minutes to answer. */
async function wake(site, tries, pause) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(`${site}/api/health`, { signal: AbortSignal.timeout(60_000) });
      if (r.ok && (await r.json()).ok) return true;
    } catch {
      /* still waking up */
    }
    await new Promise((done) => setTimeout(done, pause));
  }
  return false;
}

async function siteChecks(site, token, pause) {
  const url = new URL(site);
  // The token is only ever sent encrypted
  if (url.protocol !== "https:" && !["localhost", "127.0.0.1"].includes(url.hostname)) return { Site: fail("SITE_URL must start with https://") };
  if (!(await wake(site, 6, pause))) return { Site: fail("The site didn't answer, or its database is down.") };
  const Site = pass("It answers and its database is connected.");
  const r = await fetch(`${site}/api/internal/config-check`, { method: "POST", headers: token ? { "x-internal-cron-token": token } : {}, signal: AbortSignal.timeout(60_000) });
  if (r.status === 200) return { Site, ...(await r.json()).checks, "Cron token": pass("The server accepted it.") };

  // No way in: say what anyone can see
  const seen = await fetch(`${site}/api/auth/providers`, { signal: AbortSignal.timeout(30_000) }).then((x) => x.json());
  const ask = (on) => (on ? unknown("It's on. Checking it further needs INTERNAL_CRON_TOKEN.") : notSet());
  const cron = r.status === 503 ? notSet("On the server, or shorter than 24 characters.") : r.status !== 401 ? fail("This version of the site doesn't have the check yet. Deploy first.") : token ? fail("The server has a different token.") : unknown("The server has one. Run this with INTERNAL_CRON_TOKEN to compare.");
  return {
    Site,
    Email: ask(seen.email),
    "Google sign-in": ask(seen.google),
    "GitHub sign-in": ask(seen.github),
    "Sentry, server": unknown("Needs INTERNAL_CRON_TOKEN."),
    "Sentry, browser": unknown("Needs INTERNAL_CRON_TOKEN."),
    "Cron token": cron,
  };
}

async function backupChecks(env, api) {
  const names = ["MONGODB_URI", "BACKUP_PASSPHRASE", "BACKUP_REPO", "BACKUP_REPO_TOKEN"];
  const missing = names.filter((n) => !env[n]?.trim());
  const secrets = missing.length === names.length ? notSet("They belong in the GitHub repository's secrets.") : missing.length ? fail(`Missing: ${missing.join(", ")}. Without all four there is no backup.`) : pass();
  if (!missing.includes("MONGODB_URI") && !/^mongodb(\+srv)?:\/\/[^:@/]+:[^@/]+@[^/]+/.test(env.MONGODB_URI)) return { "Backup secrets": fail("MONGODB_URI isn't a MongoDB address with a user and password.") };
  if (!missing.includes("BACKUP_PASSPHRASE") && env.BACKUP_PASSPHRASE.length < 20) return { "Backup secrets": fail("BACKUP_PASSPHRASE needs at least 20 characters.") };
  if (missing.includes("BACKUP_REPO") || missing.includes("BACKUP_REPO_TOKEN")) return { "Backup secrets": secrets, "Backup storage": notSet() };
  let storage;
  try {
    const repo = await store({ repo: env.BACKUP_REPO.trim(), token: env.BACKUP_REPO_TOKEN.trim(), api }).checkPrivate();
    storage = repo.permissions?.push === false ? fail("The token can read the repository but not write to it. It needs Contents: read and write.") : pass("The repository is private and the token opens it.");
  } catch (e) {
    storage = fail(/public/.test(e.message) ? "The backup repository is PUBLIC. Make it private." : /owner\/name/.test(e.message) ? "BACKUP_REPO must look like owner/name." : "The repository doesn't exist, or the token can't open it.");
  }
  return { "Backup secrets": secrets, "Backup storage": storage };
}

export async function verify(env = process.env, { githubApi = "https://api.github.com", pause = 5000 } = {}) {
  const site = (env.SITE_URL || LIVE).trim().replace(/\/+$/, "");
  const [live, backup] = await Promise.all([siteChecks(site, env.INTERNAL_CRON_TOKEN?.trim(), pause).catch(() => ({ Site: fail("The site stopped answering during the check.") })), backupChecks(env, githubApi)]);
  return { ...live, ...backup };
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  const results = await verify();
  for (const [name, { status, hint }] of Object.entries(results)) console.log(`${status.toUpperCase().padEnd(12)} ${name}${hint ? `: ${hint}` : ""}`);
  if (Object.values(results).some((r) => r.status === "fail")) process.exitCode = 1;
}
