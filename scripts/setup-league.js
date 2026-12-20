/**
 * Additive League schema. Creates missing collections, attributes, and starter squads only.
 * Never deletes collections, documents, or existing attributes.
 *
 * Run from the repo root:
 *   node scripts/setup-league.js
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
const PUBLIC_READ = ['read("any")', 'create("label:admin")', 'update("label:admin")', 'delete("label:admin")'];
const USER_CHAT = ['read("users")', 'create("users")', 'update("label:admin")', 'delete("label:admin")'];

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
  mail_quota_daily: {
    perms: ADMIN,
    attrs: [
      ['dateKey', 'string', 16, true],
      ['criticalSent', 'integer', null, false],
      ['eventSent', 'integer', null, false],
      ['retentionSent', 'integer', null, false],
      ['broadcastSent', 'integer', null, false],
      ['totalSent', 'integer', null, false],
      ['updatedAt', 'integer', null, false],
    ],
  },
  onboarding_surveys: {
    perms: ADMIN,
    attrs: [
      ['userId', 'string', 64, true],
      ['userEmail', 'string', 255, false],
      ['source', 'string', 40, false],
      ['sourceOther', 'string', 160, false],
      ['goals', 'string', 200, false],
      ['university', 'string', 120, false],
      ['academicYear', 'string', 40, false],
      ['improveNote', 'string', 240, false],
      ['status', 'string', 16, true],
      ['createdAt', 'integer', null, false],
    ],
  },
  member_profiles: {
    perms: PUBLIC_READ,
    attrs: [
      ['userId', 'string', 64, true],
      ['displayName', 'string', 80, false],
      ['headline', 'string', 140, false],
      ['university', 'string', 120, false],
      ['department', 'string', 80, false],
      ['academicYear', 'string', 40, false],
      ['city', 'string', 40, false],
      ['age', 'integer', null, false],
      ['bio', 'string', 800, false],
      ['interests', 'string', 500, false],
      ['skills', 'string', 500, false],
      ['openTo', 'string', 240, false],
      ['socials', 'string', 1500, false],
      ['cvUrl', 'string', 1000, false],
      ['projects', 'string', 6000, false],
      ['privacy', 'string', 300, false],
      ['profileCompleteness', 'integer', null, false],
      ['verified', 'boolean', null, false],
      ['featured', 'boolean', null, false],
      ['lastRetentionMailAt', 'integer', null, false],
      ['nudgeCount', 'integer', null, false],
      ['nudgeOptOut', 'boolean', null, false],
      ['createdAt', 'integer', null, false],
      ['updatedAt', 'integer', null, false],
    ],
  },
  collab_requests: {
    perms: ADMIN,
    attrs: [
      ['fromUserId', 'string', 64, true],
      ['toUserId', 'string', 64, true],
      ['fromName', 'string', 80, false],
      ['toName', 'string', 80, false],
      ['type', 'string', 32, true],
      ['squadId', 'string', 64, false],
      ['message', 'string', 300, false],
      ['status', 'string', 16, true],
      ['createdAt', 'integer', null, false],
    ],
  },
  squads: {
    perms: PUBLIC_READ,
    attrs: [
      ['name', 'string', 80, true],
      ['description', 'string', 600, false],
      ['category', 'string', 40, false],
      ['interests', 'string', 240, false],
      ['university', 'string', 120, false],
      ['inviteUrl', 'string', 500, false],
      ['visibility', 'string', 16, true],
      ['ownerId', 'string', 64, true],
      ['memberCount', 'integer', null, false],
      ['official', 'boolean', null, false],
      ['createdAt', 'integer', null, false],
    ],
  },
  squad_members: {
    perms: USER_CHAT,
    attrs: [
      ['squadId', 'string', 64, true],
      ['userId', 'string', 64, true],
      ['displayName', 'string', 80, false],
      ['role', 'string', 16, true],
      ['status', 'string', 16, true],
      ['createdAt', 'integer', null, false],
    ],
  },
  squad_messages: {
    perms: USER_CHAT,
    attrs: [
      ['squadId', 'string', 64, true],
      ['userId', 'string', 64, true],
      ['displayName', 'string', 80, false],
      ['body', 'string', 600, true],
      ['createdAt', 'integer', null, false],
      ['deleted', 'boolean', null, false],
    ],
  },
  community_posts: {
    perms: PUBLIC_READ,
    attrs: [
      ['userId', 'string', 64, true],
      ['displayName', 'string', 80, false],
      ['title', 'string', 140, true],
      ['body', 'string', 2000, false],
      ['flair', 'string', 40, true],
      ['tags', 'string', 240, false],
      ['university', 'string', 120, false],
      ['city', 'string', 40, false],
      ['linkUrl', 'string', 500, false],
      ['imageUrls', 'string', 1200, false],
      ['score', 'integer', null, false],
      ['commentCount', 'integer', null, false],
      ['status', 'string', 16, true],
      ['createdAt', 'integer', null, false],
    ],
  },
  community_comments: {
    perms: PUBLIC_READ,
    attrs: [
      ['postId', 'string', 64, true],
      ['userId', 'string', 64, true],
      ['displayName', 'string', 80, false],
      ['body', 'string', 600, true],
      ['status', 'string', 16, true],
      ['createdAt', 'integer', null, false],
    ],
  },
  community_votes: {
    perms: ADMIN,
    attrs: [
      ['postId', 'string', 64, true],
      ['userId', 'string', 64, true],
      ['createdAt', 'integer', null, false],
    ],
  },
  content_reports: {
    perms: ADMIN,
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

const EXTRA_ATTRS = {
  mentor_settings: [
    ['leagueMatchDailyLimit', 'integer', null, false],
    ['profileNudgeEnabled', 'boolean', null, false],
    ['mailDailyCeiling', 'integer', null, false],
  ],
};

async function ensureCollection(id, perms) {
  await ignoreExists(() =>
    aw(`/databases/${DB}/collections`, {
      method: 'POST',
      body: { collectionId: id, name: id, permissions: perms, documentSecurity: false, enabled: true },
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

const STARTER_SQUADS = [
  ['Competitive Programming & DSA', 'Practice contests, editorials, and interview problem solving.', 'Competitive Programming'],
  ['Web, App & AI Builders', 'Ship small products, share stacks, and find project teammates.', 'Web & AI'],
  ['Research, Thesis & Higher Study', 'Papers, thesis planning, and higher-study preparation.', 'Research'],
  ['Content Creation, Vlog & Design', 'Video, writing, UI, and campus storytelling.', 'Content'],
];

async function seedSquads() {
  await waitReady('squads');
  const page = await aw(`/databases/${DB}/collections/squads/documents?queries[]=${encodeURIComponent(JSON.stringify({ method: 'limit', values: [1] }))}`);
  if ((page.total || 0) > 0) {
    console.log('squads already has documents; starter squads skipped');
    return;
  }
  for (const [name, description, category] of STARTER_SQUADS) {
    await aw(`/databases/${DB}/collections/squads/documents`, {
      method: 'POST',
      body: {
        documentId: 'unique()',
        data: {
          name,
          description,
          category,
          interests: category,
          university: '',
          inviteUrl: '',
          visibility: 'open',
          ownerId: 'srleague',
          memberCount: 0,
          official: true,
          createdAt: Date.now(),
        },
      },
    });
  }
  console.log('seeded starter squads', STARTER_SQUADS.length);
}

async function main() {
  for (const [id, spec] of Object.entries(COLLECTIONS)) {
    await ensureCollection(id, spec.perms);
    for (const attr of spec.attrs) await ensureAttr(id, attr);
    await waitReady(id);
    console.log('ready', id);
  }

  await ensureIndex('member_profiles', 'user_unique', 'unique', ['userId']);
  await ensureIndex('onboarding_surveys', 'user_unique', 'unique', ['userId']);
  await ensureIndex('community_votes', 'post_user', 'unique', ['postId', 'userId']);
  await ensureIndex('squad_members', 'squad_user', 'unique', ['squadId', 'userId']);
  await ensureIndex('squad_messages', 'squad_time', 'key', ['squadId', 'createdAt']);
  await ensureIndex('community_posts', 'created', 'key', ['createdAt']);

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

  await seedSquads();
  console.log('League schema is ready. Existing documents were left unchanged.');
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
