// AI replies that appear as they're written, and the Stop button.
import { test, expect } from "@playwright/test";
import { demo, signInWithToken } from "./helpers.js";

const fakeAI = (page, reply) => page.request.post("/__e2e/ai", { data: { reply } });
test.afterEach(({ page }) => fakeAI(page, null));

test("mock interview: the follow-up types itself out, and Stop keeps the answer ungraded", async ({ page }) => {
  await signInWithToken(page, demo("priya"));
  await page.goto("/app/interview");
  await page.getByRole("button", { name: "Start interview" }).click();
  const answer = page.getByPlaceholder(/Type your response/);
  await answer.fill("I led a team of four and we shipped a booking platform in six weeks.");

  const followUp = "Which decision on that project would you change today, and what did it cost the team?";
  await fakeAI(page, { followUp, strengths: ["Specific"], improvements: ["Add a metric"], modelAnswer: "One option is ...", score: 7 });

  // Stop part-way: nothing graded, the answer is still there to edit
  const live = page.getByTestId("live-follow-up");
  await page.getByRole("button", { name: "Submit answer" }).click();
  await expect(live).toBeVisible();
  await page.getByRole("button", { name: "Stop", exact: true }).click();
  await expect(page.getByText(/Your answer wasn't graded/)).toBeVisible();
  await expect(answer).toHaveValue(/booking platform/);

  await page.getByRole("button", { name: "Submit answer" }).click();
  await expect(live).toBeVisible();
  const early = (await live.textContent()).trim();
  expect(early.length).toBeLessThan(followUp.length);
  expect(followUp.startsWith(early)).toBe(true);
  await expect(live).toHaveText(followUp);
  // Then it becomes the next question, and the first one has its score
  await expect(page.getByText(`"${followUp}"`)).toBeVisible();
  await expect(page.getByText("Score 7/10")).toBeVisible();
});
