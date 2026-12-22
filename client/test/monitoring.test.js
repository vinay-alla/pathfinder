import { describe, expect, test } from "vitest";
import { mask, scrub } from "../src/lib/monitoring.js";

describe("browser error reports", () => {
  test("emails, numbers and links' secrets are masked", () => {
    expect(mask("a@b.dev called +91 98765 43210 at /reset?token=abc")).toBe("[email] called [number] at /reset?token=[hidden]");
  });
  test("the page address, person and history are left out", () => {
    const out = scrub({ event_id: "1", user: { ip: "1.2.3.4" }, request: { url: "https://x/reset?token=1" }, breadcrumbs: [{}], exception: { values: [{ type: "TypeError", value: "x" }] } });
    expect(Object.keys(out)).not.toEqual(expect.arrayContaining(["user"]));
    expect(out.request ?? out.breadcrumbs).toBeUndefined();
    expect(out.sdk.settings.infer_ip).toBe("never");
    expect(out.exception.values[0].type).toBe("TypeError");
  });
});
