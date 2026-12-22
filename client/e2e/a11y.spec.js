// Automated accessibility checks (axe-core, WCAG 2.1 A and AA rules) on the main screens,
// in light and dark mode. Fails on serious or critical problems.
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { demo, signInWithToken } from "./helpers.js";

async function check(page, name) {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  const bad = violations.filter((v) => ["serious", "critical"].includes(v.impact));
  const report = bad.map((v) => `${name}: ${v.id} (${v.impact}) ${v.help}\n  ${v.nodes.slice(0, 3).map((n) => `${n.target.join(" ")} ${(n.failureSummary || "").split("\n").slice(1, 2).join("")}`).join("\n  ")}`).join("\n");
  expect(bad, report).toEqual([]);
}

test("public pages", async ({ page }) => {
  for (const path of ["/", "/login", "/privacy", "/live-jobs"]) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    await check(page, path);
  }
});

for (const theme of ["light", "dark"]) {
  test(`student pages in ${theme} mode`, async ({ page }) => {
    await signInWithToken(page, demo("sneha"));
    await page.goto("/privacy");
    await page.evaluate((t) => localStorage.setItem("pf_theme", t), theme);
    for (const path of ["/app", "/app/jobs", "/app/progress", "/app/resume", "/app/practice"]) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      await page.locator("main").waitFor();
      await check(page, `${path} (${theme})`);
    }
  });
}

test("recruiter dashboard", async ({ page }) => {
  await signInWithToken(page, demo("recruiter"), "recruiter");
  await page.goto("/app");
  await page.waitForLoadState("networkidle");
  await check(page, "/app (recruiter)");
});
