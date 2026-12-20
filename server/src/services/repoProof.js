// A skill is only "verified" when the repository behind it really exists and belongs to the GitHub
// account this student signed in with. Anything else is kept as the student's own evidence.
const REPO = /^https?:\/\/(?:www\.)?github\.com\/([\w-]{1,39})\/([\w.-]{1,100}?)(?:\.git)?\/?$/i;

export async function checkRepo(user, repoUrl) {
  const m = REPO.exec(String(repoUrl || "").trim());
  if (!m) return { ok: false, reason: "Only a link to a GitHub repository can be verified." };
  const githubId = user.providers?.github;
  if (!githubId) return { ok: false, reason: "Sign in once with GitHub, using the same email, so we can confirm the repository is yours." };
  try {
    const r = await fetch(`https://api.github.com/repos/${m[1]}/${m[2]}`, {
      headers: { Accept: "application/vnd.github+json", "User-Agent": "Pathfinder", ...(process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}) },
      signal: AbortSignal.timeout(8000),
    });
    if (r.status === 404) return { ok: false, reason: "We couldn't find that repository. Check the link and that the repository is public." };
    if (!r.ok) return { ok: false, reason: "GitHub didn't answer. Try verifying again in a few minutes." };
    const repo = await r.json();
    if (String(repo.owner?.id) !== String(githubId)) return { ok: false, reason: "That repository belongs to a different GitHub account." };
    if (repo.fork) return { ok: false, reason: "That repository is a fork, so it can't show your own work." };
    if (!repo.size) return { ok: false, reason: "That repository is empty." };
    return { ok: true };
  } catch {
    return { ok: false, reason: "GitHub didn't answer. Try verifying again in a few minutes." };
  }
}
