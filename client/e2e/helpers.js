// Shared helpers for the end-to-end flows. Demo accounts come from server/src/seed.js.
import { expect } from "@playwright/test";

export const DEMO_PASSWORD = "demo1234";
export const demo = (first) => `${first}@demo.pathfinder.local`;

/** Signs in through the real login form. */
export async function signIn(page, email, role = "student") {
  await page.goto("/login");
  if (role !== "student") await page.getByRole("button", { name: role, exact: true }).click();
  await page.getByPlaceholder("student@university.edu").fill(email);
  await page.getByPlaceholder("••••••••").fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: "Sign In to Pathfinder" }).click();
  await expect(page).toHaveURL(/\/app/);
}

/** Faster sign-in for flows that aren't about signing in: get a token from the API. */
export async function signInWithToken(page, email, role = "student") {
  const res = await page.request.post("/api/auth/login", { data: { email, password: DEMO_PASSWORD, role } });
  expect(res.ok()).toBeTruthy();
  const { token } = await res.json();
  await page.goto("/login");
  await page.evaluate((t) => localStorage.setItem("pf_token", t), token);
}

/** Replaces the code editor's contents (a plain textarea). */
export async function setCode(page, code) {
  await page.getByLabel("Your solution").fill(code);
}
