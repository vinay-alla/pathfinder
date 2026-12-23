// Live updates between two signed-in people, with no reloads.
import { test, expect } from "@playwright/test";
import { demo, signInWithToken } from "./helpers.js";

test("live: the student's application and bell update when the recruiter moves them", async ({ page, browser }) => {
  await signInWithToken(page, demo("arjun"));
  await page.goto("/app/jobs");
  await expect(page.getByText("Live", { exact: true })).toBeVisible();
  await page.getByRole("tab", { name: /My applications/ }).click();
  const card = page.getByRole("listitem").filter({ hasText: "Graduate Full Stack Engineer" }).first();
  await expect(card).toBeVisible();
  // A marker that a reload would wipe
  await page.evaluate(() => (window.__sameLoad = true));

  const context = await browser.newContext();
  const recruiter = await context.newPage();
  await signInWithToken(recruiter, demo("recruiter"), "recruiter");
  await recruiter.goto("/app/pipeline");
  const second = await context.newPage();
  await second.goto("/app/pipeline");
  await expect(second.getByLabel("Move Arjun Mehta")).toBeVisible();

  const target = (await recruiter.getByLabel("Move Arjun Mehta").inputValue()) === "shortlisted" ? "hired" : "shortlisted";
  await recruiter.getByLabel("Move Arjun Mehta").selectOption(target);
  await expect(card.locator('[aria-current="step"]')).toHaveText(target === "hired" ? "Offer" : "Shortlisted");
  await expect(page.getByRole("button", { name: /Notifications, \d+ unread/ })).toBeVisible();
  expect(await page.evaluate(() => window.__sameLoad)).toBe(true);
  // The recruiter's other tab moved too
  await expect(second.getByLabel("Move Arjun Mehta")).toHaveValue(target);
  await context.close();
});

test("signing out in one tab signs out the other tabs too", async ({ context }) => {
  const [first, second] = [await context.newPage(), await context.newPage()];
  await signInWithToken(first, demo("rohan"));
  await first.goto("/app/settings");
  await second.goto("/app/jobs");
  await expect(second.getByText("Live", { exact: true })).toBeVisible();
  await first.getByRole("button", { name: /account menu|Rohan/i }).first().click();
  await first.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(second).toHaveURL(/\/login/);
});
