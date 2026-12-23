// Backups go to a private repository only, encrypted only, and are read back before they count.
import { after, describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { KEEP, store } from "../../scripts/backup-store.mjs";
import { fakeGitHub } from "./fixtures/fakeGitHub.js";

const servers = [];
after(() => servers.forEach((s) => s.close()));
const setUp = async (options) => {
  const gh = await fakeGitHub(options);
  servers.push(gh);
  return { gh, s: store({ repo: "me/vault", token: "test-token", api: gh.api }) };
};
const encrypted = (text) => Buffer.concat([Buffer.from([0x8c]), Buffer.from(text)]);

describe("backup storage", () => {
  test("saves, lists and fetches the same bytes", async () => {
    const { s } = await setUp();
    await s.save(encrypted("monday"), new Date("2026-12-21T21:23:00Z"));
    await s.save(encrypted("tuesday"), new Date("2026-12-22T21:23:00Z"));
    assert.deepEqual((await s.list()).map((b) => b.tag), ["backup-20261222T212300Z", "backup-20261221T212300Z"]);
    assert.deepEqual((await s.fetch("latest")).bytes, encrypted("tuesday"));
    assert.deepEqual((await s.fetch("backup-20261221T212300Z")).bytes, encrypted("monday"));
    await assert.rejects(s.fetch("backup-20200101T000000Z"), /no backup with that name/);
  });
  test("refuses a public repository and never sends it anything", async () => {
    const { gh, s } = await setUp({ isPrivate: false });
    await assert.rejects(s.save(encrypted("secret")), /public/);
    assert.equal(gh.state.releases.length + gh.state.files.size, 0);
  });
  test("refuses a file that isn't encrypted", async () => {
    const { gh, s } = await setUp();
    await assert.rejects(s.save(Buffer.from([0x1f, 0x8b, 1, 2])), /isn't encrypted/);
    assert.equal(gh.state.releases.length, 0);
  });
  test("a copy that comes back different isn't kept, and older backups stay", async () => {
    const { gh, s } = await setUp();
    await s.save(encrypted("good"), new Date("2026-12-21T21:23:00Z"));
    gh.state.corrupt = true;
    await assert.rejects(s.save(encrypted("bad"), new Date("2026-12-22T21:23:00Z")), /checksum/);
    assert.deepEqual((await s.fetch("latest")).bytes, encrypted("good"));
    assert.equal(gh.state.tags.size, 1);
  });
  test(`keeps the newest ${KEEP} and leaves other releases alone`, async () => {
    const { gh, s } = await setUp();
    gh.state.releases.push({ id: 999, tag_name: "v1.0", body: "", assets: [] });
    for (let d = 1; d <= KEEP + 2; d++) await s.save(encrypted(`day ${d}`), new Date(Date.UTC(2026, 10, d)));
    const all = await s.list();
    assert.equal(all.length, KEEP);
    assert.equal(all.at(-1).tag, "backup-20261103T000000Z");
    assert.ok(gh.state.releases.some((r) => r.tag_name === "v1.0"));
  });
  test("a wrong token or missing settings fail without showing the token", async () => {
    const { gh } = await setUp();
    await assert.rejects(store({ repo: "me/vault", token: "wrong-secret", api: gh.api }).save(encrypted("x")), (e) => /401/.test(e.message) && !e.message.includes("wrong-secret"));
    assert.throws(() => store({ repo: "", token: "t" }), /BACKUP_REPO/);
    assert.throws(() => store({ repo: "me/vault" }), /BACKUP_REPO_TOKEN/);
  });
  test("the workflow never publishes a backup as an artifact", () => {
    const yml = readFileSync(new URL("../../.github/workflows/backup.yml", import.meta.url), "utf8");
    assert.ok(!yml.includes("upload-artifact"));
    assert.ok(yml.includes("backup-store.mjs save"));
  });
});
