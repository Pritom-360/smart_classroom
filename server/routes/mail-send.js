import { aw, DB, KEY, requireAdmin, rateLimit, fail } from '../lib/guard.js';
import { guardRequest } from '../lib/shield.js';

const RESEND_KEY = process.env.RESEND_API_KEY;
const RESEND_FROM = process.env.RESEND_FROM || 'NoteLab <onboarding@resend.dev>';

function q(obj) {
  return encodeURIComponent(JSON.stringify(obj));
}

async function listAll(collectionId) {
  const docs = [];
  let offset = 0;
  while (true) {
    const page = await aw(
      `/databases/${DB}/collections/${collectionId}/documents?` +
        `queries[]=${q({ method: 'limit', values: [100] })}&` +
        `queries[]=${q({ method: 'offset', values: [offset] })}`
    );
    docs.push(...(page.documents || []));
    if (!page.documents?.length || docs.length >= page.total) break;
    offset += 100;
  }
  return docs;
}

async function sendOne(to, subject, html, kind, campaignId) {
  const mailRes = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${RESEND_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ from: RESEND_FROM, to: [to], subject, html }),
  });
  const ok = mailRes.ok;
  const errText = ok ? '' : await mailRes.text();
  await aw(`/databases/${DB}/collections/mail_logs/documents`, {
    method: 'POST',
    body: {
      documentId: 'unique()',
      data: {
        campaignId: campaignId || '',
        toEmail: to,
        subject: String(subject).slice(0, 180),
        status: ok ? 'sent' : 'failed',
        error: errText.slice(0, 1900),
        kind: kind || 'broadcast',
      },
      permissions: ['read("label:admin")'],
    },
  }).catch(() => null);
  return ok;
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

  const admin = await requireAdmin(req);
  if (!admin.ok) {
    fail(res, admin.status, admin.error);
    return;
  }
  if (!rateLimit(`mail:${admin.userId}`, 5, 60 * 60 * 1000)) {
    fail(res, 429, 'Too many mail requests. Try again later.');
    return;
  }

  try {
    const { subject, bodyHtml, segment = 'all', toEmail, kind = 'broadcast', digest = false } = req.body || {};
    const safeSubject = String(subject || '').trim();
    const html = String(bodyHtml || '');
    if (!safeSubject || !html) {
      fail(res, 400, 'subject and bodyHtml required');
      return;
    }
    if (safeSubject.length > 180 || html.length > 80000) {
      fail(res, 400, 'Message is too large');
      return;
    }

    let recipients = [];
    if (toEmail) {
      const one = String(toEmail).toLowerCase().trim();
      if (!one.includes('@') || one.length > 200) {
        fail(res, 400, 'Invalid recipient');
        return;
      }
      recipients = [one];
    } else if (segment === 'all' || digest) {
      const profiles = await listAll('profiles');
      recipients = profiles.map((p) => p.email).filter(Boolean);
      if (digest) {
        const prefs = await listAll('digest_prefs');
        const optedOut = new Set(
          prefs.filter((p) => p.weeklyDigest === false).map((p) => String(p.email || '').toLowerCase())
        );
        recipients = recipients.filter((e) => !optedOut.has(String(e).toLowerCase()));
      }
    } else if (segment === 'competitors') {
      const regs = await listAll('registrations');
      const userIds = new Set(regs.map((r) => r.userId));
      const profiles = await listAll('profiles');
      recipients = profiles.filter((p) => userIds.has(p.userId)).map((p) => p.email);
    } else if (segment === 'contributors') {
      const contribs = await listAll('contribution_requests');
      const userIds = new Set(contribs.map((c) => c.userId));
      const profiles = await listAll('profiles');
      recipients = profiles.filter((p) => userIds.has(p.userId)).map((p) => p.email);
    } else {
      fail(res, 400, 'Unknown segment');
      return;
    }

    recipients = [...new Set(recipients.map((e) => String(e).toLowerCase().trim()).filter((e) => e.includes('@')))];
    if (recipients.length > 5000) {
      fail(res, 400, 'Recipient list is too large');
      return;
    }

    const campaign = await aw(`/databases/${DB}/collections/mail_campaigns/documents`, {
      method: 'POST',
      body: {
        documentId: 'unique()',
        data: {
          subject: safeSubject,
          bodyHtml: html,
          segment,
          status: 'sending',
          createdBy: admin.userId,
          sentCount: 0,
        },
        permissions: ['read("label:admin")', 'update("label:admin")'],
      },
    });

    let sent = 0;
    for (const email of recipients) {
      const ok = await sendOne(email, safeSubject, html, kind, campaign.$id);
      if (ok) sent += 1;
    }

    await aw(`/databases/${DB}/collections/mail_campaigns/documents/${campaign.$id}`, {
      method: 'PATCH',
      body: { data: { status: 'sent', sentCount: sent } },
    });

    res.status(200).json({ success: true, sent, total: recipients.length, campaignId: campaign.$id });
  } catch (e) {
    console.error('mail-send', e.detail || e.message);
    fail(res, 500, 'Send failed');
  }
}
