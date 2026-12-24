// End-to-end flows through the real app (server + database + built client).
import { expect, test } from "@playwright/test";
import { demo, setCode, signIn, signInWithToken } from "./helpers.js";

test("onboarding → sign up → skill gap → roadmap", async ({ page }) => {
  const email = `e2e-${Date.now()}@example.com`;
  await page.goto("/start");
  await expect(page.getByRole("heading", { name: /Welcome to Pathfinder/ })).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(page.getByRole("heading", { name: "What are you interested in?" })).toBeVisible();
  await page.getByRole("button", { name: /^Web Development/ }).click();
  await page.getByRole("button", { name: "Continue" }).click();

  await page.getByRole("button", { name: /^Beginner/ }).click();
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(page.getByRole("heading", { name: "What's your career goal?" })).toBeVisible();
  await page.getByRole("button", { name: "Frontend Developer", exact: true }).click();
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(page.getByRole("heading", { name: "When will you study?" })).toBeVisible();
  await page.getByRole("button", { name: "Create account" }).click();

  // Account form, prefilled with the onboarding answers
  await page.getByPlaceholder("Your name").fill("E2E Student");
  await page.getByPlaceholder("student@university.edu").fill(email);
  await page.getByPlaceholder("••••••••").fill("e2e-password-123");
  await page.getByRole("button", { name: "Create my account" }).click();
  await expect(page).toHaveURL(/\/app$/);
  // First visit: a short welcome
  await expect(page.getByRole("dialog", { name: "Welcome to Pathfinder" })).toBeVisible();
  await page.getByRole("button", { name: "Show me today's plan" }).click();
  await expect(page.getByRole("heading", { name: "Today's plan" })).toBeVisible();
  await expect(page.getByText("Frontend Developer").first()).toBeVisible();

  // Skill gap for the chosen role
  await page.getByRole("link", { name: "Skill Gap", exact: true }).click();
  await page.getByRole("button", { name: /Analyze skill gap/ }).click();
  await expect(page.getByRole("heading", { name: "MISSING PRIORITY SKILLS" })).toBeVisible();
  await expect(page.getByText("These are sample results").first()).toBeVisible();

  // Roadmap built from it
  await page.getByRole("link", { name: "Build my roadmap" }).click();
  await page.getByRole("button", { name: "Generate my roadmap" }).click();
  await expect(page.getByRole("button", { name: /^Stage 1/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Stage 5/ })).toBeVisible();

  // Both milestones now count on the home journey
  await page.getByRole("link", { name: "Home Hub" }).click();
  await expect(page.getByRole("heading", { name: /2 of 8 milestones/ })).toBeVisible();
});

test("practice: examples, accepted submission with hidden + stress tests, time limit", async ({ page }) => {
  await signIn(page, demo("priya"));
  await page.getByRole("link", { name: "Practice Lab" }).click();
  await page.getByRole("button", { name: /^Two Sum/ }).click();

  // A brute-force solution passes the examples but times out on the 300,000-number stress test
  await setCode(page, "function twoSum(nums, target) {\n  for (let i = 0; i < nums.length; i++)\n    for (let j = i + 1; j < nums.length; j++)\n      if (nums[i] + nums[j] === target) return [i, j];\n}");
  await page.getByRole("button", { name: /Run examples/ }).click();
  await expect(page.getByRole("status")).toContainText("2 / 2 tests passed");
  await page.getByRole("button", { name: /^Submit/ }).click();
  await expect(page.getByRole("alert")).toContainText("Time limit exceeded", { timeout: 15_000 });

  // The hash-map solution is accepted; hidden inputs stay hidden
  await setCode(page, "function twoSum(nums, target) {\n  const seen = new Map();\n  for (let i = 0; i < nums.length; i++) {\n    if (seen.has(target - nums[i])) return [seen.get(target - nums[i]), i];\n    seen.set(nums[i], i);\n  }\n}");
  await page.getByRole("button", { name: /^Submit/ }).click();
  const result = page.getByRole("status");
  await expect(result).toContainText("Accepted. All tests passed!");
  await expect(result).toContainText("Stress test: 300,000 numbers");
  await expect(result.getByText("Hidden test").first()).toBeVisible();
  await expect(result).not.toContainText("-3,4,3,90");

  await page.getByRole("button", { name: /All problems/ }).click();
  await expect(page.getByText("1 / 41")).toBeVisible();
});

