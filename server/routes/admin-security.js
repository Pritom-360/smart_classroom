import { fail, requireAdmin } from '../lib/guard.js';
import { clearShieldCache, listLogs, readSettings, writeSettings } from '../lib/shield.js';

export default async function handler(req, res) {
  const admin = await requireAdmin(req);
  if (!admin.ok) {
    fail(res, admin.status, admin.error);
    return;
  }
  try {
    if (req.method === 'GET') {
      const [settings, logs] = await Promise.all([readSettings(), listLogs()]);
      res.status(200).json({ settings, ...logs });
      return;
    }
    if (req.method !== 'POST') {
      fail(res, 405, 'Method not allowed');
      return;
    }
    const current = await readSettings();
    const op = req.body?.op;
    if (op === 'lockdown') current.isLockdownEnabled = Boolean(req.body.enabled);
    else if (op === 'shield') current.isDataShieldEnabled = Boolean(req.body.enabled);
    else if (op === 'block') {
      const ip = String(req.body.ip || '').trim();
      if (!ip || ip === 'unknown') {
        fail(res, 400, 'IP required');
        return;
      }
      current.blockedIps = [...new Set([...current.blockedIps, ip])];
    } else if (op === 'unblock') {
      const ip = String(req.body.ip || '').trim();
      current.blockedIps = current.blockedIps.filter((item) => item !== ip);
    } else if (op === 'allow') {
      const ip = String(req.body.ip || '').trim();
      current.allowedIps = [...new Set([...current.allowedIps, ip])];
    } else {
      fail(res, 400, 'Unknown action');
      return;
    }
    const settings = await writeSettings(current);
    clearShieldCache();
    res.status(200).json({ ok: true, settings });
  } catch (error) {
    console.error('admin-security', error.detail || error.message);
    fail(res, 500, 'Security console failed');
  }
}
