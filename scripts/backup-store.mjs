// Keeps encrypted backups in a private GitHub repository, as release files.
//
//   node scripts/backup-store.mjs save pathfinder.archive.gz.gpg    keeps the newest 14
//   node scripts/backup-store.mjs list
//   node scripts/backup-store.mjs fetch latest pathfinder.archive.gz.gpg
//
// BACKUP_REPO        owner/name of a PRIVATE repository; anything else is refused
// BACKUP_REPO_TOKEN  fine-grained token for that one repository, with Contents: read and write
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

export const KEEP = 14;
const TAG = /^backup-\d{8}T\d{6}Z$/;
const NAME = "pathfinder.archive.gz.gpg";
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

export function store({ repo, token, api = "https://api.github.com" }) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo || "")) throw new Error("BACKUP_REPO must look like owner/name");
  if (!token) throw new Error("BACKUP_REPO_TOKEN isn't set");
  const call = async (url, { method = "GET", body, headers, ok = [200] } = {}) => {
    const res = await fetch(url.startsWith("http") ? url : `${api}/repos/${repo}${url}`, {
      method,
      body,
      headers: { Accept: "application/vnd.github+json", Authorization: `Bearer ${token}`, "User-Agent": "backup-store", "X-GitHub-Api-Version": "2022-11-28", ...headers },
      signal: AbortSignal.timeout(300_000),
    });
    if (!ok.includes(res.status)) throw new Error(`GitHub answered ${res.status} to ${method} ${url.startsWith("http") ? "the file" : url || "the repository"}`);
    return res;
  };
  const json = async (...args) => (await call(...args)).json();

  /** Fails unless the repository is private. Checked every time: it could be made public later. */
  async function checkPrivate() {
    const r = await json("");
    if (r.private !== true) throw new Error("BACKUP_REPO is public. Backups are only stored in a private repository.");
    return r;
  }
  async function list() {
    const all = [];
    for (let page = 1; ; page++) {
      const batch = await json(`/releases?per_page=100&page=${page}`);
      all.push(...batch);
      if (batch.length < 100) break;
    }
    return all
      .filter((r) => TAG.test(r.tag_name) && !r.draft)
      .map((r) => ({ id: r.id, tag: r.tag_name, sha256: /sha256: ([0-9a-f]{64})/.exec(r.body || "")?.[1], file: r.assets.find((a) => a.name === NAME) }))
      .sort((a, b) => (a.tag < b.tag ? 1 : -1));
  }
  async function download(backup) {
    if (!backup?.file || !backup.sha256) throw new Error("That backup is incomplete");
    const bytes = Buffer.from(await (await call(backup.file.url, { headers: { Accept: "application/octet-stream" } })).arrayBuffer());
    if (sha256(bytes) !== backup.sha256) throw new Error("The stored backup doesn't match its checksum");
    return bytes;
  }
  const remove = async (b) => {
    await call(`/releases/${b.id}`, { method: "DELETE", ok: [204, 404] });
    await call(`/git/refs/tags/${b.tag}`, { method: "DELETE", ok: [204, 404, 422] });
  };

  async function save(bytes, now = new Date()) {
    // The first byte of a file encrypted with a passphrase by gpg. A plain dump must never leave the machine.
    if (![0x8c, 0xc3].includes(bytes[0])) throw new Error("This file isn't encrypted, so it won't be stored");
    await checkPrivate();
    const tag = `backup-${now.toISOString().replace(/[-:]|\.\d+/g, "")}`;
    const release = await json("/releases", { method: "POST", ok: [201], body: JSON.stringify({ tag_name: tag, name: tag, body: `sha256: ${sha256(bytes)}`, draft: false }) });
    try {
      const file = await json(`${release.upload_url.replace(/\{.*$/, "")}?name=${NAME}`, { method: "POST", ok: [201], body: bytes, headers: { "Content-Type": "application/octet-stream" } });
      // Read it back: only a copy that can be fetched and matches counts as a backup
      await download({ file, sha256: sha256(bytes) });
    } catch (e) {
      await remove({ id: release.id, tag }).catch(() => {});
      throw e;
    }
    const old = (await list()).slice(KEEP);
    for (const b of old) await remove(b);
    return { tag, removed: old.length };
  }
  async function fetchBackup(which = "latest") {
    const all = await list();
    const one = which === "latest" ? all.find((b) => b.file && b.sha256) : all.find((b) => b.tag === which);
    if (!one) throw new Error(which === "latest" ? "There are no backups yet" : "There is no backup with that name");
    return { tag: one.tag, bytes: await download(one) };
  }
  return { checkPrivate, list, save, fetch: fetchBackup };
}

async function main([command, a, b]) {
  const s = store({ repo: process.env.BACKUP_REPO, token: process.env.BACKUP_REPO_TOKEN, api: process.env.GITHUB_API_URL || undefined });
  if (command === "save" && a) {
    const { tag, removed } = await s.save(await readFile(a));
    console.log(`Stored ${tag} in the private repository and read it back.${removed ? ` Removed ${removed} old.` : ""}`);
  } else if (command === "list") for (const x of await s.list()) console.log(x.tag, x.file ? `${Math.ceil(x.file.size / 1024)} KB` : "incomplete");
  else if (command === "fetch" && a) {
    const { tag, bytes } = await s.fetch(a);
    await writeFile(b || NAME, bytes);
    console.log(`Fetched ${tag} to ${path.resolve(b || NAME)}`);
  } else throw new Error("Use: save <file> | list | fetch <latest or name> [file]");
}
if (import.meta.url === pathToFileURL(process.argv[1] || "").href)
  main(process.argv.slice(2)).catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
