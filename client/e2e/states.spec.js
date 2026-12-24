// Every page of every portal while its data is slow, when it can't be loaded, and when there is none
// yet, in light and dark mode. Nothing may stay blank, spin for ever or be unreadable.
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { demo, signInWithToken } from "./helpers.js";

const id = (path) => async (request) => (await (await request.get(path)).json()).candidates[0].id;
// Lessons belong to a roadmap, which the demo students don't have until they ask for one
async function firstLesson(request) {
  const csrf = (await request.storageState()).cookies.find((c) => c.name === "pf_csrf").value;
  const made = await request.post("/api/ai/roadmap", { data: { role: "Data Analyst" }, headers: { "X-CSRF-Token": csrf } });
  expect(made.ok()).toBe(true);
  return "/app/learn/0/0";
}
const PORTALS = {
  student: {
    who: ["sneha", "student"],
    pages: [
      "/app", "/app/skill-gap", "/app/roadmap", "/app/dsa", "/app/interview", "/app/learn", [firstLesson], "/app/mentoring", "/app/progress", "/app/settings",
      "/app/jobs", ["/app/jobs", "My applications"],
      "/app/resume", ["/app/resume", "ATS Insights"], ["/app/resume", "AI Rewriter"], ["/app/resume", "Company Readiness"],
      "/app/practice", ["/app/practice?tab=quiz"], ["/app/practice?tab=mcq"], ["/app/practice?tab=coding"],
      "/app/projects", ["/app/projects", "Catalog"], ["/app/projects", "GitHub"], ["/app/projects", "Vault"],
      "/app/communication", ["/app/communication?tab=gd"], ["/app/communication?tab=vocab"], ["/app/communication?tab=languages"], ["/app/communication?tab=progress"],
    ],
  },
  recruiter: { who: ["recruiter", "recruiter"], pages: ["/app", "/app/pipeline", "/app/analytics", [async (r) => `/app/candidates/${await id("/api/recruiter/candidates")(r)}`], "/app/settings"] },
  college: { who: ["college", "college"], pages: ["/app", "/app/students", "/app/settings", [async (r) => `/app/students/${(await (await r.get("/api/college/students")).json()).students[0].id}`]] },
  mentor: { who: ["mentor", "mentor"], pages: ["/app", [async (r) => `/app/mentees/${(await (await r.get("/api/mentor/mentees")).json()).mentees[0].id}`], "/app/settings"] },
  admin: { who: ["admin", "admin"], pages: ["/app/admin", "/app/admin/usage", "/app/admin/sources"] },
  visitor: { pages: ["/live-jobs"] },
};
// Loaded by the frame around every page, which has its own way of coping
const FRAME = /\/api\/(auth\/|account\/notifications|usage|socket)/;
// Two pages ask for what they show with a POST
const isData = (request) => (request.method() === "GET" ? /\/api\//.test(request.url()) && !FRAME.test(request.url()) : /\/api\/(communication\/topic|resume\/readiness)$/.test(request.url()));
// Small additions to a page that is complete without them
const isExtra = (url) => /\/api\/market\/demand/.test(url);

const RULES = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
/** Contrast, labels and keyboard access of what's on screen now, in light and then in dark mode. */
async function readable(page, where) {
  for (const theme of page.url().includes("/app") ? ["light", "dark"] : ["light"]) {
    await page.evaluate((dark) => document.documentElement.classList.toggle("dark", dark), theme === "dark");
    // preload: false, or axe downloads the web fonts' style sheet, which the page's security policy refuses
    const axe = new AxeBuilder({ page }).include("main").options({ preload: false }).withTags(RULES);
    const { violations } = await axe.analyze();
    const bad = violations.filter((v) => ["serious", "critical"].includes(v.impact)).map((v) => `${v.id}: ${v.nodes[0].target} ${v.nodes[0].failureSummary}`);
    expect.soft(bad, `${where}, ${theme}: accessibility`).toEqual([]);
  }
  await page.evaluate(() => document.documentElement.classList.remove("dark"));
}
async function open(page, path, tab) {
  await page.goto(path);
  const main = page.locator("main");
  if (!tab) return;
  // A page that is still loading, or couldn't load, may not have its tabs yet
  const button = main.getByRole("button", { name: tab }).or(main.getByRole("tab", { name: tab })).first();
  await button.or(main.getByRole("status")).or(main.getByRole("alert")).first().waitFor();
  if (await button.isVisible()) await button.click();
}
/** Collects crashes and console errors; the failures this file causes itself are expected. */
function listen(page) {
  const crashes = [];
  page.on("pageerror", (e) => crashes.push(e.message));
  page.on("console", (m) => m.type() === "error" && !/Failed to load resource/.test(m.text()) && crashes.push(m.text().slice(0, 300)));
  return crashes;
}
const label = (entry) => (typeof entry === "string" ? entry : typeof entry[0] === "string" ? entry.join(" · ") : "one person's page");

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => localStorage.setItem("pf_theme", "light")); // readable() switches it
});

