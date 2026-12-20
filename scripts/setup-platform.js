/**
 * Additive platform schema for Gigs, Pro Pass, verification, and billing.
 * Creates missing collections and attributes only. Never deletes documents.
 *
 *   node scripts/setup-platform.js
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

const ADMIN = [
  'read("label:admin")',
  'create("label:admin")',
  'update("label:admin")',
  'delete("label:admin")',
];

if (!PROJECT || !KEY) {
  console.error('Missing APPWRITE_PROJECT_ID or APPWRITE_API_KEY');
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
  member_entitlements: {
    attrs: [
      ['userId', 'string', 64, true],
      ['verifiedStudent', 'boolean', null, false],
      ['verifyMethod', 'string', 24, false],
      ['proUntil', 'integer', null, false],
      ['proPlan', 'string', 24, false],
      ['proposalMonth', 'string', 8, false],
      ['freeUsed', 'integer', null, false],
      ['paidCredits', 'integer', null, false],
      ['proCredits', 'integer', null, false],
      ['trustScore', 'integer', null, false],
      ['gigsCompleted', 'integer', null, false],
      ['gigsOnTime', 'integer', null, false],
      ['ratingSum', 'integer', null, false],
      ['ratingCount', 'integer', null, false],
      ['warningCount', 'integer', null, false],
      ['suspended', 'boolean', null, false],
      ['updatedAt', 'integer', null, false],
    ],
  },
  student_verifications: {
    attrs: [
      ['userId', 'string', 64, true],
      ['email', 'string', 255, false],
      ['method', 'string', 24, true],
      ['note', 'string', 400, false],
      ['status', 'string', 16, true],
      ['createdAt', 'integer', null, false],
      ['reviewedAt', 'integer', null, false],
    ],
  },
  billing_settings: {
    attrs: [
      ['proMonthPrice', 'integer', null, false],
      ['proSemesterPrice', 'integer', null, false],
      ['creditPackPrice', 'integer', null, false],
      ['creditPackSize', 'integer', null, false],
      ['boostPrice', 'integer', null, false],
      ['freeProposals', 'integer', null, false],
      ['proProposalCredits', 'integer', null, false],
    ],
  },
  billing_orders: {
    attrs: [
      ['userId', 'string', 64, true],
      ['email', 'string', 255, false],
      ['name', 'string', 120, false],
      ['phone', 'string', 32, false],
      ['kind', 'string', 24, true],
      ['sku', 'string', 40, false],
      ['amount', 'integer', null, false],
      ['transactionId', 'string', 40, false],
      ['status', 'string', 16, true],
      ['gigId', 'string', 64, false],
      ['createdAt', 'integer', null, false],
    ],
  },
  gigs: {
    attrs: [
      ['posterId', 'string', 64, true],
      ['posterName', 'string', 80, false],
      ['title', 'string', 140, true],
      ['category', 'string', 40, true],
      ['scope', 'string', 2000, true],
      ['budgetType', 'string', 16, true],
      ['budget', 'integer', null, false],
      ['deadline', 'string', 40, false],
      ['urgency', 'string', 16, true],
      ['skills', 'string', 240, false],
      ['referenceUrl', 'string', 500, false],
      ['status', 'string', 16, true],
      ['boostedUntil', 'integer', null, false],
      ['applicantCount', 'integer', null, false],
      ['hiredUserId', 'string', 64, false],
      ['createdAt', 'integer', null, false],
    ],
  },
  gig_applications: {
    attrs: [
      ['gigId', 'string', 64, true],
      ['userId', 'string', 64, true],
      ['displayName', 'string', 80, false],
      ['pitch', 'string', 600, true],
      ['turnaround', 'string', 80, false],
      ['portfolioUrl', 'string', 500, false],
      ['status', 'string', 16, true],
      ['createdAt', 'integer', null, false],
    ],
  },
  gig_messages: {
    attrs: [
      ['gigId', 'string', 64, true],
      ['userId', 'string', 64, true],
      ['displayName', 'string', 80, false],
      ['body', 'string', 800, false],
      ['linkUrl', 'string', 500, false],
      ['imageUrl', 'string', 1000, false],
      ['createdAt', 'integer', null, false],
    ],
  },
  gig_reviews: {
    attrs: [
      ['gigId', 'string', 64, true],
      ['fromUserId', 'string', 64, true],
      ['toUserId', 'string', 64, true],
      ['stars', 'integer', null, true],
      ['body', 'string', 400, false],
      ['createdAt', 'integer', null, false],
    ],
  },
  gig_reports: {
    attrs: [
      ['reporterId', 'string', 64, true],
      ['targetType', 'string', 24, true],
      ['targetId', 'string', 64, true],
      ['reason', 'string', 300, false],
      ['status', 'string', 16, true],
      ['createdAt', 'integer', null, false],
    ],
  },
};

async function ensureCollection(id) {
  await ignoreExists(() =>
    aw(`/databases/${DB}/collections`, {
      method: 'POST',
      body: { collectionId: id, name: id, permissions: ADMIN, documentSecurity: false, enabled: true },
    })
  );
}

async function ensureAttr(collectionId, [key, type, size, required]) {
  const col = await aw(`/databases/${DB}/collections/${collectionId}`);
  const have = new Set((col.attributes || []).map((attr) => attr.key));
  if (have.has(key)) return;
  const body = { key, required: Boolean(required), array: false };
  if (type === 'string') body.size = size;
  await ignoreExists(() =>
    aw(`/databases/${DB}/collections/${collectionId}/attributes/${type}`, { method: 'POST', body })
  );
}

async function waitReady(collectionId) {
  for (let i = 0; i < 40; i++) {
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

async function seedSettings() {
  await waitReady('billing_settings');
  try {
    await aw(`/databases/${DB}/collections/billing_settings/documents/default`);
    console.log('billing settings already exist');
  } catch {
    await aw(`/databases/${DB}/collections/billing_settings/documents`, {
      method: 'POST',
      body: {
        documentId: 'default',
        data: {
          proMonthPrice: 99,
          proSemesterPrice: 249,
          creditPackPrice: 50,
          creditPackSize: 10,
          boostPrice: 49,
          freeProposals: 3,
          proProposalCredits: 8,
        },
      },
    });
    console.log('seeded default billing settings');
  }
}

async function main() {
  for (const [id, spec] of Object.entries(COLLECTIONS)) {
    await ensureCollection(id);
    for (const attr of spec.attrs) await ensureAttr(id, attr);
    await waitReady(id);
    console.log('ready', id);
  }
  await ensureIndex('member_entitlements', 'user_unique', 'unique', ['userId']);
  await ensureIndex('gig_applications', 'gig_user', 'unique', ['gigId', 'userId']);
  await ensureIndex('gig_reviews', 'gig_from', 'unique', ['gigId', 'fromUserId']);
  await ensureIndex('gigs', 'created', 'key', ['createdAt']);
  await seedSettings();
  console.log('Platform schema is ready. Existing documents were left unchanged.');
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
