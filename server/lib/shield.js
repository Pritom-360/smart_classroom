import { clientIp, cronAuthorized, requireAdmin } from './guard.js';
import { aw, DB, q } from './guard.js';
import { clientIpFrom, decideAction, inspectInput, snippet } from '../../lib/security/waf.js';

const SETTINGS_ID = 'default';
const EMPTY = {
  isLockdownEnabled: false,
  isDataShieldEnabled: true,
  blockedIps: [],
  allowedIps: [],
};

let cache = { at: 0, settings: EMPTY };

function parseList(value) {
  if (Array.isArray(value)) return value.map((item) => String(item).trim()).filter(Boolean);
  try {
    const parsed = JSON.parse(value || '[]');
    return Array.isArray(parsed) ? parsed.map((item) => String(item).trim()).filter(Boolean) : [];
  } catch {
    return String(value || '').split(',').map((item) => item.trim()).filter(Boolean);
  }
}

export function clearShieldCache() {
  cache.at = 0;
}

export async function readSettings() {
  if (Date.now() - cache.at < 5000) return cache.settings;
  try {
    const doc = await aw(`/databases/${DB}/collections/security_settings/documents/${SETTINGS_ID}`);
    cache = {
      at: Date.now(),
      settings: {
        isLockdownEnabled: Boolean(doc.isLockdownEnabled),
        isDataShieldEnabled: doc.isDataShieldEnabled !== false,
        blockedIps: parseList(doc.blockedIps),
        allowedIps: parseList(doc.allowedIps),
      },
    };
  } catch {
    cache = { at: Date.now(), settings: cache.settings || EMPTY };
  }
  return cache.settings;
}

export async function writeSettings(next) {
  const data = {
    isLockdownEnabled: Boolean(next.isLockdownEnabled),
    isDataShieldEnabled: next.isDataShieldEnabled !== false,
    blockedIps: JSON.stringify(parseList(next.blockedIps)).slice(0, 7900),
    allowedIps: JSON.stringify(parseList(next.allowedIps)).slice(0, 7900),
  };
  try {
    await aw(`/databases/${DB}/collections/security_settings/documents/${SETTINGS_ID}`, {
      method: 'PATCH',
      body: { data },
    });
  } catch {
    await aw(`/databases/${DB}/collections/security_settings/documents`, {
      method: 'POST',
      body: {
        documentId: SETTINGS_ID,
        data,
        permissions: ['read("label:admin")', 'update("label:admin")', 'delete("label:admin")'],
      },
    });
  }
  clearShieldCache();
  return readSettings();
}

async function writeLog(entry) {
  await aw(`/databases/${DB}/collections/security_logs/documents`, {
    method: 'POST',
    body: {
      documentId: 'unique()',
      data: {
        ipAddress: snippet(entry.ip).slice(0, 64),
        userAgent: snippet(entry.userAgent).slice(0, 380),
        threatType: entry.threatType || 'unknown',
        severity: entry.severity || 'LOW',
        targetUrl: snippet(entry.targetUrl).slice(0, 480),
        payloadSnippet: snippet(entry.payloadSnippet).slice(0, 180),
        actionTaken: entry.actionTaken || 'LOGGED',
      },
      permissions: ['read("label:admin")'],
    },
  }).catch(() => null);
}

const HTML_ROUTES = ['/api/admin-broadcast', '/api/admin-portal', '/api/admin-resources', '/api/admin-users', '/api/admin-overview', '/api/mail-send', '/api/mail-digest', '/api/seo', '/api/personalize', '/api/mentor', '/api/admin-mentor', '/api/contact', '/api/study-plan', '/api/daily-digest', '/api/cron/daily-digest', '/api/league', '/api/league-match', '/api/onboarding', '/api/admin-league', '/api/gigs', '/api/admin-platform'];

export async function guardRequest(req, res) {
  const ip = clientIp(req) || clientIpFrom(req.headers || {});
  const url = req.url || '';
  const path = url.split('?')[0];
  const settings = await readSettings();
  const skipBody = HTML_ROUTES.some((route) => path.startsWith(route));
  const findings = inspectInput({
    ip,
    url,
    userAgent: req.headers['user-agent'] || '',
    body: skipBody ? '' : JSON.stringify(req.body || {}),
  });
  let lockdown = false;
  if (settings.isLockdownEnabled && !settings.allowedIps.includes(ip) && !cronAuthorized(req)) {
    const admin = await requireAdmin(req);
    lockdown = !admin.ok;
  }
  const decision = decideAction(findings, {
    blocked: settings.blockedIps.includes(ip),
    lockdown,
    dataShield: settings.isDataShieldEnabled,
  });
  if (!decision.threatType && decision.action === 'LOGGED') return true;
  await writeLog({
    ip,
    userAgent: req.headers['user-agent'] || '',
    threatType: decision.threatType,
    severity: decision.severity,
    targetUrl: path,
    payloadSnippet: skipBody ? '' : JSON.stringify(req.body || {}),
    actionTaken: decision.action,
  });
  if (decision.action === 'BLOCKED') {
    res.status(403).json({ error: 'Request blocked by NoteLab security' });
    return false;
  }
  return true;
}

export async function listLogs() {
  const page = await aw(
    `/databases/${DB}/collections/security_logs/documents?` +
      `queries[]=${q({ method: 'orderDesc', attribute: '$createdAt' })}&` +
      `queries[]=${q({ method: 'limit', values: [40] })}`
  );
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const docs = page.documents || [];
  return {
    logs: docs.map((doc) => ({
      id: doc.$id,
      ipAddress: doc.ipAddress,
      userAgent: doc.userAgent,
      threatType: doc.threatType,
      severity: doc.severity,
      targetUrl: doc.targetUrl,
      payloadSnippet: doc.payloadSnippet,
      actionTaken: doc.actionTaken,
      createdAt: doc.$createdAt,
    })),
    today: docs.filter((doc) => Date.parse(doc.$createdAt) >= start.getTime()).length,
  };
}
