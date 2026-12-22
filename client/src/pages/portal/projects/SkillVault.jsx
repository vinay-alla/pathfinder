import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BadgeCheck, ExternalLink, Hourglass, ShieldCheck } from "lucide-react";
import { ProfileFacts, ProfileIcon } from "../../../components/profileStats.jsx";
import { api } from "../../../lib/api.js";

export default function SkillVault({ vault, onOpenProject }) {
  if (!vault) return null;
  const verified = vault.skills.filter((s) => s.status === "verified");
  const evidence = vault.skills.filter((s) => s.status !== "verified");

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <Tile label="Verified skills" value={vault.verifiedCount} tone="text-emerald-700" />
        <Tile label="Skills with evidence in progress" value={evidence.length} tone="text-amber-600" />
        <Tile label="Total skills in vault" value={vault.skills.length} tone="text-ink-900" />
      </div>

      <div className="card">
        <h2 className="mb-1 flex items-center gap-2 font-bold text-ink-900">
          <ShieldCheck className="size-5 text-emerald-700" /> Skill Vault
        </h2>
        <p className="mb-4 text-sm text-slate-500">
          Every skill here is backed by a Pathfinder project with a milestone checklist. <b>Verified</b> means every milestone is done and we
          checked that the GitHub repository is your own. Recruiters see these on your profile with links to your work.
        </p>
        {vault.skills.length === 0 ? (
          <div className="rounded-xl bg-white/50 p-8 text-center text-sm text-slate-500">
            Your vault is empty. Start a project, complete milestones, then use <b>Save evidence to Skill Vault</b> or <b>Submit completed project</b>.
          </div>
        ) : (
          <div className="space-y-6">
            {[
              ["Verified", verified, true],
              ["Evidence, not verified", evidence, false],
            ].map(
              ([title, list, ok]) =>
                list.length > 0 && (
                  <div key={title}>
                    <div className={`label ${ok ? "text-emerald-700!" : "text-amber-600!"}`}>{title}</div>
                    <div className="grid gap-3 md:grid-cols-2">
                      {list.map((s) => (
                        <div key={s.skill} className={`rounded-xl border p-4 ${ok ? "border-emerald-200 bg-emerald-50/40" : "border-amber-200 bg-amber-50/30"}`}>
                          <div className="flex items-center gap-2 font-semibold text-ink-900">
                            {ok ? <BadgeCheck className="size-4 text-emerald-700" /> : <Hourglass className="size-4 text-amber-500" />}
                            {s.skill}
                            <span className="chip ml-auto bg-white text-slate-500">
                              {s.evidence.length} project{s.evidence.length > 1 ? "s" : ""}
                            </span>
                          </div>
                          <ul className="mt-2 space-y-1.5">
                            {s.evidence.map((e) => (
                              <li key={String(e.project)} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                <button className="truncate text-left text-slate-600 hover:text-ink-600" onClick={() => onOpenProject(String(e.project))}>
                                  {e.projectTitle} · {e.milestonesDone}/{e.milestonesTotal} milestones
                                </button>
                                {e.repoUrl && (
                                  <a href={e.repoUrl} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-ink-600 hover:underline">
                                    <ExternalLink className="size-3" /> Repo
                                  </a>
                                )}
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  </div>
                )
            )}
          </div>
        )}
      </div>
      <PublicEvidence />
    </div>
  );
}

function PublicEvidence() {
  const [sites, setSites] = useState({});
  useEffect(() => {
    api("/profiles").then((r) => setSites(r.profiles)).catch(() => {});
  }, []);
  const linked = Object.entries(sites).filter(([, s]) => s.profile?.stats);
  return (
    <div className="card space-y-3">
      <h2 className="font-bold text-ink-900">From your coding profiles</h2>
      {linked.map(([kind, s]) => (
        <div key={kind} className="flex items-start gap-3 text-sm text-slate-600">
          <ProfileIcon kind={kind} className="mt-0.5 size-4 shrink-0 text-ink-600" />
          <div>
            <b className="text-ink-900">
              {s.name}: {s.profile.username}
            </b>{" "}
            <span className={`chip ${s.profile.verified ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{s.profile.verified ? "Self-linked, publicly verified" : "Self-linked, not proven yet"}</span>
            <div>
              <ProfileFacts kind={kind} stats={s.profile.stats} />
            </div>
          </div>
        </div>
      ))}
      <Link to="/app/settings" className="inline-block text-sm font-semibold text-ink-700 underline">
        {linked.length ? "Manage profiles in Settings" : "Link GitHub or Codeforces in Settings"}
      </Link>
    </div>
  );
}

function Tile({ label, value, tone }) {
  return (
    <div className="card">
      <div className="text-[11px] font-semibold text-slate-500">{label}</div>
      <div className={`mt-1 text-3xl font-extrabold ${tone}`}>{value}</div>
    </div>
  );
}
