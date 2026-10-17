// Create an admin or recruiter account from the command line (works against any MONGODB_URI).
//
//   npm run create-user -- --role admin --email you@company.com --name "Your Name" --password "S3curePassw0rd"
import bcrypt from "bcryptjs";
import { connectDB, disconnectDB } from "./db.js";
import User from "./models/User.js";
import { checkPassword } from "./routes/auth.js";

const args = Object.fromEntries(
  process.argv
    .slice(2)
    .join(" ")
    .split(/\s--/)
    .map((p) => p.replace(/^--/, "").trim())
    .filter(Boolean)
    .map((p) => {
      const i = p.indexOf(" ");
      return [p.slice(0, i), p.slice(i + 1).replace(/^"|"$/g, "")];
    })
);

const { role = "recruiter", email, name, password } = args;
if (!["admin", "recruiter", "student", "college", "mentor"].includes(role) || !email || !name || !password) {
  console.log('Usage: npm run create-user -- --role admin|recruiter --email you@x.com --name "Full Name" --password "S3curePassw0rd"');
  process.exit(1);
}
const pwError = checkPassword(password);
if (pwError) {
  console.error(pwError);
  process.exit(1);
}

await connectDB();
const existing = await User.findOne({ email: email.toLowerCase() });
if (existing) {
  console.error(`An account with ${email} already exists (role: ${existing.role}).`);
} else {
  await User.create({ name, email: email.toLowerCase(), role, onboarded: true, passwordHash: await bcrypt.hash(password, 10) });
  console.log(`Created ${role} account for ${email}`);
}
await disconnectDB();
