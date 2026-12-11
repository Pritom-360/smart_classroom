import { cronAuthorized, fail } from '../_lib/guard.js';
import { guardRequest } from '../_lib/shield.js';
import { C, getSettings, listAll, sendMail } from '../_lib/portal-data.js';
import { aw, DB } from '../_lib/guard.js';

export default async function handler(req, res) {
  if (!(await guardRequest(req, res))) return;
  if (req.method !== 'GET' && req.method !== 'POST') {
    fail(res, 405, 'Method not allowed');
    return;
  }
  if (!cronAuthorized(req)) {
    fail(res, 401, 'Unauthorized');
    return;
  }
  try {
    const now = Date.now();
    const workshops = await listAll(C.workshops);
    const due = workshops.filter((doc) => {
      if (doc.status !== 'active') return false;
      const start = Date.parse(doc.workshopDate);
      const delta = start - now;
      return delta >= 30 * 60 * 1000 && delta <= 35 * 60 * 1000;
    });
    let sent = 0;
    const settings = await getSettings();
    for (const workshop of due) {
      const regs = await listAll(C.regs, [{ method: 'equal', attribute: 'workshopId', values: [workshop.$id] }]);
      for (const reg of regs) {
        if (reg.reminderSent || !reg.email) continue;
        const ok = await sendMail(
          reg.email,
          `Starting soon: ${workshop.title}`,
          `<p>${workshop.title} starts in about 30 minutes.</p><p><a href="${workshop.meetingLink || ''}">Join</a></p><p>${settings.brandName}</p>`
        );
        if (ok) {
          await aw(`/databases/${DB}/collections/${C.regs}/documents/${reg.$id}`, {
            method: 'PATCH',
            body: { data: { reminderSent: true } },
          });
          sent += 1;
        }
      }
    }
    res.status(200).json({ ok: true, sent, workshops: due.length });
  } catch (error) {
    console.error('workshop-reminders', error.detail || error.message);
    fail(res, 500, 'Reminder job failed');
  }
}
