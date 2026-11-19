import nodemailer from "nodemailer";

// Sends email through any SMTP provider (SMTP_URL, e.g. smtps://user:pass@smtp.example.com:465).
// Without SMTP_URL, emails are printed to the server console so local development still works.

let transport;
const getTransport = () => (transport ??= process.env.SMTP_URL ? nodemailer.createTransport(process.env.SMTP_URL) : null);

export const mailEnabled = () => Boolean(process.env.SMTP_URL);

export async function sendMail({ to, subject, text, html }) {
  const t = getTransport();
  if (!t) {
    console.log(`\n[mail] (SMTP_URL not set, not sent)\nTo: ${to}\nSubject: ${subject}\n\n${text}\n`);
    return { sent: false };
  }
  await t.sendMail({ from: process.env.MAIL_FROM || "Pathfinder <no-reply@pathfinder.app>", to, subject, text, html });
  return { sent: true };
}

const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export function resetEmail({ name, url }) {
  const text = `Hi ${name},

Someone (hopefully you) asked to reset your Pathfinder password.
Open this link within 30 minutes to choose a new one:

${url}

If you didn't ask for this, you can ignore this email; your password won't change.`;
  const html = `<div style="font-family:Inter,Arial,sans-serif;max-width:480px;margin:auto;color:#1e0c1c">
  <h2 style="margin:0 0 12px">Reset your Pathfinder password</h2>
  <p>Hi ${escapeHtml(name)},</p>
  <p>Someone (hopefully you) asked to reset your password. This link works for 30 minutes:</p>
  <p><a href="${escapeHtml(url)}" style="display:inline-block;background:#eaa017;color:#1e0c1c;padding:12px 20px;border-radius:999px;font-weight:600;text-decoration:none">Choose a new password</a></p>
  <p style="color:#64748b;font-size:13px">If you didn't ask for this, ignore this email; your password won't change.</p>
</div>`;
  return { subject: "Reset your Pathfinder password", text, html };
}
