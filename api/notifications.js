import { fail, requireUser } from './_lib/guard.js';
import { guardRequest } from './_lib/shield.js';
import { C, listAll, removeDoc } from './_lib/portal-data.js';
import { aw, DB } from './_lib/guard.js';

export default async function handler(req, res) {
  if (!(await guardRequest(req, res))) return;
  const user = await requireUser(req);
  if (!user.ok) {
    fail(res, user.status, user.error);
    return;
  }
  try {
    const mine = async () =>
      (await listAll(C.notifications, [{ method: 'equal', attribute: 'userEmail', values: [user.email] }])).sort((a, b) =>
        String(b.$createdAt).localeCompare(String(a.$createdAt))
      );

    if (req.method === 'GET') {
      const docs = await mine();
      res.status(200).json({
        notifications: docs.slice(0, 30).map((doc) => ({
          id: doc.$id,
          message: doc.message,
          link: doc.link || '',
          isRead: Boolean(doc.isRead),
          createdAt: doc.$createdAt,
        })),
      });
      return;
    }
    if (req.method !== 'POST') {
      fail(res, 405, 'Method not allowed');
      return;
    }
    const docs = await mine();
    if (req.body?.op === 'clear') {
      for (const doc of docs) await removeDoc(C.notifications, doc.$id);
      res.status(200).json({ ok: true });
      return;
    }
    const ids =
      req.body?.op === 'read-all' ? docs.filter((doc) => !doc.isRead).map((doc) => doc.$id) : [String(req.body?.id || '')];
    for (const id of ids.filter(Boolean)) {
      const doc = docs.find((row) => row.$id === id);
      if (!doc) continue;
      await aw(`/databases/${DB}/collections/${C.notifications}/documents/${id}`, {
        method: 'PATCH',
        body: { data: { isRead: true } },
      });
    }
    res.status(200).json({ ok: true });
  } catch (error) {
    console.error('notifications', error.detail || error.message);
    fail(res, 500, 'Notifications failed');
  }
}
