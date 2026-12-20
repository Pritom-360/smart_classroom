/**
 * Additive Study OS schema. Creates missing collections and attributes only.
 * Never deletes collections, documents, or existing attributes.
 *
 * Run from the repo root:
 *   node scripts/setup-study-os.js
 */
const fs = require('fs');
const path = require('path');

function loadEnv(file) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^([^#=\s]+)\s*=\s*(.*)$/);
    if (!match) continue;
    let value = match[2].trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (!process.env[match[1]]) process.env[match[1]] = value;
  }
}

loadEnv(path.join(__dirname, '.env'));
loadEnv(path.join(__dirname, '..', '.env'));

const ENDPOINT = process.env.APPWRITE_ENDPOINT || 'https://sgp.cloud.appwrite.io/v1';
const PROJECT = process.env.APPWRITE_PROJECT_ID;
const KEY = process.env.APPWRITE_API_KEY;
const DB = process.env.APPWRITE_DATABASE_ID || 'notelab';
const PERMS = [
  'read("label:admin")',
  'create("label:admin")',
  'update("label:admin")',
  'delete("label:admin")',
];

if (!PROJECT || !KEY) {
  console.error('Missing APPWRITE_PROJECT_ID or APPWRITE_API_KEY in scripts/.env');
  process.exit(1);
}

async function aw(urlPath, { method = 'GET', body } = {}) {
  const res = await fetch(`${ENDPOINT}${urlPath}`, {
    method,
    headers: {
      'X-Appwrite-Project': PROJECT,
      'X-Appwrite-Key': KEY,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.message || `${res.status}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

async function ignoreExists(fn) {
  try {
    return await fn();
  } catch (error) {
    if (error.status === 409) return null;
    throw error;
  }
}

const COLLECTIONS = {
  study_plans: [
    ['userId', 'string', 64, true],
    ['userEmail', 'string', 255, true],
    ['intakeJson', 'string', 4000, false],
    ['planJson', 'string', 20000, false],
    ['tasksJson', 'string', 30000, false],
    ['streak', 'integer', null, false],
    ['lastStudyDate', 'string', 16, false],
    ['updatedAt', 'integer', null, false],
  ],
  user_ai_memory: [
    ['userId', 'string', 64, true],
    ['userEmail', 'string', 255, true],
    ['memoryJson', 'string', 4000, false],
    ['chatJson', 'string', 6000, false],
    ['updatedAt', 'integer', null, false],
  ],
  ai_usage_daily: [
    ['day', 'string', 16, true],
    ['scope', 'string', 80, true],
    ['calls', 'integer', null, false],
    ['tokens', 'integer', null, false],
  ],
};

const EXTRA_ATTRS = {
  digest_prefs: [
    ['cadence', 'string', 16, false],
    ['lastDigestSentAt', 'integer', null, false],
    ['language', 'string', 8, false],
    ['unsubToken', 'string', 64, false],
  ],
  mentor_settings: [
    ['planChatDailyLimit', 'integer', null, false],
    ['planAuditDailyLimit', 'integer', null, false],
    ['globalDailyAiBudget', 'integer', null, false],
    ['digestDailyCap', 'integer', null, false],
    ['digestEnabled', 'boolean', null, false],
  ],
  learner_goals: [
    ['planJson', 'string', 20000, false],
  ],
};

async function ensureCollection(id) {
  await ignoreExists(() =>
    aw(`/databases/${DB}/collections`, {
      method: 'POST',
      body: { collectionId: id, name: id, permissions: PERMS, documentSecurity: true, enabled: true },
    })
  );
}

async function ensureAttr(collectionId, [key, type, size, required]) {
  const col = await aw(`/databases/${DB}/collections/${collectionId}`);
  const have = new Set((col.attributes || []).map((attr) => attr.key));
  if (have.has(key)) return false;
  const body = { key, required: Boolean(required), array: false };
  if (type === 'string') body.size = size;
  await ignoreExists(() =>
    aw(`/databases/${DB}/collections/${collectionId}/attributes/${type}`, { method: 'POST', body })
  );
  return true;
}

async function waitReady(collectionId) {
  for (let i = 0; i < 30; i++) {
    const col = await aw(`/databases/${DB}/collections/${collectionId}`);
    const pending = (col.attributes || []).filter((attr) => attr.status && attr.status !== 'available');
    if (!pending.length) return;
    await new Promise((resolve) => setTimeout(resolve, 800));
  }
}

async function ensureIndex(collectionId, key, type, attributes) {
  await ignoreExists(() =>
    aw(`/databases/${DB}/collections/${collectionId}/indexes`, {
      method: 'POST',
      body: { key, type, attributes },
    })
  );
}

async function main() {
  for (const [id, attrs] of Object.entries(COLLECTIONS)) {
    await ensureCollection(id);
    for (const attr of attrs) await ensureAttr(id, attr);
    await waitReady(id);
    console.log('ready', id);
  }

  await ensureIndex('study_plans', 'user_unique', 'unique', ['userId']);
  await ensureIndex('user_ai_memory', 'user_unique', 'unique', ['userId']);
  await ensureIndex('ai_usage_daily', 'day_scope', 'unique', ['day', 'scope']);

  for (const [id, attrs] of Object.entries(EXTRA_ATTRS)) {
    try {
      await aw(`/databases/${DB}/collections/${id}`);
    } catch {
      console.log('skip missing collection', id);
      continue;
    }
    for (const attr of attrs) await ensureAttr(id, attr);
    await waitReady(id);
    console.log('attrs', id);
  }

  console.log('Study OS schema is ready. Existing documents were left unchanged.');
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
