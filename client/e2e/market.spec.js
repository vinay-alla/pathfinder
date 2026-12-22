// Live listings from other job sites (faked by the e2e server), and what happens without them.
import { test, expect } from "@playwright/test";
import { demo, signInWithToken } from "./helpers.js";

const feeds = (page, on) => page.request.post("/__e2e/feeds", { data: { on } });
test.afterEach(({ page }) => feeds(page, true));

test("market jobs: listed with their source next to Pathfinder jobs, and applying leaves for that site", async ({ page }) => {
  await signInWithToken(page, demo("sneha"));
  await page.goto("/app/jobs");
  await expect(page.getByText(/Live listings updated (just now|\d+ min ago)/)).toBeVisible();
  const card = page.getByRole("listitem").filter({ hasText: "Junior React Developer" });
  await expect(card.getByText("Remotive", { exact: true })).toBeVisible();
  await expect(card.getByText(/% match/)).toBeVisible();
  const apply = card.getByRole("link", { name: /Apply on Remotive/ });
  await expect(apply).toHaveAttribute("href", /^https:\/\/remotive\.com\//);
  await expect(card.getByRole("button", { name: "Apply", exact: true })).toHaveCount(0);

  await page.getByLabel("Source").selectOption("platform");
  await expect(card).toHaveCount(0);
  await expect(page.getByText("Pathfinder", { exact: true }).nth(1)).toBeVisible();
  await page.getByLabel("Source").selectOption("arbeitnow");
  await expect(page.getByRole("heading", { name: /Data Engineer/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Softwareentwickler/ })).toHaveCount(0);
  await page.getByLabel("Written in English").uncheck();
  await expect(page.getByRole("heading", { name: /Softwareentwickler/ })).toBeVisible();
});

test("market jobs: the public page works without an account", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Live jobs" }).click();
  await expect(page.getByRole("heading", { name: "Junior React Developer" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Apply on Arbeitnow/ }).first()).toBeVisible();
});

test("market jobs: with the feeds off, Pathfinder jobs still work and the page says what's missing", async ({ page }) => {
  await feeds(page, false);
  await signInWithToken(page, demo("sneha"));
  await page.goto("/app/jobs");
  await expect(page.getByText("Live listings from other job sites aren't available right now.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Graduate Full Stack Engineer" })).toBeVisible();
});

test("market pulse: Home charts live demand for the student's role, with its source and trend", async ({ page }) => {
  await signInWithToken(page, demo("sneha"));
  await page.goto("/app");
  const pulse = page.getByRole("region", { name: "Market pulse" });
  await expect(pulse.getByRole("listitem").first()).toHaveText(/SQL.*up 20% this week.*60%/);
  await expect(pulse.getByText(/Based on 40 Data Analyst adverts/)).toBeVisible();
  // Every row shares one scale, so a bigger share is always a longer bar
  const widths = await pulse.getByRole("listitem").evaluateAll((rows) => rows.map((r) => r.querySelector("[aria-hidden] > .block").getBoundingClientRect().width));
  expect(widths).toEqual([...widths].sort((a, b) => b - a));
  expect(widths[1] / widths[0]).toBeCloseTo(50 / 60, 1);
  await feeds(page, false);
  await page.reload();
  await expect(pulse.getByText(/isn't enough live job data/)).toBeVisible();
});