test("practice: Python solution runs in Pyodide", async ({ page }) => {
  test.slow(); // first Pyodide load downloads ~10 MB
  await signInWithToken(page, demo("priya"));
  await page.goto("/app/practice");
  await page.getByRole("button", { name: /^Valid Parentheses/ }).click();
  await page.getByRole("radio", { name: "Python" }).click();
  await expect(page.getByLabel("Your solution")).toHaveValue(/^def is_valid\(s\):/);
  await setCode(page, "def is_valid(s):\n    pairs = {')': '(', ']': '[', '}': '{'}\n    stack = []\n    for ch in s:\n        if ch in pairs:\n            if not stack or stack.pop() != pairs[ch]:\n                return False\n        else:\n            stack.append(ch)\n    return not stack\n");
  await page.getByRole("button", { name: /^Submit/ }).click();
  await expect(page.getByRole("status")).toContainText("Accepted. All tests passed!", { timeout: 45_000 });
});

test("mock interview: answer every question and get graded", async ({ page }) => {
  await signInWithToken(page, demo("arjun"));
  await page.goto("/app/interview");
  await page.getByRole("button", { name: /^HR Round/ }).click();
  await page.getByRole("button", { name: "Start interview" }).click();

  const answer = page.getByPlaceholder(/Type your response/);
  for (let i = 0; i < 3; i++) {
    await answer.fill(
      "In my final-year project our team fell two weeks behind. I split the remaining work into small tasks, cut two optional features with our guide's approval and paired with a teammate in the evenings. We shipped four days early and passed all 32 test cases."
    );
    await page.getByRole("button", { name: /Submit answer/ }).click();
  }
  await expect(page.getByText(/Interview complete · HR round/)).toBeVisible();
  await expect(page.getByText(/^\d+(\.\d)?\/10$/).first()).toBeVisible();
  await expect(page.getByText("Model answer:").first()).toBeVisible();
});

test("resume: ATS scan scores the resume out of 100 with a breakdown", async ({ page }) => {
  await signInWithToken(page, demo("arjun"));
  await page.goto("/app/resume");
  await page.getByRole("button", { name: /^ATS Insights/ }).click();
  await page.getByRole("button", { name: /Run ATS scan/ }).click();
  await expect(page.getByRole("heading", { name: "Marks breakdown" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Keyword match" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Top fixes" })).toBeVisible();
  const score = Number((await page.getByRole("button", { name: /^ATS Insights/ }).innerText()).match(/\d+/)[0]);
  expect(score).toBeGreaterThan(0);
  expect(score).toBeLessThanOrEqual(100);
});

test("recruiter: shortlist a candidate and see them in the pipeline", async ({ page }) => {
  await signIn(page, demo("recruiter"), "recruiter");
  // The innermost element holding both the name and the actions is that candidate's card
  const card = page
    .locator("div")
    .filter({ has: page.getByText("Vikram Singh", { exact: true }) })
    .filter({ has: page.getByRole("button", { name: /Shortlist/ }) })
    .last();
  await expect(card).toBeVisible();
  await card.getByRole("button", { name: "Shortlist" }).click();
  await expect(card.getByRole("button", { name: "Shortlisted" })).toBeDisabled();

  await page.getByRole("link", { name: /Pipeline/ }).first().click();
  await expect(page.getByRole("heading", { name: "Interview Pipeline" })).toBeVisible();
  // Each card's "Move" select shows its current stage
  await expect(page.getByLabel("Move Vikram Singh")).toHaveValue("shortlisted");
  await expect(page.getByLabel("Move Karthik Reddy")).toHaveValue("shortlisted"); // seeded
  await expect(page.getByLabel("Move Aarav Sharma")).toHaveValue("interview"); // seeded

  // Move him on from the board; it's saved, so it survives a reload
  await page.getByLabel("Move Vikram Singh").selectOption("rejected");
  await page.reload();
  await expect(page.getByLabel("Move Vikram Singh")).toHaveValue("rejected");
});

