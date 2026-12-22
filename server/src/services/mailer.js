import nodemailer from "nodemailer";
import { logError } from "./log.js";

// Sends email through any SMTP provider (SMTP_URL, e.g. smtp://user:pass@smtp.example.com:2525).
// Set-up steps, including the ports Render's free plan blocks, are in docs/DEPLOYMENT.md.
// Without SMTP_URL, emails are printed to the server console so local development still works.

let transport;
export const setTransport = (t) => (transport = t); // tests
const getTransport = () => (transport ??= process.env.SMTP_URL ? nodemailer.createTransport(smtpOptions(process.env.SMTP_URL)) : null);

/** Short timeouts, and never the password over an unencrypted connection (except to this computer). */
export function smtpOptions(url) {
  const { hostname } = new URL(url);
  return { url, requireTLS: !["localhost", "127.0.0.1"].includes(hostname), connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 15_000 };
}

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

/** Sends without making the caller wait (or fail). */
export const sendLater = (mail) => {
  sendMail(mail).catch((err) => logError(err, "email not sent", { subject: mail.subject }));
};

const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const page = (title, body, url, button, small) => `<div style="font-family:Inter,Arial,sans-serif;max-width:480px;margin:auto;color:#0b1533">
  <h2 style="margin:0 0 12px">${title}</h2>
  <p>${body}</p>
  <p><a href="${escapeHtml(url)}" style="display:inline-block;background:#1f4d42;color:#ffffff;padding:12px 20px;border-radius:999px;font-weight:600;text-decoration:none">${button}</a></p>
  <p style="color:#64748b;font-size:13px">${small}</p>
</div>`;

export function confirmSignupEmail({ name, url }) {
  const small = "If you didn't sign up for Pathfinder, ignore this email and no account is created.";
  return {
    subject: "Finish creating your Pathfinder account",
    text: `Hi ${name},\n\nOpen this link within 24 hours to finish creating your Pathfinder account:\n\n${url}\n\n${small}`,
    html: page("Finish creating your account", `Hi ${escapeHtml(name)}, open this link within 24 hours:`, url, "Create my account", small),
  };
}

export function alreadyRegisteredEmail({ url }) {
  const small = "If this wasn't you, ignore this email. Nothing has changed.";
  return {
    subject: "You already have a Pathfinder account",
    text: `Someone (hopefully you) tried to sign up for Pathfinder with this address, but it already has an account.\n\nSign in, or reset your password, here:\n\n${url}\n\n${small}`,
    html: page("You already have an account", "Someone (hopefully you) tried to sign up with this address, but it already has an account.", url, "Sign in", small),
  };
}

export function verifyEmail({ name, url }) {
  const text = `Hi ${name},

Open this link within 24 hours, while signed in to Pathfinder, to confirm your email address:

${url}

If you didn't create a Pathfinder account, ignore this email.`;
  const html = `<div style="font-family:Inter,Arial,sans-serif;max-width:480px;margin:auto;color:#0b1533">
  <h2 style="margin:0 0 12px">Confirm your email address</h2>
  <p>Hi ${escapeHtml(name)},</p>
  <p>Open this link within 24 hours, while signed in to Pathfinder:</p>
  <p><a href="${escapeHtml(url)}" style="display:inline-block;background:#2563eb;color:#ffffff;padding:12px 20px;border-radius:999px;font-weight:600;text-decoration:none">Confirm my email</a></p>
  <p style="color:#64748b;font-size:13px">If you didn't create a Pathfinder account, ignore this email.</p>
</div>`;
  return { subject: "Confirm your Pathfinder email", text, html };
}

export function resetEmail({ name, url }) {
  const text = `Hi ${name},

Someone (hopefully you) asked to reset your Pathfinder password.
Open this link within 30 minutes to choose a new one:

${url}

If you didn't ask for this, you can ignore this email; your password won't change.`;
  const html = `<div style="font-family:Inter,Arial,sans-serif;max-width:480px;margin:auto;color:#0b1533">
  <h2 style="margin:0 0 12px">Reset your Pathfinder password</h2>
  <p>Hi ${escapeHtml(name)},</p>
  <p>Someone (hopefully you) asked to reset your password. This link works for 30 minutes:</p>
  <p><a href="${escapeHtml(url)}" style="display:inline-block;background:#2563eb;color:#ffffff;padding:12px 20px;border-radius:999px;font-weight:600;text-decoration:none">Choose a new password</a></p>
  <p style="color:#64748b;font-size:13px">If you didn't ask for this, ignore this email; your password won't change.</p>
</div>`;
  return { subject: "Reset your Pathfinder password", text, html };
}
