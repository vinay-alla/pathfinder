// Linking a GitHub profile, proving it, and what a recruiter then sees. GitHub is faked by the e2e server.
import { test, expect } from "@playwright/test";

test("coding profiles: link GitHub, prove it, and a recruiter sees it as verified", async ({ page }) => {
  // Registering also signs this browser in
  const register = async (name, extra) => {
    const r = await page.request.post("/api/auth/register", { data: { name, email: `${name.toLowerCase()}.${Date.now()}@test.dev`, password: "Passw0rd!", ...extra } });
    expect(r.ok(), await r.text()).toBeTruthy();
    return r.json();
  };
  const student = await register("Linker");

  await page.goto("/app/settings");
  await page.getByLabel("GitHub username").fill("e2e-student");
  await page.getByRole("button", { name: "Link GitHub" }).click();
  await expect(page.getByText(/2 own repositories; Python, TypeScript/)).toBeVisible();
  await expect(page.getByText("Not proven yet")).toBeVisible();

  const code = await page.locator("code").textContent();
  await page.getByRole("button", { name: "Check for the code" }).click();
  await expect(page.getByText(/isn't in your GitHub bio yet/)).toBeVisible();
  await page.request.post("/__e2e/github", { data: { bio: `Student. ${code}` } });
  await page.getByRole("button", { name: "Check for the code" }).click();
  await expect(page.getByText("Self-linked, publicly verified")).toBeVisible();
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/settings.png`, fullPage: true });
  await page.getByLabel(/Let recruiters find me/).click();
  await expect(page.getByText("Your profile is visible to recruiters.")).toBeVisible();

  await register("Hirer", { role: "recruiter", signupCode: "PATHFINDER-DEMO" });
  await page.goto(`/app/candidates/${student.user._id}`);
  const card = page.getByRole("region", { name: "Coding profiles" });
  await expect(card.getByRole("link", { name: /GitHub: e2e-student/ })).toHaveAttribute("href", "https://github.com/e2e-student");
  await expect(card.getByText(/Self-linked, publicly verified/)).toBeVisible();
});
