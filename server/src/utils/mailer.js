import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

// Email is optional. A failed email never throws: callers get { sent: false }.
// Providers, in order:
//   1. BREVO_API_KEY  sends over HTTPS (works on hosts that block SMTP ports)
//   2. SMTP_URL       sends through Nodemailer
//   3. neither        logs one line and sends nothing
export const mailConfigured = Boolean(env.BREVO_API_KEY || env.SMTP_URL);

// Under test nothing leaves the process: messages are kept here so tests can read them.
export const sentMail = [];

let transport;
const getTransport = () => {
  if (!env.SMTP_URL) return null;
  transport ??= nodemailer.createTransport(env.SMTP_URL);
  return transport;
};

// "VyaparFlow <me@example.com>" -> { name, email }
const parseFrom = (value) => {
  const match = value.match(/^\s*(.*?)\s*<([^>]+)>\s*$/);
  return match ? { name: match[1].replace(/^"|"$/g, '') || undefined, email: match[2] } : { email: value.trim() };
};

export async function sendMail({ to, subject, text, html }) {
  if (env.NODE_ENV === 'test') {
    sentMail.push({ to, subject, text, html });
    return { sent: true };
  }
  try {
    if (env.BREVO_API_KEY) {
      const response = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: { 'api-key': env.BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ sender: parseFrom(env.MAIL_FROM), to: [{ email: to }], subject, textContent: text, ...(html && { htmlContent: html }) }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) {
        console.error(`Email failed: Brevo answered ${response.status}`);
        return { sent: false };
      }
      return { sent: true };
    }
    const mailer = getTransport();
    if (mailer) {
      await mailer.sendMail({ from: env.MAIL_FROM, to, subject, text, html });
      return { sent: true };
    }
    console.log(`[mail skipped: no BREVO_API_KEY or SMTP_URL] to=${to} subject="${subject}"`);
    return { sent: false };
  } catch (error) {
    console.error('Email failed:', error.message);
    return { sent: false };
  }
}
