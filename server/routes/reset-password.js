import { aw, DB, KEY, q, rateLimit, clientIp, hashCode, fail } from '../lib/guard.js';
import { guardRequest } from '../lib/shield.js';

export default async function handler(req, res) {
  if (!(await guardRequest(req, res))) return;
  if (req.method !== 'POST') {
    fail(res, 405, 'Method not allowed');
    return;
  }
  if (!KEY) {
    fail(res, 500, 'Server not configured');
    return;
  }

  const ip = clientIp(req);
  if (!rateLimit(`reset-ip:${ip}`, 10, 15 * 60 * 1000)) {
    fail(res, 429, 'Too many requests. Try again later.');
    return;
  }

  try {
    const { email, code, password } = req.body || {};
    const safeEmail = String(email || '').toLowerCase().trim();
    const supplied = String(code || '').trim();
    const nextPassword = String(password || '');
    if (!safeEmail.includes('@') || !/^\d{6}$/.test(supplied) || nextPassword.length < 6 || nextPassword.length > 128) {
      fail(res, 400, 'Email, 6-digit code, and a password of 6–128 characters are required');
      return;
    }
    if (!rateLimit(`reset-email:${safeEmail}`, 8, 15 * 60 * 1000)) {
      fail(res, 429, 'Too many requests. Try again later.');
      return;
    }

    const docs = await aw(
      `/databases/${DB}/collections/otp_codes/documents?` +
        `queries[]=${q({ method: 'equal', attribute: 'email', values: [safeEmail] })}&` +
        `queries[]=${q({ method: 'equal', attribute: 'purpose', values: ['recovery'] })}&` +
        `queries[]=${q({ method: 'orderDesc', attribute: '$updatedAt' })}&` +
        `queries[]=${q({ method: 'limit', values: [1] })}`
    );
    const doc = docs.documents?.[0];
    const valid = doc && Date.now() <= Number(doc.expiresAt) && doc.codeHash === hashCode(supplied);
    if (!valid) {
      if (doc) {
        const next = Number(doc.attempts || 0) + 1;
        if (next >= 5) {
          await aw(`/databases/${DB}/collections/otp_codes/documents/${doc.$id}`, { method: 'DELETE' });
        } else {
          await aw(`/databases/${DB}/collections/otp_codes/documents/${doc.$id}`, {
            method: 'PATCH',
            body: { data: { attempts: next } },
          }).catch(() => null);
        }
      }
      fail(res, 400, 'Invalid or expired code');
      return;
    }

    const users = await aw(
      `/users?queries[]=${q({ method: 'equal', attribute: 'email', values: [safeEmail] })}&` +
        `queries[]=${q({ method: 'limit', values: [1] })}`
    );
    const user = users.users?.[0];
    if (!user) {
      await aw(`/databases/${DB}/collections/otp_codes/documents/${doc.$id}`, { method: 'DELETE' });
      fail(res, 400, 'Invalid or expired code');
      return;
    }

    await aw(`/users/${user.$id}/password`, {
      method: 'PATCH',
      body: { password: nextPassword },
    });
    await aw(`/databases/${DB}/collections/otp_codes/documents/${doc.$id}`, { method: 'DELETE' });

    res.status(200).json({ success: true });
  } catch (e) {
    const detail = String(e.detail || e.message || '');
    console.error('reset-password', detail);
    if (/password/i.test(detail)) {
      fail(res, 400, 'Use a stronger password: at least 8 characters.');
      return;
    }
    fail(res, 500, 'Reset failed');
  }
}
