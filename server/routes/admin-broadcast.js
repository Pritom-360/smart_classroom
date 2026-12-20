import { fail, requireAdmin } from '../lib/guard.js';
import { aw, DB, q } from '../lib/guard.js';
import { guardRequest } from '../lib/shield.js';
import { formatEmail, isValidEmail, renderEmail } from '../../lib/email/template.js';
import { broadcastRoom, sendGovernedMail } from '../lib/mail-governor.js';

const RESEND_KEY = process.env.RESEND_API_KEY;
const RESEND_FROM = process.env.RESEND_FROM || 'SRLeague <hello@catalyst-smart-classroom.me>';
const SEND_CAP = 200;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function listDocs(collectionId) {
  const docs = [];
  let offset = 0;
  while (docs.length < 5000) {
    const page = await aw(
      `/databases/${DB}/collections/${collectionId}/documents?` +
        `queries[]=${q({ method: 'limit', values: [100] })}&queries[]=${q({ method: 'offset', values: [offset] })}`
    );
    docs.push(...(page.documents || []));
    if (!page.documents?.length || docs.length >= (page.total || 0)) break;
    offset += 100;
  }
  return docs;
}

async function listUsers() {
  const users = [];
  let offset = 0;
  while (users.length < 5000) {
    const page = await aw(
      `/users?queries[]=${q({ method: 'limit', values: [100] })}&queries[]=${q({ method: 'offset', values: [offset] })}`
    );
    const batch = page.users || [];
    users.push(...batch);
    if (!batch.length || users.length >= (page.total || 0)) break;
    offset += 100;
  }
  return users;
}

function addPerson(map, email, name) {
  const clean = formatEmail(email);
  if (!isValidEmail(clean)) return;
  const prev = map.get(clean);
  map.set(clean, { email: clean, name: name || prev?.name || '' });
}

async function recipientRows(segment, customText) {
  if (segment === 'custom') {
    return [...new Set(String(customText || '').match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || [])]
      .map(formatEmail)
      .filter(isValidEmail)
      .map((email) => ({ email, name: '' }));
  }

  const [profiles, users] = await Promise.all([
    listDocs('profiles').catch(() => []),
    listUsers().catch(() => []),
  ]);
  const people = new Map();
  for (const user of users) addPerson(people, user.email, user.name);
  for (const doc of profiles) addPerson(people, doc.email, doc.fullName);

  let rows = [...people.values()];
  if (segment === 'verified') {
    const verified = new Set(users.filter((user) => user.emailVerification).map((user) => formatEmail(user.email)));
    rows = rows.filter((row) => verified.has(row.email));
  } else if (segment === 'role-admin' || segment === 'admin') {
    const admins = new Set(
      users.filter((user) => Array.isArray(user.labels) && user.labels.includes('admin')).map((user) => formatEmail(user.email))
    );
    rows = rows.filter((row) => admins.has(row.email));
  } else if (segment === 'learners') {
    const enrollments = await listDocs('learn_enrollments').catch(() => []);
    const active = new Set(
      enrollments.filter((row) => row.status === 'active').map((row) => formatEmail(row.userEmail)).filter(isValidEmail)
    );
    rows = rows.filter((row) => active.has(row.email));
  }
  rows.sort((a, b) => a.email.localeCompare(b.email));
  return rows;
}

function sliceRange(rows, fromRaw, toRaw) {
  const total = rows.length;
  const from = Math.min(total || 1, Math.max(1, Math.floor(Number(fromRaw) || 1)));
  let to = Math.floor(Number(toRaw) || total);
  if (!Number.isFinite(to) || to < from) to = from;
  if (to > total) to = total;
  const selected = total ? rows.slice(from - 1, to) : [];
  return { total, from: total ? from : 0, to: total ? from + selected.length - 1 : 0, rows: selected };
}

async function sendOne(to, subject, html) {
  if (!RESEND_KEY) return false;
  const result = await sendGovernedMail({ to, subject, html, tier: 'BROADCAST' });
  return result.ok;
}

export default async function handler(req, res) {
  if (!(await guardRequest(req, res))) return;
  const admin = await requireAdmin(req);
  if (!admin.ok) {
    fail(res, admin.status, admin.error);
    return;
  }
  try {
    const body = req.body || {};
    if (req.method === 'POST' && body.op === 'count') {
      const rows = await recipientRows(body.segment || 'all', body.custom);
      res.status(200).json({ total: rows.length });
      return;
    }
    if (!RESEND_KEY) {
      fail(res, 500, 'Email is not configured');
      return;
    }
    const subject = String(body.subject || '').trim().slice(0, 180);
    const title = String(body.title || subject || 'SRLeague').slice(0, 120);
    const message = String(body.message || '').slice(0, 5000);
    const htmlFor = (name) =>
      renderEmail({
        title,
        subtitle: String(body.subtitle || '').slice(0, 160),
        bodyText: message,
        ctaLabel: String(body.ctaLabel || 'Open SRLeague').slice(0, 40),
        ctaUrl: String(body.ctaUrl || 'https://www.catalyst-smart-classroom.me/'),
        name,
      });

    if (req.method === 'GET') {
      const page = await aw(
        `/databases/${DB}/collections/mail_campaigns/documents?queries[]=${q({ method: 'orderDesc', attribute: '$createdAt' })}&queries[]=${q({ method: 'limit', values: [15] })}`
      );
      const budget = await broadcastRoom();
      res.status(200).json({
        budget,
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

    const listed = await recipientRows(body.segment || 'all', body.custom);
    const ranged = sliceRange(listed, body.rangeFrom, body.rangeTo);
    if (!ranged.rows.length) {
      fail(res, 400, 'That range has no email addresses.');
      return;
    }
    if (ranged.rows.length > SEND_CAP) {
      fail(res, 400, `One send can include ${SEND_CAP} addresses. This range has ${ranged.rows.length}. Narrow it, for example ${ranged.from}–${ranged.from + SEND_CAP - 1}.`);
      return;
    }
    const people = ranged.rows;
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
    res.status(200).json({
      ok: true,
      sent,
      failed,
      total: people.length,
      listTotal: ranged.total,
      from: ranged.from,
      to: ranged.to,
      campaignId: campaign.$id,
    });
  } catch (error) {
    console.error('admin-broadcast', error.detail || error.message);
    fail(res, 500, 'Broadcast failed');
  }
}
