// The admin's operations pages: usage counts and data sources.
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { demo, signInWithToken } from "./helpers.js";

const shot = (page, name) => process.env.SHOT && page.screenshot({ path: `${process.env.SHOT}/${name}.png`, fullPage: true });
async function accessible(page) {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(violations.filter((v) => ["serious", "critical"].includes(v.impact)).map((v) => `${v.id}: ${v.nodes[0].target} ${v.nodes[0].failureSummary}`)).toEqual([]);
}

test("usage: opening pages is counted and shown to the admin", async ({ page }) => {
  await signInWithToken(page, demo("sneha"));
  for (const path of ["/app/jobs", "/app/jobs", "/app/resume"]) {
    const counted = page.waitForResponse((r) => r.url().endsWith("/api/usage/view"));
    await page.goto(path);
    expect((await counted).status()).toBe(204);
  }
  await signInWithToken(page, demo("admin"), "admin");
  await page.goto("/app/admin/usage");
  await expect(page.getByRole("heading", { name: "Page views" })).toBeVisible();
  await page.getByLabel("Include demo accounts").check();
  const pages = page.locator("section", { has: page.getByRole("heading", { name: "Most opened pages" }) });
  await expect(pages.getByRole("listitem").filter({ has: page.getByText("Jobs", { exact: true }) })).toContainText(/[2-9]/);
  await shot(page, "usage");
  await accessible(page);
});

test("data sources: status, limits and refresh now", async ({ page }) => {
  await signInWithToken(page, demo("admin"), "admin");
  await page.goto("/app/admin");
  await page.getByRole("link", { name: "Data sources" }).click();
  await expect(page.getByRole("region", { name: "Remotive" })).toContainText(/\d+ listings? now/);
  await page.getByRole("button", { name: "Refresh now: Live job listings" }).click();
  await expect(page.getByRole("status").filter({ hasText: /^Done\./ })).toBeVisible();
  await expect(page.getByText(/^Finished .*(now|ago)/i).first()).toBeVisible();
  await shot(page, "sources");
  await accessible(page);
  await page.evaluate(() => localStorage.setItem("pf_theme", "dark"));
  await page.reload();
  await expect(page.getByRole("region", { name: "Remotive" })).toBeVisible();
  await shot(page, "sources-dark");
  await accessible(page);
});