for (const [portal, { who, pages }] of Object.entries(PORTALS))
  for (const entry of pages)
    test(`${portal}, slow and failing: ${label(entry)}`, async ({ page }) => {
      if (who) await signInWithToken(page, demo(who[0]), who[1]);
      const main = page.locator("main");
      const crashes = listen(page);
      const [address, tab] = [entry].flat();
      const path = typeof address === "function" ? await address(page.request) : address;

      const asked = [];
      page.on("request", (r) => isData(r) && asked.push(r.url()));
      await open(page, path, tab);
      await page.waitForLoadState("networkidle");
      if (tab) await main.getByRole("button", { name: tab }).or(main.getByRole("tab", { name: tab })).first().click();
      await page.waitForLoadState("networkidle");
      await expect(main).not.toBeEmpty();
      await expect(main.getByRole("alert"), "loads without an error").toHaveCount(0);
      await readable(page, "loaded");

      if (!asked.every(isExtra)) {
        // Slow: it says that it's loading
        let release;
        const held = new Promise((r) => (release = r));
        const hold = async (route) => (isData(route.request()) ? (await held, route.continue().catch(() => {})) : route.fallback());
        await page.route("**/api/**", hold);
        await open(page, path, tab);
        await expect(main.getByRole("status").first(), "says that it's loading").toBeAttached();
        await readable(page, "loading");
        release();
        await page.waitForLoadState("networkidle");
        await page.unroute("**/api/**", hold);

        // Failing: it says so and offers another try, which works
        const fail = (route) => (isData(route.request()) ? route.fulfill({ status: 500, json: { error: "Something went wrong on the server" } }) : route.fallback());
        await page.route("**/api/**", fail);
        await open(page, path, tab);
        const retry = main.getByRole("alert").getByRole("button", { name: "Try again" });
        await expect(retry.first(), "a way out of the error").toBeVisible();
        await readable(page, "failed");
        await page.unroute("**/api/**", fail);
        for (let i = 0; i < 6 && (await retry.count()); i++) {
          await retry.first().click();
          await page.waitForTimeout(300);
        }
        await expect(main.getByRole("alert"), "recovers").toHaveCount(0);
      }
      expect(crashes).toEqual([]);
    });

// People who have only just signed up. Every page has to say what to do first.
const NEW = {
  student: { pages: PORTALS.student.pages.filter((p) => typeof [p].flat()[0] === "string") },
  recruiter: { extra: { signupCode: "PATHFINDER-DEMO" }, pages: PORTALS.recruiter.pages.filter((p) => typeof p === "string") },
  college: { pages: PORTALS.college.pages.filter((p) => typeof p === "string") },
  mentor: { pages: ["/app", "/app/settings"] },
};
for (const [role, { extra, pages }] of Object.entries(NEW))
  test(`a new ${role} has nothing there yet`, async ({ page }) => {
    test.setTimeout(150_000);
    const res = await page.request.post("/api/auth/register", { data: { name: "New Person", email: `new-${role}-${Date.now()}@states.test`, password: "Passw0rd!", role, ...extra } });
    expect(res.status()).toBe(201);
    if (role === "student") {
      const csrf = (await page.context().cookies()).find((c) => c.name === "pf_csrf").value;
      const saved = await page.request.put("/api/auth/profile", { data: { onboarded: true, targetRole: "Data Analyst" }, headers: { "X-CSRF-Token": csrf } });
      expect(saved.ok()).toBe(true);
    }
    const crashes = listen(page);
    const main = page.locator("main");
    for (const entry of pages) {
      const [path, tab] = [entry].flat();
      await open(page, path);
      await page.waitForLoadState("networkidle");
      if (tab) await main.getByRole("button", { name: tab }).or(main.getByRole("tab", { name: tab })).first().click();
      await page.waitForLoadState("networkidle");
      const text = await main.innerText();
      await expect.soft(main.getByRole("alert"), `${label(entry)}: no error`).toHaveCount(0);
      expect.soft(text.trim().length, `${label(entry)}: says something`).toBeGreaterThan(80);
      expect.soft(text, `${label(entry)}: no broken values`).not.toMatch(/undefined|NaN|\[object|null%/);
      await readable(page, label(entry));
    }
    expect(crashes).toEqual([]);
  });

test("a full server: the page says it's retrying, then carries on", async ({ page }) => {
  await signInWithToken(page, demo("sneha"));
  let turnedAway = 0;
  await page.route("**/api/jobs?**", (route) => (turnedAway++ < 2 ? route.fulfill({ status: 503, headers: { "Retry-After": "1" }, json: { busy: true, error: "The server is busy right now. Please try again in a moment." } }) : route.continue()));
  await page.goto("/app/jobs");
  await expect(page.getByText("The server is busy. Retrying…")).toBeVisible();
  await expect(page.locator("main li h3").first()).toBeVisible();
  await expect(page.getByText("The server is busy. Retrying…")).toHaveCount(0);
  await expect(page.getByRole("alert")).toHaveCount(0);
});
