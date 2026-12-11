import { fail, requireAdmin } from '../lib/guard.js';
import { aw, DB, q } from '../lib/guard.js';
import { guardRequest } from '../lib/shield.js';
import { formatEmail, isValidEmail, renderEmail } from '../../lib/email/template.js';

const RESEND_KEY = process.env.RESEND_API_KEY;
const RESEND_FROM = process.env.RESEND_FROM || 'NoteLab <onboarding@resend.dev>';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function listDocs(collectionId) {
  const docs = [];
  let offset = 0;
  while (docs.length < 500) {
    const page = await aw(
      `/databases/${DB}/collections/${collectionId}/documents?` +
        `queries[]=${q({ method: 'limit', values: [100] })}&queries[]=${q({ method: 'offset', values: [offset] })}`
    );
    docs.push(...(page.documents || []));
    if (!page.documents?.length || docs.length >= page.total) break;
    offset += 100;
  }
  return docs;
}

async function recipientsFor(segment, customText) {
  if (segment === 'custom') {
    return [...new Set(String(customText || '').split(/[\s,;]+/).map(formatEmail).filter(isValidEmail))]
      .slice(0, 150)
      .map((email) => ({ email, name: '' }));
  }
  const profiles = await listDocs('profiles');
  let rows = profiles
    .map((doc) => ({ email: formatEmail(doc.email), name: doc.fullName || '' }))
    .filter((row) => isValidEmail(row.email));
  if (segment === 'role-admin') {
    rows = profiles
      .filter((doc) => doc.role === 'admin')
      .map((doc) => ({ email: formatEmail(doc.email), name: doc.fullName || '' }))
      .filter((row) => isValidEmail(row.email));
  }
  if (segment === 'verified') {
    const users = await aw(`/users?queries[]=${q({ method: 'limit', values: [100] })}`).catch(() => ({ users: [] }));
    const verified = new Set((users.users || []).filter((user) => user.emailVerification).map((user) => formatEmail(user.email)));
    rows = rows.filter((row) => verified.has(row.email));
  }
  const unique = new Map();
  rows.forEach((row) => unique.set(row.email, row));
  return [...unique.values()].slice(0, 150);
}

async function sendOne(to, subject, html) {
  if (!RESEND_KEY) return false;
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${RESEND_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: RESEND_FROM, to: [to], subject, html }),
  });
  return res.ok;
}

export default async function handler(req, res) {
  if (!(await guardRequest(req, res))) return;
  const admin = await requireAdmin(req);
  if (!admin.ok) {
    fail(res, admin.status, admin.error);
    return;
  }
  if (!RESEND_KEY) {
    fail(res, 500, 'Email is not configured');
    return;
  }
  try {
    const body = req.body || {};
    const subject = String(body.subject || '').trim().slice(0, 180);
    const title = String(body.title || subject || 'NoteLab').slice(0, 120);
    const message = String(body.message || '').slice(0, 5000);
    const htmlFor = (name) =>
      renderEmail({
        title,
        subtitle: String(body.subtitle || '').slice(0, 160),
        bodyText: message,
        ctaLabel: String(body.ctaLabel || 'Open NoteLab').slice(0, 40),
        ctaUrl: String(body.ctaUrl || 'https://www.catalyst-smart-classroom.me/'),
        name,
      });

    if (req.method === 'GET') {
      const page = await aw(
        `/databases/${DB}/collections/mail_campaigns/documents?queries[]=${q({ method: 'orderDesc', attribute: '$createdAt' })}&queries[]=${q({ method: 'limit', values: [15] })}`
      );
      res.status(200).json({
        preview: htmlFor('Student'),
        campaigns: (page.documents || []).map((doc) => ({
          id: doc.$id,
          subject: doc.subject,
          segment: doc.segment,
          status: doc.status,
          sentCount: doc.sentCount || 0,
          createdAt: doc.$createdAt,
        })),
      });
      return;
    }
    if (req.method !== 'POST') {
      fail(res, 405, 'Method not allowed');
      return;
    }
    if (!subject || !message) {
      fail(res, 400, 'Subject and message are required');
      return;
    }
    if (body.op === 'test') {
      const users = await aw(`/users/${admin.userId}`);
      const to = formatEmail(users.email);
      if (!isValidEmail(to)) {
        fail(res, 400, 'Admin account has no email');
        return;
      }
      const ok = await sendOne(to, `[Test] ${subject}`, htmlFor(users.name || 'Admin'));
      res.status(ok ? 200 : 502).json({ ok, to });
      return;
    }

    const people = await recipientsFor(body.segment || 'all', body.custom);
    const campaign = await aw(`/databases/${DB}/collections/mail_campaigns/documents`, {
      method: 'POST',
      body: {
        documentId: 'unique()',
        data: {
          subject,
          bodyHtml: htmlFor('{{name}}').slice(0, 99000),
          segment: String(body.segment || 'all').slice(0, 64),
          status: 'sending',
          createdBy: admin.userId,
          sentCount: 0,
        },
        permissions: ['read("label:admin")', 'update("label:admin")'],
      },
    });
    let sent = 0;
    let failed = 0;
    for (let index = 0; index < people.length; index += 10) {
      const chunk = people.slice(index, index + 10);
      const results = await Promise.all(chunk.map((person) => sendOne(person.email, subject.replaceAll('{{name}}', person.name || 'there'), htmlFor(person.name))));
      results.forEach((ok) => (ok ? sent += 1 : failed += 1));
      if (index + 10 < people.length) await sleep(250);
    }
    await aw(`/databases/${DB}/collections/mail_campaigns/documents/${campaign.$id}`, {
      method: 'PATCH',
      body: { data: { status: (failed ? `sent ${sent} fail ${failed}` : 'sent').slice(0, 32), sentCount: sent } },
    });
    res.status(200).json({ ok: true, sent, failed, total: people.length, campaignId: campaign.$id });
  } catch (error) {
    console.error('admin-broadcast', error.detail || error.message);
    fail(res, 500, 'Broadcast failed');
  }
}
