import { fail, requireUser, rateLimit } from '../lib/guard.js';
import { aw, DB } from '../lib/guard.js';
import { guardRequest } from '../lib/shield.js';
import { findOne, listAll, parseJson } from '../lib/league.js';
import { identityFor, prefillValue } from '../lib/platform.js';
import { C, getSettings, listAll as listPortal, notifyOne, sendMail, upsertDoc } from '../lib/portal-data.js';

function parseFields(raw) {
  const value = Array.isArray(raw) ? raw : parseJson(raw, []);
  return Array.isArray(value) ? value : [];
}

export default async function handler(req, res) {
  if (!(await guardRequest(req, res))) return;
  const user = await requireUser(req);
  if (!user.ok) {
    fail(res, user.status, user.error);
    return;
  }
  if (!rateLimit(`qreg:${user.userId}`, 30, 10 * 60 * 1000)) {
    fail(res, 429, 'Too many requests');
    return;
  }

  try {
    const kind = String(req.method === 'GET' ? req.query?.kind : req.body?.kind || '');
    const id = String(req.method === 'GET' ? req.query?.id : req.body?.id || '');
    const identity = await identityFor(user);

    if (kind === 'workshop') {
      const workshops = await listPortal(C.workshops);
      const workshop = workshops.find((doc) => doc.$id === id);
      if (!workshop) {
        fail(res, 404, 'Workshop not found');
        return;
      }
      if (req.method === 'GET') {
        res.status(200).json({ identity, missing: [], ready: true, title: workshop.title });
        return;
      }
      const existing = await listPortal(C.regs, [
        { method: 'equal', attribute: 'email', values: [user.email] },
        { method: 'equal', attribute: 'workshopId', values: [id] },
      ]);
      if (!existing[0]) {
        await upsertDoc(C.regs, '', { email: user.email, workshopId: id, status: 'REGISTERED', reminderSent: false });
        const settings = await getSettings();
        await sendMail(user.email, `Registered: ${workshop.title}`, `<p>You are registered for ${workshop.title}.</p>`, { tier: 'EVENT' });
        await notifyOne(user.email, `Registered for ${workshop.title}`, '/workshops');
        if (settings.adminEmail) await sendMail(settings.adminEmail, `Workshop registration: ${workshop.title}`, `<p>${user.email} registered.</p>`, { tier: 'EVENT' });
      }
      res.status(200).json({ ok: true, already: Boolean(existing[0]), title: workshop.title });
      return;
    }

    if (kind === 'squad') {
      const squad = await aw(`/databases/${DB}/collections/squads/documents/${id}`).catch(() => null);
      if (!squad) {
        fail(res, 404, 'Squad not found');
        return;
      }
      if (req.method === 'GET') {
        res.status(200).json({ identity, missing: [], ready: true, title: squad.name });
        return;
      }
      const existing = (await listAll('squad_members').catch(() => [])).find((row) => row.squadId === id && row.userId === user.userId);
      if (!existing) {
        await upsertDoc('squad_members', '', {
          squadId: id,
          userId: user.userId,
          displayName: identity.name || 'Student',
          role: 'member',
          status: squad.visibility === 'open' ? 'active' : 'pending',
          createdAt: Date.now(),
        });
      }
      res.status(200).json({ ok: true, already: Boolean(existing), title: squad.name, status: existing?.status || (squad.visibility === 'open' ? 'active' : 'pending') });
      return;
    }

    if (kind === 'competition') {
      const comp = await aw(`/databases/${DB}/collections/competitions/documents/${id}`).catch(() => null);
      if (!comp) {
        fail(res, 404, 'Competition not found');
        return;
      }
      const fields = parseFields(comp.customFields);
      const filled = {};
      const missing = [];
      for (const field of fields) {
        const value = prefillValue(field, identity);
        if (value) filled[field.id] = value;
        else if (field.required !== false) missing.push({ id: field.id, label: field.label, type: field.type || 'text', options: field.options || [] });
      }
      if (comp.type === 'team') missing.unshift({ id: 'teamName', label: 'Team name', type: 'text' });
      if (req.method === 'GET') {
        const existing = (await listAll('registrations').catch(() => [])).find((row) => row.competitionId === id && row.userId === user.userId);
        res.status(200).json({ identity, filled, missing, ready: missing.length === 0, registered: Boolean(existing), title: comp.title });
        return;
      }
      const extra = req.body?.fields || {};
      const teamName = String(req.body?.teamName || extra.teamName || '').trim();
      if (comp.type === 'team' && !teamName) {
        fail(res, 400, 'Team name is required');
        return;
      }
      const form = { ...filled, ...extra, fullName: identity.name, email: identity.email };
      for (const field of fields) {
        if (field.required !== false && !String(form[field.id] || '').trim() && field.type !== 'file') {
          fail(res, 400, `${field.label || 'A required field'} is still needed`);
          return;
        }
      }
      const existing = (await listAll('registrations').catch(() => [])).find((row) => row.competitionId === id && row.userId === user.userId);
      if (existing) {
        res.status(200).json({ ok: true, already: true, title: comp.title });
        return;
      }
      await upsertDoc('registrations', '', {
        userId: user.userId,
        competitionId: id,
        teamName: teamName || '',
        formData: JSON.stringify(form).slice(0, 8000),
        status: 'registered',
      });
      await notifyOne(user.email, `Registered for ${comp.title}`, '/dashboard');
      await sendMail(user.email, `Registered: ${comp.title}`, `<p>You are registered for ${comp.title}.</p>`, { tier: 'EVENT' });
      res.status(200).json({ ok: true, title: comp.title });
      return;
    }

    fail(res, 400, 'Unknown registration type');
  } catch (error) {
    fail(res, error.status || 500, error.message || 'Registration failed');
  }
}
