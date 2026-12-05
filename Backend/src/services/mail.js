import nodemailer from 'nodemailer';
import { config } from '../config.js';

/**
 * Sending email.
 *
 * One transport, made on first use and kept, because opening an SMTP connection per message is slow
 * and Outlook throttles it. Everything here reports what actually happened: an address that bounced
 * comes back in `failed`, not swallowed, because the screen that calls this tells somebody their
 * minutes went out and that has to be true.
 *
 * With no MAIL_HOST configured, `enabled` is false and nothing is attempted — a fresh checkout and
 * the test suite both run in that state, so no test can reach a real mail server.
 */

/** @type {import('nodemailer').Transporter | null} */
let transport = null;

/** Whether the app is set up to send at all. */
export const mailEnabled = () => config.mail.enabled;

/** @returns {import('nodemailer').Transporter} */
function getTransport() {
  if (transport) return transport;
  transport = nodemailer.createTransport({
    host: config.mail.host,
    port: config.mail.port,
    secure: config.mail.secure,
    auth: config.mail.user ? { user: config.mail.user, pass: config.mail.pass } : undefined,
    // Outlook drops idle connections; a pool with a modest rate keeps a circulation of twenty
    // people inside one session without tripping its throttle.
    pool: true,
    maxConnections: 2,
    maxMessages: 50,
    rateDelta: 1000,
    rateLimit: 5,
    tls: config.mail.allowSelfSignedTls ? { rejectUnauthorized: false } : undefined,
    connectionTimeout: 20_000,
    greetingTimeout: 10_000,
    socketTimeout: 30_000,
  });
  return transport;
}

/** Thrown away between tests, and whenever the settings change. */
export function resetTransport() {
  try { transport?.close?.(); } catch { /* already closed */ }
  transport = null;
}

/** The "MyDiary · TrustLab Diagnostics <no-reply@…>" every message is sent as. */
export const fromAddress = () => ({ name: config.mail.fromName, address: config.mail.from });

/**
 * Sends one message to each recipient separately.
 *
 * Separately, not one message with everybody in `to`: a meeting's minutes go to people who should
 * not necessarily see each other's addresses, and an external guest seeing the whole internal list
 * is a leak nobody asked for. It also means one bad address fails alone instead of taking the
 * circulation down with it.
 *
 * @param {object} msg
 * @param {{ name?: string, email: string }[]} msg.to
 * @param {string} msg.subject
 * @param {string} msg.html
 * @param {string} msg.text
 * @param {{ filename: string, content: Buffer | string, contentType?: string }[]} [msg.attachments]
 * @returns {Promise<{ sent: string[], failed: { email: string, reason: string }[] }>}
 */
export async function sendToEach({ to, subject, html, text, attachments }) {
  const sent = [];
  const failed = [];
  if (!mailEnabled()) {
    return { sent, failed: to.map((r) => ({ email: r.email, reason: 'Email is not set up on this server.' })) };
  }
  const tx = getTransport();
  for (const r of to) {
    try {
      await tx.sendMail({
        from: fromAddress(),
        to: r.name ? { name: r.name, address: r.email } : r.email,
        subject,
        html,
        text,
        attachments,
      });
      sent.push(r.email);
    } catch (err) {
      failed.push({ email: r.email, reason: short(err) });
    }
  }
  return { sent, failed };
}

/** Checks the settings actually work, for the "send a test email" button. */
export async function verifyTransport() {
  if (!mailEnabled()) throw new Error('Email is not set up on this server. Add MAIL_HOST and MAIL_USER.');
  await getTransport().verify();
  return true;
}

/** An SMTP error in words somebody can act on, rather than a stack trace. */
function short(err) {
  const code = err?.code ?? '';
  const msg = String(err?.message ?? err ?? 'Unknown error').split('\n')[0];
  if (code === 'EAUTH') return 'The mail account was refused — check MAIL_USER and MAIL_PASS.';
  if (code === 'ECONNECTION' || code === 'ESOCKET') return 'Could not reach the mail server.';
  if (code === 'ETIMEDOUT') return 'The mail server did not answer in time.';
  if (code === 'EENVELOPE') return 'The address was rejected by the mail server.';
  return msg.length > 160 ? `${msg.slice(0, 157)}…` : msg;
}
