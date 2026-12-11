import { fail, requireUser, rateLimit } from './_lib/guard.js';
import { guardRequest } from './_lib/shield.js';
import { C, getSettings, listAll, publicWorkshop, sendMail, upsertDoc } from './_lib/portal-data.js';

export default async function handler(req, res) {
  if (!(await guardRequest(req, res))) return;
  try {
    if (req.method === 'GET') {
      const docs = await listAll(C.workshops);
      const workshops = docs.map(publicWorkshop).sort((a, b) => String(a.workshopDate).localeCompare(String(b.workshopDate)));
      res.status(200).json({ workshops });
      return;
    }
    if (req.method !== 'POST') {
      fail(res, 405, 'Method not allowed');
      return;
    }
    const user = await requireUser(req);
    if (!user.ok) {
      fail(res, user.status, user.error);
      return;
    }
    if (!rateLimit(`ws:${user.userId}`, 30, 10 * 60 * 1000)) {
      fail(res, 429, 'Too many requests');
      return;
    }
    const workshopId = String(req.body?.workshopId || '');
    const docs = await listAll(C.workshops);
    const workshop = docs.find((doc) => doc.$id === workshopId);
    if (!workshop) {
      fail(res, 404, 'Workshop not found');
      return;
    }
    const existing = await listAll(C.regs, [
      { method: 'equal', attribute: 'email', values: [user.email] },
      { method: 'equal', attribute: 'workshopId', values: [workshopId] },
    ]);
    if (!existing[0]) {
      await upsertDoc(C.regs, '', {
        email: user.email,
        workshopId,
        status: 'REGISTERED',
        reminderSent: false,
      });
      const settings = await getSettings();
      await sendMail(
        user.email,
        `Registered: ${workshop.title}`,
        `<p>You are registered for ${workshop.title}.</p><p>${settings.brandName}</p>`,
        settings.adminEmail
      );
      if (settings.adminEmail) {
        await sendMail(settings.adminEmail, `Workshop registration: ${workshop.title}`, `<p>${user.email} registered.</p>`);
      }
    }
    res.status(200).json({
      ok: true,
      meetingLink: workshop.status === 'active' ? workshop.meetingLink || '' : '',
      recordingUrl: workshop.status === 'archived' ? workshop.recordingUrl || '' : '',
      title: workshop.title,
    });
  } catch (error) {
    console.error('workshops', error.detail || error.message);
    fail(res, 500, 'Workshop request failed');
  }
}
