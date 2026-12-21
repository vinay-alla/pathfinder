// Copies the practice problems' test cases to the server, which re-runs JavaScript submissions.
//   node scripts/export-problems.mjs     (from client/, after changing a problem)
import { writeFileSync } from "node:fs";
import { PROBLEMS } from "../src/lib/problemBank.js";

export const exported = () =>
  Object.fromEntries(PROBLEMS.map((p) => [p.id, { title: p.title, topic: p.topic, difficulty: p.difficulty, fn: p.fn, tests: [...p.tests, ...p.hidden].map(({ args, expected }) => ({ args, expected })) }]));

if (process.argv[1]?.endsWith("export-problems.mjs")) writeFileSync(new URL("../../server/src/data/problems.json", import.meta.url), JSON.stringify(exported()) + "\n");
