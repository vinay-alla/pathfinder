// The whole path between two brand-new people: a student signs up, learns what's missing, solves a
// problem, does a mock interview and applies; a recruiter moves them on; the student sees it live.
// On a desktop and on a phone, with no console errors, failed requests or sideways scrolling.
import { test, expect } from "@playwright/test";
import { setCode } from "./helpers.js";

/** Collects everything that went wrong on a page. */
function watch(page, problems, who) {
  page.on("console", (m) => m.type() === "error" && problems.push(`${who} console: ${m.text()}`));
  page.on("pageerror", (e) => problems.push(`${who} page: ${e.message}`));
  page.on("response", (r) => r.status() >= 400 && problems.push(`${who} ${r.status()}: ${r.request().method()} ${r.url()}`));
}

for (const [size, viewport] of [["a desktop", { width: 1280, height: 800 }], ["a phone", { width: 375, height: 812 }]]) {
  test(`from sign-up to a live answer from the recruiter, on ${size}`, async ({ browser }, info) => {
    test.setTimeout(90_000);
    const problems = [];
    const stamp = `${Date.now()}-${viewport.width}`;
    const title = `Junior Web Developer ${viewport.width}`;
    const open = async (who) => {
      const page = await (await browser.newContext({ viewport, hasTouch: viewport.width < 500 })).newPage();
      watch(page, problems, who);
      return page;
    };
    const look = async (page, name) => {
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect.soft(wide, `${name}: nothing sticks out sideways`).toBeLessThanOrEqual(0);
      await info.attach(name, { body: await page.screenshot(), contentType: "image/png" });
      if (process.env.JOURNEY_SHOTS) await page.screenshot({ path: `${process.env.JOURNEY_SHOTS}/${viewport.width}-${name}.png` });
    };
    const go = async (page, name) => {
      const link = page.getByRole("link", { name, exact: true }).first();
      const menu = page.getByRole("button", { name: "Open menu" });
      await link.or(menu).first().waitFor();
      if (await menu.isVisible()) await menu.click();
      await link.click();
    };

    // A recruiter signs up and posts a job
    const recruiter = await open("recruiter");
    await recruiter.goto("/login?mode=signup");
    if (!(await recruiter.getByPlaceholder("Your name").isVisible())) await recruiter.goto("/start");
    await expect(recruiter.getByRole("button", { name: "recruiter", exact: true })).toBeVisible();
    await recruiter.getByRole("button", { name: "recruiter", exact: true }).click();
    await recruiter.getByPlaceholder("Your name").fill("Test Recruiter");
    await recruiter.getByPlaceholder("student@university.edu").fill(`recruiter-${stamp}@example.com`);
    await recruiter.getByPlaceholder("••••••••").fill("e2e-password-123");
    await recruiter.getByPlaceholder("Provided by the Pathfinder admin").fill("PATHFINDER-DEMO");
    await recruiter.getByRole("button", { name: "Create my account" }).click();
    await expect(recruiter).toHaveURL(/\/app$/);
    await recruiter.getByRole("button", { name: /Post a job/i }).first().click();
    await recruiter.getByPlaceholder("SDE-1, Full Stack").fill(title);
    await recruiter.getByPlaceholder("React, Node.js, MongoDB, AWS").fill("HTML, CSS, JavaScript");
    await recruiter.getByPlaceholder("A few lines students will read before applying").fill("Build web pages with a small team.");
    await recruiter.getByRole("button", { name: /^(Post|Publish)/ }).last().click();
    await expect(recruiter.getByText(title).first()).toBeVisible();
    await look(recruiter, "1-recruiter-job");

    // A student is onboarded, then signs up
    const student = await open("student");
    await student.goto("/start");
    const next = () => student.getByRole("button", { name: "Continue" }).click();
    await next();
    await student.getByRole("button", { name: /^Web Development/ }).click();
    await next();
    await student.getByRole("button", { name: /^Beginner/ }).click();
    await next();
    await student.getByRole("button", { name: "Frontend Developer", exact: true }).click();
    await look(student, "2-goal");
    await next();
    await student.getByRole("button", { name: "Create account" }).click();
    await student.getByPlaceholder("Your name").fill("Test Student");
    await student.getByPlaceholder("student@university.edu").fill(`student-${stamp}@example.com`);
    await student.getByPlaceholder("••••••••").fill("e2e-password-123");
    await look(student, "3-sign-up");
    await student.getByRole("button", { name: "Create my account" }).click();
    await student.getByRole("button", { name: "Show me today's plan" }).click();
    await expect(student.getByRole("heading", { name: "Today's plan" })).toBeVisible();
    await look(student, "4-home");

    await go(student, "Skill Gap");
    await student.getByRole("button", { name: /Analyze skill gap/ }).click();
    await expect(student.getByRole("heading", { name: "MISSING PRIORITY SKILLS" })).toBeVisible();
    await expect(student.getByText("Placement readiness")).toBeInViewport();
    await look(student, "5-skill-gap");

    await go(student, "Practice Lab");
    await student.getByRole("button", { name: /^Two Sum/ }).click();
    await setCode(student, "function twoSum(nums, target) {\n  const seen = new Map();\n  for (let i = 0; i < nums.length; i++) {\n    if (seen.has(target - nums[i])) return [seen.get(target - nums[i]), i];\n    seen.set(nums[i], i);\n  }\n}");
    await student.getByRole("button", { name: /^Submit/ }).click();
    await expect(student.getByText("Accepted. All tests passed!")).toBeInViewport();
    await look(student, "6-solved");

    await go(student, "AI Mock Interview");
    await student.getByRole("button", { name: /^Behavioral/ }).click();
    await student.getByRole("button", { name: "Start interview" }).click();
    for (let i = 0; i < 3; i++) {
      const answer = student.getByPlaceholder(/Type your response/);
      await expect(answer).toHaveValue("");
      await answer.fill("When our club lost its sponsor I called three local companies, agreed terms with one, and we competed again within a month.");
      await student.getByRole("button", { name: /Submit answer/ }).click();
      if (i < 2) await expect(student.getByText(new RegExp(`Question ${i + 2}`)).first()).toBeVisible();
    }
    await expect(student.getByRole("button", { name: /Submit answer/ })).toHaveCount(0);
    await look(student, "7-interview-result");

    // Applying needs a resume, and says so before a note is written
    await go(student, "Jobs");
    const job = student.getByRole("listitem").filter({ hasText: title });
    await job.getByRole("button", { name: "Apply" }).click();
    await expect(job.getByPlaceholder(/Why this role/)).toHaveCount(0);
    const saved = student.waitForResponse((r) => r.request().method() !== "GET" && r.url().endsWith("/api/resume") && /HTML/.test(r.request().postData()));
    await job.getByRole("link", { name: "Open ATS Resume" }).click();
    await student.getByLabel("Full name").fill("Test Student");
    await student.getByRole("button", { name: /^Skills/ }).click();
    await student.getByPlaceholder("Type a skill and press Enter").fill("HTML");
    await student.getByPlaceholder("Type a skill and press Enter").press("Enter");
    await saved;
    await look(student, "8-resume");
    await go(student, "Jobs");
    await job.getByRole("button", { name: "Apply" }).click();
    await job.getByPlaceholder(/Why this role/).fill("I like building web pages.");
    await job.getByRole("button", { name: "Send application" }).click();
    await expect(job.getByText("Applied")).toBeVisible();
    await student.getByRole("tab", { name: /My applications/ }).click();
    const mine = student.getByRole("listitem").filter({ hasText: title });
    await expect(mine.locator('[aria-current="step"]')).toHaveText("Applied");
    await student.evaluate(() => (window.__sameLoad = true)); // a reload would wipe this

    // The recruiter moves them on, and the student's open page changes by itself
    await go(recruiter, "Interview Pipeline");
    await recruiter.getByLabel("Move Test Student").selectOption("shortlisted");
    await expect(mine.locator('[aria-current="step"]')).toHaveText("Shortlisted");
    expect(await student.evaluate(() => window.__sameLoad)).toBe(true);
    await look(student, "9-live-update");
    await look(recruiter, "10-pipeline");

    expect(problems).toEqual([]);
    await student.context().close();
    await recruiter.context().close();
  });
}
