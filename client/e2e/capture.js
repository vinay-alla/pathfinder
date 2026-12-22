// Captures the README media from a freshly seeded local instance:
//   docs/screenshots/*.png  - the key screens
//   docs/demo.gif           - a ~60-second tour (needs ffmpeg: FFMPEG=path or ffmpeg on PATH)
//
//   npm run build && npm run screenshots          (PW_CHANNEL=chrome to use installed Chrome)
//   npm run screenshots -- --stills               (screenshots only, no ffmpeg needed)
import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const SHOTS = path.join(ROOT, "docs/screenshots");
const FRAMES = path.join(ROOT, "client/e2e/.out/frames");
const PORT = 5056;
const BASE = `http://localhost:${PORT}`;
const FFMPEG = process.env.FFMPEG || "ffmpeg";
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- server ---------------------------------------------------------------------
const server = spawn(process.execPath, [path.join(ROOT, "server/scripts/e2e-server.js")], { env: { ...process.env, PORT: String(PORT) }, stdio: "inherit" });
for (let i = 0; ; i++) {
  try {
    if ((await fetch(`${BASE}/api/health`)).ok) break;
  } catch {
    /* not up yet */
  }
  if (i > 120) throw new Error("e2e server didn't start");
  await pause(500);
}

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || undefined });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const page = await context.newPage();

async function signIn(email, role = "student") {
  await page.request.post(`${BASE}/api/auth/login`, { data: { email, password: "demo1234", role } });
}
const go = async (p) => {
  await page.goto(BASE + p);
  await page.waitForLoadState("networkidle");
};
const click = (role, name) => page.getByRole(role, { name }).first().click();
// Shows the top of the page, or scrolls to the given element
const shot = async (name, target) => {
  if (target) await target.evaluate((el) => el.scrollIntoView({ block: "center" }));
  else await page.evaluate(() => window.scrollTo(0, 0));
  await pause(600);
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
  console.log(`  screenshot ${name}.png`);
};

// ---- screenshots ------------------------------------------------------------------
mkdirSync(SHOTS, { recursive: true });
const PRIYA = "priya@demo.pathfinder.local";
await signIn(PRIYA);
// Give Priya a skill-gap run and a roadmap so every page has content
await go("/app/skill-gap");
await click("button", /Analyze skill gap/);
await page.getByRole("heading", { name: "MISSING PRIORITY SKILLS" }).waitFor();
await go("/app/roadmap");
await click("button", "Generate my roadmap");
await page.getByRole("button", { name: /^Stage 1/ }).waitFor();

await go("/app");
await shot("1-home");
await go("/app/skill-gap");
await click("button", /Analyze skill gap/);
const missing = page.getByRole("heading", { name: "MISSING PRIORITY SKILLS" });
await missing.waitFor();
await shot("2-skill-gap", missing);
await go("/app/learn");
await click("link", /Continue lesson/);
await page.waitForLoadState("networkidle");
await shot("3-learn-lesson");
await go("/app/practice");
await click("button", /^Two Sum/);
await page.getByLabel("Your solution").fill(
  "function twoSum(nums, target) {\n  const seen = new Map();\n  for (let i = 0; i < nums.length; i++) {\n    const need = target - nums[i];\n    if (seen.has(need)) return [seen.get(need), i];\n    seen.set(nums[i], i);\n  }\n}\n"
);
await click("button", /^Submit/);
await page.getByText("Accepted. All tests passed!").waitFor();
await shot("4-practice-coding");
await go("/app/interview");
await click("button", /^Technical Round/);
await click("button", "Start interview");
await page.getByPlaceholder(/Type your response/).fill("I am a final-year CSE student focused on machine learning. I built a RAG knowledge assistant used by 300 students, and interned at a startup where I cut model inference latency by 40%. I want this role because it lets me ship ML features that reach real users.");
await shot("5-mock-interview");
await signIn("recruiter@demo.pathfinder.local", "recruiter");
await go("/app/pipeline");
await shot("6-recruiter-pipeline");
await signIn("college@demo.pathfinder.local", "college");
await go("/app");
await page.getByRole("heading", { name: "Placement outcomes" }).waitFor();
await shot("7-college-dashboard");
await signIn("mentor@demo.pathfinder.local", "mentor");
await go("/app");
await click("link", /Aarav Sharma/);
await page.getByRole("heading", { name: "Goals" }).waitFor();
await shot("8-mentor-mentee");
await signIn("aarav@demo.pathfinder.local");
await go("/app/mentoring");
await page.getByRole("heading", { name: "Goals from your mentors" }).waitFor();
await shot("9-mentors-and-college");
await signIn(PRIYA);
await go("/app/jobs");
await page.getByText(/% match/).first().waitFor();
await shot("10-jobs");
await go("/app/progress");
await shot("11-progress");
await signIn("admin@demo.pathfinder.local", "admin");
await go("/app/admin/sources");
await page.getByRole("region", { name: "Remotive" }).waitFor();
await shot("13-data-sources");
await signIn(PRIYA);
await page.evaluate(() => localStorage.setItem("pf_theme", "dark"));
await go("/app");
await shot("12-home-dark");
await page.evaluate(() => localStorage.removeItem("pf_theme"));

if (process.argv.includes("--stills")) {
  await browser.close();
  server.kill();
  process.exit(0);
}

