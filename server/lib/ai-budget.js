import { aw, DB, q } from './guard.js';

const COL = 'ai_usage_daily';

function today() {
  return new Date().toISOString().slice(0, 10);
}

async function readScope(day, scope) {
  try {
    const page = await aw(
      `/databases/${DB}/collections/${COL}/documents?` +
        `queries[]=${q({ method: 'equal', attribute: 'day', values: [day] })}&` +
        `queries[]=${q({ method: 'equal', attribute: 'scope', values: [scope] })}&` +
        `queries[]=${q({ method: 'limit', values: [1] })}`
    );
    return page.documents?.[0] || null;
  } catch {
    return null;
  }
}

export async function usageToday(scope) {
  const row = await readScope(today(), scope);
  return { calls: Number(row?.calls || 0), tokens: Number(row?.tokens || 0), id: row?.$id || '' };
}

export async function reserveUsage(scope, cap) {
  const used = await usageToday(scope);
  if (used.calls >= cap) return false;
  await bumpUsage(scope, 0);
  return true;
}

export async function addTokens(scope, tokens = 0) {
  const day = today();
  const row = await readScope(day, scope);
  if (!row) return bumpUsage(scope, tokens);
  try {
    await aw(`/databases/${DB}/collections/${COL}/documents/${row.$id}`, {
      method: 'PATCH',
      body: { data: { tokens: Number(row.tokens || 0) + Math.max(0, Number(tokens) || 0) } },
    });
  } catch {
    /* optional */
  }
}

export async function bumpUsage(scope, tokens = 0) {
  const day = today();
  const row = await readScope(day, scope);
  const data = {
    day,
    scope: String(scope).slice(0, 80),
    calls: Number(row?.calls || 0) + 1,
    tokens: Number(row?.tokens || 0) + Math.max(0, Number(tokens) || 0),
  };
  try {
    if (row) {
      await aw(`/databases/${DB}/collections/${COL}/documents/${row.$id}`, { method: 'PATCH', body: { data } });
    } else {
      await aw(`/databases/${DB}/collections/${COL}/documents`, {
        method: 'POST',
        body: {
          documentId: 'unique()',
          data,
          permissions: ['read("label:admin")', 'update("label:admin")', 'delete("label:admin")'],
        },
      });
    }
  } catch {
    /* collection may not exist yet */
  }
  return data;
}

export async function mentorLimits() {
  const defaults = {
    planChatDailyLimit: 5,
    planAuditDailyLimit: 1,
    globalDailyAiBudget: 85,
    digestDailyCap: 65,
    digestEnabled: false,
    leagueMatchDailyLimit: 3,
  };
  try {
    const doc = await aw(`/databases/${DB}/collections/mentor_settings/documents/default`);
    return {
      planChatDailyLimit: Math.min(12, Math.max(1, Number(doc.planChatDailyLimit || defaults.planChatDailyLimit))),
      planAuditDailyLimit: Math.min(3, Math.max(1, Number(doc.planAuditDailyLimit || defaults.planAuditDailyLimit))),
      globalDailyAiBudget: Math.min(95, Math.max(10, Number(doc.globalDailyAiBudget || defaults.globalDailyAiBudget))),
      digestDailyCap: Math.min(65, Math.max(1, Number(doc.digestDailyCap || defaults.digestDailyCap))),
      digestEnabled: Boolean(doc.digestEnabled),
      leagueMatchDailyLimit: Math.min(6, Math.max(1, Number(doc.leagueMatchDailyLimit || 3))),
    };
  } catch {
    return defaults;
  }
}
