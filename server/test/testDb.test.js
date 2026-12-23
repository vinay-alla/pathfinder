import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { testDbFolder } from "../src/db.js";

test("a test database clears up after killed ones, and leaves running ones and other folders alone", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "pf-folder-"));
  const dead = spawnSync(process.execPath, ["-e", ""]).pid;
  for (const name of [`${dead}-abc`, `${process.pid}-abc`, "something-else"]) fs.mkdirSync(path.join(root, name));
  const mine = testDbFolder(root);
  assert.deepEqual(fs.readdirSync(root).sort(), [path.basename(mine), `${process.pid}-abc`, "something-else"].sort());
  fs.rmSync(root, { recursive: true });
});
