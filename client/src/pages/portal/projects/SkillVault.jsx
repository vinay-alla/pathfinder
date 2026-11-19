import { BadgeCheck, ExternalLink, Hourglass, ShieldCheck } from "lucide-react";

export default function SkillVault({ vault, onOpenProject }) {
  if (!vault) return null;
  const verified = vault.skills.filter((s) => s.status === "verified");
  const evidence = vault.skills.filter((s) => s.status !== "verified");

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <Tile label="Verified skills" value={vault.verifiedCount} tone="text-emerald-600" />
        <Tile label="Skills with evidence in progress" value={evidence.length} tone="text-amber-600" />
        <Tile label="Total skills in vault" value={vault.skills.length} tone="text-aubergine-900" />
      </div>

      <div className="card">
        <h2 className="mb-1 flex items-center gap-2 font-bold text-aubergine-900">
          <ShieldCheck className="size-5 text-emerald-600" /> Skill Vault
        </h2>
        <p className="mb-4 text-sm text-slate-500">
          Every skill here is backed by a Pathfinder project with a milestone checklist. <b>Verified</b> means the project was submitted with all milestones done and a
          repository link. Recruiters see these on your profile with links to your work.
        </p>
        {vault.skills.length === 0 ? (
          <div className="rounded-xl bg-white/50 p-8 text-center text-sm text-slate-500">
            Your vault is empty. Start a project, complete milestones, then use <b>Save evidence to Skill Vault</b> or <b>Submit completed project</b>.
          </div>
        ) : (
          <div className="space-y-6">
            {[
              ["Verified", verified, true],
              ["Evidence in progress", evidence, false],
            ].map(
              ([title, list, ok]) =>
                list.length > 0 && (
                  <div key={title}>
                    <div className={`label ${ok ? "text-emerald-600!" : "text-amber-600!"}`}>{title}</div>
                    <div className="grid gap-3 md:grid-cols-2">
                      {list.map((s) => (
                        <div key={s.skill} className={`rounded-xl border p-4 ${ok ? "border-emerald-200 bg-emerald-50/40" : "border-amber-200 bg-amber-50/30"}`}>
                          <div className="flex items-center gap-2 font-semibold text-aubergine-900">
                            {ok ? <BadgeCheck className="size-4 text-emerald-600" /> : <Hourglass className="size-4 text-amber-500" />}
                            {s.skill}
                            <span className="chip ml-auto bg-white text-slate-500">
                              {s.evidence.length} project{s.evidence.length > 1 ? "s" : ""}
                            </span>
                          </div>
                          <ul className="mt-2 space-y-1.5">
                            {s.evidence.map((e) => (
                              <li key={String(e.project)} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                <button className="truncate text-left text-slate-600 hover:text-aubergine-600" onClick={() => onOpenProject(String(e.project))}>
                                  {e.projectTitle} · {e.milestonesDone}/{e.milestonesTotal} milestones
                                </button>
                                {e.repoUrl && (
                                  <a href={e.repoUrl} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-aubergine-600 hover:underline">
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
    </div>
  );
}

function Tile({ label, value, tone }) {
  return (
    <div className="card">
      <div className="text-[11px] font-semibold text-slate-500 uppercase">{label}</div>
      <div className={`mt-1 text-3xl font-extrabold ${tone}`}>{value}</div>
    </div>
  );
}
