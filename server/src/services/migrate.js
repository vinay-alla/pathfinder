import User from "../models/User.js";
import { DEMO_DOMAIN } from "./demo.js";

// Small, repeatable clean-ups run at start-up. Each one only touches records that still need it.
export async function migrate() {
  // Skills used to be "verified" on the student's word alone. Until the repository has been
  // checked they go back to being evidence; the student can verify them again in one click.
  await User.updateMany(
    { email: { $not: new RegExp(`@${DEMO_DOMAIN.replaceAll(".", "\\.")}$`) }, skillVault: { $elemMatch: { status: "verified", checkedAt: null } } },
    { $set: { "skillVault.$[old].status": "evidence" } },
    { arrayFilters: [{ "old.status": "verified", "old.checkedAt": null }] }
  );
}
