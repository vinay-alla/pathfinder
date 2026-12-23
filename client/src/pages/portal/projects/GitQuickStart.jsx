import { useState } from "react";
import { Check, Copy, GitBranch } from "lucide-react";
import { useAuth } from "../../../lib/auth.jsx";

const NL = "\n";
const slugify = (s) =>
  String(s || "project")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60) || "project";

/** Copy-paste git commands to put a project on GitHub, plus a commit per milestone. */
export default function GitQuickStart({ project }) {
  const { user } = useAuth();
  const [copied, setCopied] = useState("");
  const gh = user?.githubUsername || "<your-username>";
  const repo = slugify(project.title);
  const existing = /github\.com\/[^/]+\/[^/\s]+/.test(project.repoUrl || "");
  const remote = existing ? `${project.repoUrl.replace(/\/$/, "").replace(/\.git$/, "")}.git` : `https://github.com/${gh}/${repo}.git`;

  const setup = existing
    ? [`git clone ${remote}`, `cd ${remote.split("/").pop().replace(/\.git$/, "")}`]
    : [
        `mkdir ${repo} && cd ${repo}`,
        "git init",
        `echo "# ${project.title}" > README.md`,
        "git add .",
        'git commit -m "Initial commit"',
        "git branch -M main",
        `git remote add origin ${remote}`,
        "git push -u origin main",
      ];
  const perMilestone = ["git checkout -b feature/milestone-1", "git add .", `git commit -m "${(project.milestones?.[0]?.title || "M1").replace(/"/g, "'")}"`, "git push -u origin feature/milestone-1"];

  const copy = async (id, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(id);
      setTimeout(() => setCopied(""), 1500);
    } catch {
      /* clipboard blocked; the text is still selectable */
    }
  };

  return (
    <div className="space-y-3 rounded-xl border border-ink-950/10 p-4">
      <h3 className="flex items-center gap-2 font-bold text-ink-900">
        <GitBranch className="size-4" /> Git & GitHub quick start
      </h3>
      {!existing && (
        <p className="text-xs text-slate-500">
          First create an empty repository named <b>{repo}</b> on{" "}
          <a className="font-semibold text-brand-600 underline" href="https://github.com/new" target="_blank" rel="noreferrer">
            github.com/new
          </a>
          {user?.githubUsername ? "" : " (add your GitHub username in the GitHub tab to fill in the link)"}, then run:
        </p>
      )}
      <Block title={existing ? "Get your repository" : "Create and push"} lines={setup} copied={copied === "setup"} onCopy={() => copy("setup", setup.join(NL))} />
      <Block title="Work on each milestone in its own branch" lines={perMilestone} copied={copied === "branch"} onCopy={() => copy("branch", perMilestone.join(NL))} />
      <p className="text-xs text-slate-500">Open a pull request for each milestone on GitHub. A clean commit history is something recruiters look at.</p>
    </div>
  );
}

function Block({ title, lines, copied, onCopy }) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-600">{title}</span>
        <button className="flex items-center gap-1 text-xs font-semibold text-brand-600" onClick={onCopy}>
          {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />} {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre role="region" aria-label="Git commands" tabIndex={0} className="theme-fixed overflow-x-auto rounded-xl bg-navy-950 p-3 font-mono text-xs leading-relaxed text-ink-50">{lines.join(NL)}</pre>
    </div>
  );
}