test("college: cohort dashboard, at-risk filter and one student's progress", async ({ page }) => {
  await signIn(page, demo("college"), "college");
  await expect(page.getByRole("heading", { name: "IIT Hyderabad", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Placement outcomes" })).toBeVisible();

  await page.getByRole("link", { name: "All students" }).click();
  await expect(page.getByText("Priya Patel").first()).toBeVisible();
  await expect(page.getByText("Vikram Singh")).toHaveCount(0); // never linked to this college

  await page.goto("/app/students?filter=at-risk");
  await page.getByText("Arjun Mehta").first().click();
  await expect(page.getByRole("heading", { name: "Arjun Mehta" })).toBeVisible();
});

test("mentor: accept a request, set a goal, and the student ticks it off", async ({ page }) => {
  await signIn(page, demo("mentor"), "mentor");
  await page.getByRole("button", { name: "Accept" }).click();
  await page.getByRole("link", { name: /Ananya Iyer/ }).click();
  await page.getByRole("button", { name: "Set a goal" }).click();
  await page.getByLabel("Goal", { exact: true }).fill("Finish two mock interviews");
  await page.getByRole("button", { name: "Save goal" }).click();
  await expect(page.getByLabel('Mark "Finish two mock interviews" done')).toBeVisible();

  await page.getByRole("button", { name: "Write feedback" }).click();
  await page.getByLabel("Feedback (the student sees this)").fill("Lead with the component library.");
  await page.getByRole("button", { name: "Send feedback" }).click();
  await expect(page.getByText("Lead with the component library.")).toBeVisible();

  // The student sees both
  await signInWithToken(page, demo("ananya"));
  await page.goto("/app/mentoring");
  await expect(page.getByText("Lead with the component library.")).toBeVisible();
  await page.getByLabel('Mark "Finish two mock interviews" done').click();
  await expect(page.getByLabel('Mark "Finish two mock interviews" not done')).toBeChecked();
});

test("student links to a college, and an admin assigns them a mentor", async ({ page }) => {
  await signInWithToken(page, demo("rohan"));
  await page.goto("/app/mentoring");
  await page.getByLabel("Your college").selectOption({ label: "IIT Hyderabad" });
  const link = page.getByRole("button", { name: "Link my profile" });
  await expect(link).toBeDisabled(); // needs the consent tick
  await page.getByLabel(/I study at this college/).check();
  await link.click();
  await expect(page.getByRole("button", { name: "Stop sharing with IIT Hyderabad" })).toBeVisible();

  await signInWithToken(page, demo("admin"), "admin");
  await page.goto("/app/admin");
  await page.getByLabel("Search users").fill("rohan");
  await page.getByRole("button", { name: "Assign a mentor to Rohan Verma" }).click();
  await page.getByLabel("Mentor's email").fill(demo("mentor"));
  await page.getByRole("dialog").getByRole("button", { name: /Assign/ }).click();
  await expect(page.getByText("Demo Mentor now mentors Rohan Verma.")).toBeVisible();

  await signInWithToken(page, demo("rohan"));
  await page.goto("/app/mentoring");
  await expect(page.getByText("Assigned", { exact: true })).toBeVisible();
});

test("mock interview: an unfinished interview survives a refresh and can be continued", async ({ page }) => {
  await signInWithToken(page, demo("rohan"));
  await page.goto("/app/interview");
  await page.getByRole("button", { name: /^Behavioral/ }).click();
  await page.getByRole("button", { name: "Start interview" }).click();
  await page.getByPlaceholder(/Type your response/).fill("When our robotics club lost its sponsor I pitched three local companies and we raised enough to compete again within a month.");
  await page.getByRole("button", { name: /Submit answer/ }).click();
  await expect(page.getByPlaceholder(/Type your response/)).toHaveValue("");

  await page.reload();
  await expect(page.getByText(/1 of 3 answered/).first()).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).first().click();
  await expect(page.getByText(/Question 2|Follow-up/).first()).toBeVisible();
});

test("jobs: a student applies, the recruiter sees it, and the student follows the stage", async ({ page, browser }) => {
  await signInWithToken(page, demo("sneha"));
  await page.goto("/app/jobs");
  const job = page.getByRole("listitem").filter({ hasText: "Backend Developer (Java)" });
  await expect(job.getByText(/% match/)).toBeVisible();
  await job.getByRole("button", { name: "Apply" }).click();
  await job.getByPlaceholder(/Why this role/).fill("I built a Spring Boot inventory service for my college canteen.");
  await job.getByRole("button", { name: "Send application" }).click();
  await expect(job.getByText("Applied")).toBeVisible();

  const recruiter = await browser.newPage();
  await signInWithToken(recruiter, demo("recruiter"), "recruiter");
  await recruiter.goto("/app");
  await recruiter.getByLabel(/Only students who applied/).check();
  const card = recruiter.getByText("Sneha Kulkarni").first();
  await expect(card).toBeVisible();
  await expect(recruiter.getByText(/Applied:.*Backend Developer \(Java\)/)).toBeVisible();

  await page.getByRole("tab", { name: /My applications/ }).click();
  const mine = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Backend Developer (Java)" }) });
  await expect(mine.locator('[aria-current="step"]')).toHaveText("Applied");
});

test("sign-in: the form holds still while Google swaps its placeholder for the real button", async ({ page }) => {
  await page.route("**/api/auth/providers", (r) => r.fulfill({ json: { google: { clientId: "test" }, apple: null, github: true, email: false } }));
  // Google's script shows both for a moment
  const sdk = `window.google = { accounts: { id: { initialize() {}, renderButton(el) {
    el.innerHTML = '<div><div data-testid="g" style="height:44px">placeholder</div><div style="height:44px">real</div></div>';
  } } } };`;
  await page.route("https://accounts.google.com/gsi/client", (r) => r.fulfill({ contentType: "text/javascript", body: sdk }));
  await page.goto("/login");
  const google = await page.getByTestId("g").boundingBox();
  const github = await page.getByRole("button", { name: "Continue with GitHub" }).boundingBox();
  expect(github.y - (google.y + google.height)).toBeLessThan(20);
});