// ---- 60-second tour GIF -------------------------------------------------------------
rmSync(FRAMES, { recursive: true, force: true });
mkdirSync(FRAMES, { recursive: true });
await signIn(PRIYA);
const tour = await context.newPage();
const cdp = await context.newCDPSession(tour);
const frames = [];
cdp.on("Page.screencastFrame", async ({ data, metadata, sessionId }) => {
  const file = path.join(FRAMES, `${String(frames.length).padStart(5, "0")}.jpg`);
  writeFileSync(file, Buffer.from(data, "base64"));
  frames.push({ file, t: metadata.timestamp });
  await cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
});
const t = (role, name) => tour.getByRole(role, { name }).first();
const scroll = async (px, steps = 6) => {
  for (let i = 0; i < steps; i++) {
    await tour.mouse.wheel(0, px / steps);
    await pause(120);
  }
};
await tour.goto(`${BASE}/app`);
await tour.waitForLoadState("networkidle");
await cdp.send("Page.startScreencast", { format: "jpeg", quality: 80, maxWidth: 1440, maxHeight: 900, everyNthFrame: 1 });
const started = Date.now();

await pause(2500);
await scroll(700);
await pause(2000);
await t("link", "Skill Gap").click();
await pause(1200);
await t("button", /Analyze skill gap/).click();
await pause(2500);
await scroll(600);
await pause(1500);
await t("link", "Build my roadmap").click();
await pause(3000);
await scroll(500);
await pause(1500);
await t("link", "Learn Module").click();
await pause(1500);
await t("link", /Continue lesson/).click();
await pause(3000);
await scroll(800);
await pause(1500);
await t("link", "Practice Lab").click();
await pause(1500);
await t("button", /^Valid Parentheses/).click();
await pause(1000);
await tour.getByLabel("Your solution").fill("");
await tour.getByLabel("Your solution").pressSequentially(
  "function isValid(s) {\n  const pair = { ')': '(', ']': '[', '}': '{' }, st = [];\n  for (const c of s) {\n    if (!pair[c]) st.push(c);\n    else if (st.pop() !== pair[c]) return false;\n  }\n  return st.length === 0;\n}",
  { delay: 12 }
);
await t("button", /^Submit/).click();
await pause(3000);
await t("link", "AI Mock Interview").click();
await pause(1200);
await t("button", "Start interview").click();
await pause(1500);
await tour.getByPlaceholder(/Type your response/).pressSequentially("I led our final-year project team and recovered a two-week delay by cutting scope early.", { delay: 15 });
await t("button", /Submit answer/).click();
await pause(2500);
await t("link", "ATS Resume").click();
await pause(1500);
await t("button", /^ATS Insights/).click();
await pause(800);
await t("button", /Run ATS scan/).click();
await pause(3000);
await scroll(700);
await pause(1500);
// Live update: a recruiter, signed in elsewhere, moves this student while their page is open
const tourAsStudent = "arjun@demo.pathfinder.local";
await tour.request.post(`${BASE}/api/auth/login`, { data: { email: tourAsStudent, password: "demo1234", role: "student" } });
await tour.goto(`${BASE}/app/jobs`);
await pause(2500);
await t("tab", /My applications/).click();
await pause(1500);
const elsewhere = await browser.newContext();
await elsewhere.request.post(`${BASE}/api/auth/login`, { data: { email: "recruiter@demo.pathfinder.local", password: "demo1234", role: "recruiter" } });
const csrf = (await elsewhere.cookies()).find((c) => c.name === "pf_csrf").value;
const { candidates } = await (await elsewhere.request.get(`${BASE}/api/recruiter/candidates?limit=50`)).json();
const arjun = candidates.find((c) => c.name.startsWith("Arjun"));
await elsewhere.request.patch(`${BASE}/api/recruiter/pipeline/${arjun.id || arjun._id}`, { headers: { "X-CSRF-Token": csrf }, data: { status: "hired" } });
await tour.locator('[aria-current="step"]').filter({ hasText: "Offer" }).first().waitFor();
await pause(3000);
// The college and mentor portals: swap the session, then load that role's home page
const tourAs = async (email, role) => {
  await tour.request.post(`${BASE}/api/auth/login`, { data: { email, password: "demo1234", role } });
  await tour.goto(`${BASE}/app`);
};
await tourAs("college@demo.pathfinder.local", "college");
await tour.getByRole("heading", { name: "Placement outcomes" }).waitFor();
await pause(2500);
await scroll(500);
await pause(1500);
await tourAs("mentor@demo.pathfinder.local", "mentor");
await t("link", /Aarav Sharma/).waitFor();
await pause(1500);
await t("link", /Aarav Sharma/).click();
await tour.getByRole("heading", { name: "Goals" }).waitFor();
await pause(2500);
const elapsed = Date.now() - started;
if (elapsed < 60_000) await pause(Math.min(4000, 60_000 - elapsed));
await cdp.send("Page.stopScreencast");
console.log(`  tour: ${frames.length} frames over ${((Date.now() - started) / 1000).toFixed(0)}s`);

await browser.close();
server.kill();

// Frames arrive only when the screen changes, so hold each one until the next arrives
const list = frames.map((f, i) => `file '${f.file.replace(/\\/g, "/")}'\nduration ${Math.max(0.04, (frames[i + 1]?.t ?? f.t + 2) - f.t).toFixed(3)}`).join("\n");
const listFile = path.join(FRAMES, "list.txt");
writeFileSync(listFile, `${list}\nfile '${frames.at(-1).file.replace(/\\/g, "/")}'\n`);
const gif = path.join(ROOT, "docs/demo.gif");
const ff = spawnSync(
  FFMPEG,
  ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", listFile, "-vf", "fps=8,scale=960:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle", gif],
  { stdio: "inherit" }
);
if (ff.error || ff.status !== 0) console.error("ffmpeg failed: set FFMPEG to an ffmpeg binary to build docs/demo.gif");
else console.log("  docs/demo.gif");
process.exit(0);
