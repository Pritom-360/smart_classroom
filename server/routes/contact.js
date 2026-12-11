import { fail, rateLimit, clientIp } from '../lib/guard.js';
import { guardRequest } from '../lib/shield.js';
import { escapeHtml, isValidEmail } from '../../lib/email/template.js';

const RESEND_KEY = process.env.RESEND_API_KEY;
const RESEND_FROM = process.env.RESEND_FROM || 'SRLeague <hello@catalyst-smart-classroom.me>';
const TO = 'pritombhowmik360@gmail.com';
const TYPES = {
  general: 'General inquiry',
  partnership: 'Partnership and collaboration',
  support: 'Technical support',
  editorial: 'Editorial feedback',
};

export default async function handler(req, res) {
  if (!(await guardRequest(req, res))) return;
  if (req.method !== 'POST') {
    fail(res, 405, 'Method not allowed');
    return;
  }
  if (!RESEND_KEY) {
    fail(res, 500, 'Email is not configured');
    return;
  }
  if (!rateLimit(`contact:${clientIp(req)}`, 5, 15 * 60 * 1000)) {
    fail(res, 429, 'Too many messages. Try again later.');
    return;
  }
  const body = req.body || {};
  const name = String(body.name || '').trim().slice(0, 80);
  const email = String(body.email || '').trim().toLowerCase().slice(0, 200);
  const kind = TYPES[body.subject] ? body.subject : 'general';
  const message = String(body.message || '').trim().slice(0, 4000);
  if (name.length < 2 || !isValidEmail(email) || message.length < 4) {
    fail(res, 400, 'Name, a valid email, and a message are required.');
    return;
  }
  const mail = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${RESEND_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: RESEND_FROM,
      to: [TO],
      reply_to: email,
      subject: `SRLeague contact: ${TYPES[kind]}`,
      html: `<p><strong>${escapeHtml(name)}</strong> &lt;${escapeHtml(email)}&gt;</p><p>${escapeHtml(TYPES[kind])}</p><p>${escapeHtml(message).replaceAll('\n', '<br>')}</p>`,
    }),
  });
  if (!mail.ok) {
    fail(res, 502, 'Could not send the message. Email pritombhowmik360@gmail.com instead.');
    return;
  }
  res.status(200).json({ ok: true });
}
