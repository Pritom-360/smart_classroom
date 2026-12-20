import { fail, requireAdmin } from '../lib/guard.js';
import { aw, DB } from '../lib/guard.js';
import { guardRequest } from '../lib/shield.js';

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
        planChatDailyLimit: Number(doc?.planChatDailyLimit || 5),
        planAuditDailyLimit: Number(doc?.planAuditDailyLimit || 1),
        globalDailyAiBudget: Number(doc?.globalDailyAiBudget || 85),
        digestDailyCap: Number(doc?.digestDailyCap || 65),
        digestEnabled: Boolean(doc?.digestEnabled),
        leagueMatchDailyLimit: Number(doc?.leagueMatchDailyLimit || 3),
        profileNudgeEnabled: Boolean(doc?.profileNudgeEnabled),
        mailDailyCeiling: Number(doc?.mailDailyCeiling || 98),
      });
      return;
    }
    if (req.method !== 'POST') {
      fail(res, 405, 'Method not allowed');
      return;
    }
    const existing = await read();
    const data = {
      enabled: req.body?.enabled !== false,
      mentorName: String(req.body?.mentorName || 'EMO').slice(0, 24),
      welcome: String(req.body?.welcome || '').slice(0, 400),
      dailyLimit: Math.min(40, Math.max(5, Number(req.body?.dailyLimit || 20))),
      contextLimit: Math.min(8, Math.max(2, Number(req.body?.contextLimit || 6))),
      planChatDailyLimit: Math.min(12, Math.max(1, Number(req.body?.planChatDailyLimit || 5))),
      planAuditDailyLimit: Math.min(3, Math.max(1, Number(req.body?.planAuditDailyLimit || 1))),
      globalDailyAiBudget: Math.min(95, Math.max(10, Number(req.body?.globalDailyAiBudget || 85))),
      digestDailyCap: Math.min(65, Math.max(1, Number(req.body?.digestDailyCap || 65))),
      digestEnabled: req.body?.digestEnabled == null ? Boolean(existing?.digestEnabled) : Boolean(req.body.digestEnabled),
      leagueMatchDailyLimit: Math.min(6, Math.max(1, Number(req.body?.leagueMatchDailyLimit || 3))),
      profileNudgeEnabled: req.body?.profileNudgeEnabled == null ? Boolean(existing?.profileNudgeEnabled) : Boolean(req.body.profileNudgeEnabled),
      mailDailyCeiling: Math.min(98, Math.max(40, Number(req.body?.mailDailyCeiling || 98))),
    };
    const core = {
      enabled: data.enabled,
      mentorName: data.mentorName,
      welcome: data.welcome,
      dailyLimit: data.dailyLimit,
      contextLimit: data.contextLimit,
    };
    const write = async (payload) => {
      if (existing) {
        await aw(`/databases/${DB}/collections/mentor_settings/documents/default`, {
          method: 'PATCH',
          body: { data: payload },
        });
      } else {
        await aw(`/databases/${DB}/collections/mentor_settings/documents`, {
          method: 'POST',
          body: {
            documentId: 'default',
            data: payload,
            permissions: ['read("label:admin")', 'update("label:admin")', 'delete("label:admin")'],
          },
        });
      }
    };
    try {
      await write(data);
    } catch {
      await write(core);
    }
    res.status(200).json({ ok: true, ...data });
  } catch (error) {
    console.error('admin-mentor', error.detail || error.message);
    fail(res, 500, 'Could not save mentor settings');
  }
}
