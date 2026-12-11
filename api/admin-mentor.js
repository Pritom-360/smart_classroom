import { fail, requireAdmin } from './_lib/guard.js';
import { aw, DB } from './_lib/guard.js';
import { guardRequest } from './_lib/shield.js';

async function read() {
  try {
    return await aw(`/databases/${DB}/collections/mentor_settings/documents/default`);
  } catch {
    return null;
  }
}

export default async function handler(req, res) {
  if (!(await guardRequest(req, res))) return;
  const admin = await requireAdmin(req);
  if (!admin.ok) {
    fail(res, admin.status, admin.error);
    return;
  }
  try {
    if (req.method === 'GET') {
      const doc = await read();
      res.status(200).json({
        enabled: doc ? doc.enabled !== false : true,
        mentorName: doc?.mentorName || 'EMO',
        welcome: doc?.welcome || '',
        dailyLimit: Number(doc?.dailyLimit || 20),
        contextLimit: Number(doc?.contextLimit || 6),
      });
      return;
    }
    if (req.method !== 'POST') {
      fail(res, 405, 'Method not allowed');
      return;
    }
    const data = {
      enabled: req.body?.enabled !== false,
      mentorName: String(req.body?.mentorName || 'EMO').slice(0, 24),
      welcome: String(req.body?.welcome || '').slice(0, 400),
      dailyLimit: Math.min(40, Math.max(5, Number(req.body?.dailyLimit || 20))),
      contextLimit: Math.min(8, Math.max(2, Number(req.body?.contextLimit || 6))),
    };
    const existing = await read();
    if (existing) {
      await aw(`/databases/${DB}/collections/mentor_settings/documents/default`, {
        method: 'PATCH',
        body: { data },
      });
    } else {
      await aw(`/databases/${DB}/collections/mentor_settings/documents`, {
        method: 'POST',
        body: {
          documentId: 'default',
          data,
          permissions: ['read("label:admin")', 'update("label:admin")', 'delete("label:admin")'],
        },
      });
    }
    res.status(200).json({ ok: true, ...data });
  } catch (error) {
    console.error('admin-mentor', error.detail || error.message);
    fail(res, 500, 'Could not save mentor settings');
  }
}
