import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { addDays, dayOf, daysBetween, weekdayOf } from "../src/services/day.js";
import { computeStreak } from "../src/routes/dashboard.js";

describe("days follow the students' clock", () => {
  test("3 am in India is already the new day", () => {
    assert.equal(dayOf(new Date("2026-12-20T21:30:00Z")), "2026-12-21");
    assert.equal(dayOf(new Date("2026-12-20T17:00:00Z")), "2026-12-20");
  });
  test("calendar arithmetic crosses months and years", () => {
    assert.equal(addDays("2026-12-31", 1), "2027-01-01");
    assert.equal(daysBetween("2026-12-21", "2027-01-01"), 11);
    assert.equal(weekdayOf("2026-12-21"), "Mon");
  });
  test("a streak survives until today is over", () => {
    const days = ["2026-12-18", "2026-12-19", "2026-12-20"];
    assert.equal(computeStreak(days, "2026-12-20"), 3);
    assert.equal(computeStreak(days, "2026-12-21"), 3);
    assert.equal(computeStreak(days, "2026-12-22"), 0);
  });
});
