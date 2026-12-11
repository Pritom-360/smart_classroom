import { randomInt } from 'crypto';
import { aw, DB, KEY, q, rateLimit, clientIp, escapeHtml, hashCode, fail } from '../lib/guard.js';
import { guardRequest } from '../lib/shield.js';

const RESEND_KEY = process.env.RESEND_API_KEY;
const RESEND_FROM = process.env.RESEND_FROM || 'SRLeague <hello@catalyst-smart-classroom.me>';
const PURPOSES = new Set(['signup', 'recovery']);

async function latestOtp(email, purpose) {
  const docs = await aw(
    `/databases/${DB}/collections/otp_codes/documents?` +
      `queries[]=${q({ method: 'equal', attribute: 'email', values: [email] })}&` +
      `queries[]=${q({ method: 'equal', attribute: 'purpose', values: [purpose] })}&` +
      `queries[]=${q({ method: 'orderDesc', attribute: '$updatedAt' })}&` +
      `queries[]=${q({ method: 'limit', values: [1] })}`
  );
  return docs.documents?.[0] || null;
}

async function findAuthUser(email) {
  const listed = await aw(
    `/users?queries[]=${q({ method: 'equal', attribute: 'email', values: [email] })}&` +
      `queries[]=${q({ method: 'limit', values: [1] })}`
  );
  return listed.users?.[0] || null;
}

async function bumpAttempts(doc) {
  const next = Number(doc.attempts || 0) + 1;
  if (next >= 5) {
    await aw(`/databases/${DB}/collections/otp_codes/documents/${doc.$id}`, { method: 'DELETE' });
    return;
  }
  await aw(`/databases/${DB}/collections/otp_codes/documents/${doc.$id}`, {
    method: 'PATCH',
    body: { data: { attempts: next } },
  }).catch(() => null);
}

export default async function handler(req, res) {
  if (!(await guardRequest(req, res))) return;
  if (req.method !== 'POST') {
    fail(res, 405, 'Method not allowed');
    return;
  }
  if (!KEY || !RESEND_KEY) {
    fail(res, 500, 'Server mail is not configured');
    return;
  }

  const ip = clientIp(req);
  if (!rateLimit(`otp-ip:${ip}`, 10, 15 * 60 * 1000)) {
    fail(res, 429, 'Too many requests. Try again later.');
    return;
  }

  try {
    const { email, fullName = 'Student', action = 'send', code } = req.body || {};
    let purpose = req.body?.purpose === 'reset' ? 'recovery' : req.body?.purpose;
    if (!PURPOSES.has(purpose)) purpose = 'signup';
    const safeEmail = String(email || '').toLowerCase().trim();
    if (!safeEmail.includes('@') || safeEmail.length > 200) {
      fail(res, 400, 'Valid email required');
      return;
    }
    if (action === 'verify') {
      if (!rateLimit(`otp-email:${safeEmail}`, 5, 15 * 60 * 1000)) {
        fail(res, 429, 'Too many requests. Try again later.');
        return;
      }
      const doc = await latestOtp(safeEmail, purpose);
      const supplied = String(code || '').trim();
      if (!doc || Date.now() > Number(doc.expiresAt) || !/^\d{6}$/.test(supplied) || doc.codeHash !== hashCode(supplied)) {
        if (doc) await bumpAttempts(doc);
        fail(res, 400, 'Invalid or expired code');
        return;
      }
      await aw(`/databases/${DB}/collections/otp_codes/documents/${doc.$id}`, { method: 'DELETE' });
      res.status(200).json({ success: true });
      return;
    }

    const accountUser = await findAuthUser(safeEmail);
    if (purpose === 'recovery' && !accountUser) {
      fail(res, 404, 'Account not found. Please create an account.');
      return;
    }
    if (purpose === 'signup' && accountUser && accountUser.emailVerification !== false) {
      fail(res, 409, 'This email already has an account. Please sign in.');
      return;
    }
    if (purpose === 'signup' && !accountUser) {
      fail(res, 404, 'Account not found. Please create an account.');
      return;
    }

    const existing = await latestOtp(safeEmail, purpose);
    if (existing?.$updatedAt && Date.now() - Date.parse(existing.$updatedAt) < 60 * 1000) {
      fail(res, 429, 'Please wait a minute before requesting another code.');
      return;
    }
    if (!rateLimit(`otp-email:${safeEmail}`, 5, 15 * 60 * 1000)) {
      fail(res, 429, 'Too many requests. Try again later.');
      return;
    }

    const otp = String(randomInt(100000, 999999));
    const expiresAt = Date.now() + 10 * 60 * 1000;
    const data = {
      email: safeEmail,
      purpose,
      codeHash: hashCode(otp),
      expiresAt,
      attempts: 0,
    };
    const writeOtp = async (payload) => {
      if (existing) {
        await aw(`/databases/${DB}/collections/otp_codes/documents/${existing.$id}`, {
          method: 'PATCH',
          body: { data: payload, permissions: [] },
        });
        return existing.$id;
      }
      const created = await aw(`/databases/${DB}/collections/otp_codes/documents`, {
        method: 'POST',
        body: { documentId: 'unique()', data: payload, permissions: [] },
      });
      return created.$id;
    };
    let savedId = '';
    try {
      savedId = await writeOtp(data);
    } catch (err) {
      if (!/attempts|unknown attribute/i.test(err.detail || '')) throw err;
      const { attempts, ...withoutAttempts } = data;
      savedId = await writeOtp(withoutAttempts);
    }

    const title = purpose === 'recovery' ? 'Reset your SRLeague password' : 'Verify your SRLeague account';
    const mailRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${RESEND_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: RESEND_FROM,
        to: [safeEmail],
        subject: title,
        html: `<div style="font-family:system-ui,sans-serif;line-height:1.5">
          <h2>SRLeague</h2>
          <p>Hi ${escapeHtml(fullName)},</p>
          <p>Your verification code is:</p>
          <p style="font-size:28px;font-weight:700;letter-spacing:4px">${otp}</p>
          <p>This code expires in 10 minutes. If you did not ask for it, ignore this email.</p>
        </div>`,
      }),
    });

    if (!mailRes.ok) {
      const detail = await mailRes.text();
      console.error('otp resend', mailRes.status);
      if (savedId) {
        await aw(`/databases/${DB}/collections/otp_codes/documents/${savedId}`, { method: 'DELETE' }).catch(() => null);
      }
      const testingOnly = /only send testing emails/i.test(detail);
      fail(
        res,
        502,
        testingOnly
          ? 'Recovery email is not live yet. Verify catalyst-smart-classroom.me in Resend, then try again.'
          : 'Could not send email'
      );
      return;
    }

    res.status(200).json({ success: true, expiresAt });
  } catch (e) {
    console.error('mail-otp', e.detail || e.message);
    fail(res, 500, 'OTP failed');
  }
}
