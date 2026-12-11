import { fail } from './_lib/guard.js';
import { guardRequest } from './_lib/shield.js';
import { C, listAll } from './_lib/portal-data.js';

export default async function handler(req, res) {
  if (!(await guardRequest(req, res))) return;
  if (req.method !== 'GET') {
    fail(res, 405, 'Method not allowed');
    return;
  }
  try {
    const now = Date.now();
    const docs = await listAll(C.announcements);
    const active = docs
      .filter((doc) => doc.status === 'active' && Date.parse(doc.startDate) <= now && now <= Date.parse(doc.endDate))
      .sort((a, b) => String(b.$createdAt).localeCompare(String(a.$createdAt)))[0];
    res.status(200).json({
      announcement: active
        ? {
            id: active.$id,
            title: active.title,
            message: active.message,
            imageUrl: active.imageUrl || '',
            actionUrl: active.actionUrl || '',
          }
        : null,
    });
  } catch (error) {
    console.error('announcements', error.detail || error.message);
    fail(res, 500, 'Could not load announcements');
  }
}
