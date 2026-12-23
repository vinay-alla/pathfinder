import { useState } from "react";
import { useLoad } from "../lib/useLoad.js";
import { BadgeCheck, ExternalLink, RefreshCw, Unlink } from "lucide-react";
import { api } from "../lib/api.js";
import { ago } from "../lib/time.js";
import { ProfileFacts, ProfileIcon } from "./profileStats.jsx";
import { ErrorNote, LoadingButton, Waiting } from "./ui.jsx";

/** Settings: link GitHub, Codeforces and LeetCode, prove they're yours, refresh or unlink them. */
export default function CodingProfiles({ isDemo }) {
  const { data, setData, error, retry } = useLoad("/profiles");
  const sites = data?.profiles;
  const setSites = (profiles) => setData({ profiles });
  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">
        Link your public profiles. Once you prove an account is yours, Codeforces counts towards your coding score and GitHub towards your portfolio, and recruiters see them if you let recruiters find you. We only read what&apos;s public, once a day.
      </p>
      {isDemo && <p className="text-sm text-slate-500">This is a shared demo account, so linking is off.</p>}
      {!sites ? (
        <Waiting error={error} onRetry={retry} className="h-24" />
      ) : (
        <ul className="divide-y divide-slate-100">
          {Object.entries(sites).map(([kind, site]) => (
            <Site key={kind} kind={kind} site={site} locked={isDemo} onChange={setSites} />
          ))}
        </ul>
      )}
    </div>
  );
}

function Site({ kind, site, locked, onChange }) {
  const [username, setUsername] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const p = site.profile;

  const run = async (what, path, options) => {
    setBusy(what);
    setError("");
    try {
      onChange((await api(`/profiles/${kind}${path}`, options)).profiles);
      setUsername("");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  };

  return (
    <li className="space-y-3 py-4 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <ProfileIcon kind={kind} className="size-5 text-ink-600" />
        <h3 className="font-semibold text-ink-900">{site.name}</h3>
        {p && (
          <a href={p.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm text-ink-700 underline">
            {p.username} <ExternalLink className="size-3" aria-hidden="true" />
          </a>
        )}
        {p?.verified && (
          <span className="chip gap-1 bg-emerald-50 text-emerald-700">
            <BadgeCheck className="size-3" /> Self-linked, publicly verified
          </span>
        )}
        {p && !p.verified && <span className="chip bg-slate-100 text-slate-600">{site.linkOnly ? "Link only" : "Not proven yet"}</span>}
      </div>

      {!p && (
        <form
          className="flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            run("link", "", { method: "PUT", body: { username } });
          }}
        >
          <input className="input max-w-60" aria-label={`${site.name} username`} placeholder="Username" value={username} onChange={(e) => setUsername(e.target.value)} disabled={locked || !site.on} maxLength={40} />
          <LoadingButton loading={busy === "link"} loadingText="Looking it up..." type="submit" className="btn-ghost" disabled={locked || !site.on || !username.trim()}>
            Link {site.name}
          </LoadingButton>
          {!site.on && <p className="w-full text-xs text-slate-500">Turned off on this server.</p>}
        </form>
      )}
      {site.linkOnly && <p className="text-xs text-slate-500">LeetCode doesn&apos;t allow other sites to read profiles, so this is only a link. It never affects your scores.</p>}

      {p && !site.linkOnly && (
        <div className="space-y-1 text-sm text-slate-600">
          <ProfileFacts kind={kind} stats={p.stats} />
          <p className="text-xs text-slate-500">
            {p.syncedAt ? `Updated ${ago(p.syncedAt)}.` : "No numbers yet."} {p.error}
          </p>
        </div>
      )}
      {p && !site.linkOnly && !p.verified && (
        <div className="space-y-2 rounded-xl bg-slate-50 p-4 text-sm text-slate-700">
          <p>
            Prove it&apos;s yours: add <code className="rounded bg-white px-1.5 py-0.5 font-semibold text-ink-900">{p.code}</code> to your {site.name} {site.proofField}, save it, then check. You can remove it afterwards.
          </p>
          <LoadingButton loading={busy === "verify"} loadingText="Checking..." className="btn-ghost" onClick={() => run("verify", "/verify", { method: "POST" })}>
            Check for the code
          </LoadingButton>
        </div>
      )}
      {p && (
        <div className="flex flex-wrap gap-2">
          {!site.linkOnly && (
            <LoadingButton loading={busy === "sync"} loadingText="Refreshing..." className="btn-ghost py-1.5 text-xs" onClick={() => run("sync", "/sync", { method: "POST" })}>
              <RefreshCw className="size-3.5" /> Refresh now
            </LoadingButton>
          )}
          <LoadingButton loading={busy === "unlink"} loadingText="Unlinking..." className="btn-ghost py-1.5 text-xs" onClick={() => run("unlink", "", { method: "DELETE" })}>
            <Unlink className="size-3.5" /> Unlink {site.name}
          </LoadingButton>
        </div>
      )}
      <ErrorNote error={error} />
    </li>
  );
}
