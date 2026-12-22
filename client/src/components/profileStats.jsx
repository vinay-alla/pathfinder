import { BadgeCheck, Code2, ExternalLink, Github } from "lucide-react";
import { ago } from "../lib/time.js";

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function ProfileIcon({ kind, className = "size-4" }) {
  return kind === "github" ? <Github className={className} aria-hidden="true" /> : <Code2 className={className} aria-hidden="true" />;
}

/** One line of facts from a linked profile */
export function ProfileFacts({ kind, stats }) {
  if (!stats) return null;
  const facts =
    kind === "github"
      ? [
          plural(stats.repos, "own repository", "own repositories"),
          stats.languages.length > 0 && stats.languages.slice(0, 3).map((l) => l.name).join(", "),
          `pushed code on ${stats.activeDays} of the last 30 days`,
        ]
      : [stats.maxRating ? `rating ${stats.rating}, best ${stats.maxRating}` : "no contest rating yet", `${plural(stats.solved, "problem")} solved`];
  return <span>{facts.filter(Boolean).join("; ")}</span>;
}

/** A recruiter's view: proven accounts, and LeetCode as a plain link */
export function LinkedProfiles({ profiles }) {
  if (!profiles?.length) return null;
  return (
    <section className="card" aria-labelledby="linked-profiles">
      <h3 id="linked-profiles" className="mb-1 font-bold text-ink-900">
        Coding profiles
      </h3>
      <p className="mb-3 text-xs text-slate-500">Linked by the student. &quot;Publicly verified&quot; means they proved the account is theirs and the numbers come from that site.</p>
      <ul className="space-y-3">
        {profiles.map((p) => (
          <li key={p.kind} className="flex items-start gap-3 text-sm">
            <ProfileIcon kind={p.kind} className="mt-0.5 size-4 shrink-0 text-ink-600" />
            <div className="min-w-0">
              <a href={p.url} target="_blank" rel="noreferrer nofollow" className="inline-flex items-center gap-1 font-semibold text-ink-900 underline">
                {p.name}: {p.username} <ExternalLink className="size-3" aria-hidden="true" />
              </a>
              <div className="text-slate-600">
                <ProfileFacts kind={p.kind} stats={p.stats} />
              </div>
              <div className="text-xs text-slate-500">{p.verified ? `Self-linked, publicly verified. Updated ${ago(p.syncedAt)}` : "Self-linked, not checked"}</div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ProfileChips({ profiles }) {
  const proven = (profiles || []).filter((p) => p.verified);
  if (!proven.length) return null;
  return (
    <div className="mt-2 flex flex-wrap gap-1">
      {proven.map((p) => (
        <span key={p.kind} className="chip gap-1 bg-emerald-50 text-emerald-700" title="Self-linked, publicly verified">
          <BadgeCheck className="size-3" /> {p.kind === "github" ? `GitHub: ${p.stats.repos} repos` : `Codeforces: ${p.stats.maxRating || `${p.stats.solved} solved`}`}
        </span>
      ))}
    </div>
  );
}
