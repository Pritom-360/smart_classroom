/**
 * Weekly digest. Requires Authorization: Bearer $DIGEST_CRON_SECRET
 * (at least 16 characters) or an admin Appwrite JWT.
 */
const ENDPOINT = process.env.APPWRITE_ENDPOINT || 'https://sgp.cloud.appwrite.io/v1';
const PROJECT = process.env.APPWRITE_PROJECT_ID || '6b1be164000c1e461f95';
const KEY = process.env.APPWRITE_API_KEY;
const DB = process.env.APPWRITE_DATABASE_ID || 'notelab';
const RESEND_KEY = process.env.RESEND_API_KEY;
const RESEND_FROM = process.env.RESEND_FROM || 'NoteLab <onboarding@resend.dev>';
async function aw(path, { method = 'GET', body } = {}) {
  const res = await fetch(`${ENDPOINT}${path}`, {
    method,
    headers: {
      'X-Appwrite-Project': PROJECT,
      'X-Appwrite-Key': KEY,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || `Appwrite ${res.status}`);
  return data;
}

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

function weekAgoIso() {
  const d = new Date();
  d.setDate(d.getDate() - 7);
  return d.toISOString();
}

export default async function handler(req, res) {
  const { guardRequest } = await import('../lib/shield.js');
  if (!(await guardRequest(req, res))) return;
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const { cronAuthorized, requireAdmin } = await import('../lib/guard.js');
  const allowed = cronAuthorized(req) || (await requireAdmin(req)).ok;
  if (!allowed) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  if (!KEY || !RESEND_KEY) {
    res.status(500).json({ error: 'Mail digest is not configured' });
    return;
  }

  try {
    const since = weekAgoIso();
    const [courses, comps, sims] = await Promise.all([
      listAll('courses'),
      listAll('competitions'),
      listAll('simulators'),
    ]);

    const newCourses = courses.filter((c) => c.$createdAt >= since && c.published !== false);
    const newComps = comps.filter((c) => c.$createdAt >= since);
    const newSims = sims.filter((s) => s.$createdAt >= since);

    if (!newCourses.length && !newComps.length && !newSims.length) {
      res.status(200).json({ success: true, sent: 0, reason: 'nothing_new' });
      return;
    }

    const lines = ['<h1>NoteLab this week</h1>'];
    if (newCourses.length) {
      lines.push('<h2>New courses</h2><ul>');
      newCourses.forEach((c) =>
        lines.push(`<li>${c.courseCode}: ${c.title}</li>`)
      );
      lines.push('</ul>');
    }
    if (newSims.length) {
      lines.push('<h2>New labs</h2><ul>');
      newSims.forEach((s) => lines.push(`<li>${s.title || s.name || s.$id}</li>`));
      lines.push('</ul>');
    }
    if (newComps.length) {
      lines.push('<h2>Competitions</h2><ul>');
      newComps.forEach((c) => lines.push(`<li>${c.title}</li>`));
      lines.push('</ul>');
    }
    lines.push(
      '<p><a href="https://www.catalyst-smart-classroom.me/">Open NoteLab</a></p>'
    );

    const bodyHtml = lines.join('\n');
    const profiles = await listAll('profiles');
    const prefs = await listAll('digest_prefs');
    const optedOut = new Set(
      prefs.filter((p) => p.weeklyDigest === false).map((p) => (p.email || '').toLowerCase())
    );
    const recipients = [
      ...new Set(
        profiles
          .map((p) => (p.email || '').toLowerCase())
          .filter((e) => e && !optedOut.has(e))
      ),
    ];

    let sent = 0;
    for (const to of recipients) {
      const mailRes = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${RESEND_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: RESEND_FROM,
          to: [to],
          subject: 'NoteLab weekly digest',
          html: bodyHtml,
        }),
      });
      if (mailRes.ok) sent += 1;
      await aw(`/databases/${DB}/collections/mail_logs/documents`, {
        method: 'POST',
        body: {
          documentId: 'unique()',
          data: {
            campaignId: '',
            toEmail: to,
            subject: 'NoteLab weekly digest',
            status: mailRes.ok ? 'sent' : 'failed',
            error: mailRes.ok ? '' : (await mailRes.text()).slice(0, 1900),
            kind: 'digest',
          },
          permissions: ['read("label:admin")'],
        },
      }).catch(() => null);
    }

    res.status(200).json({ success: true, sent, total: recipients.length });
  } catch (e) {
    console.error('mail-digest', e.detail || e.message);
    res.status(500).json({ error: 'Digest failed' });
  }
}
