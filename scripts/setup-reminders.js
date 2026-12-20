/**
 * Additive reminder schema. Creates mail_receipts and optional mentor flags.
 * Never deletes documents.
 *
 *   node scripts/setup-reminders.js
 */
const fs = require('fs');
const path = require('path');

function loadEnv(file) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^([^#=\s]+)\s*=\s*(.*)$/);
    if (!match) continue;
    let value = match[2].trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
    if (!process.env[match[1]]) process.env[match[1]] = value;
  }
}

loadEnv(path.join(__dirname, '.env'));
loadEnv(path.join(__dirname, '..', '.env'));

const ENDPOINT = process.env.APPWRITE_ENDPOINT || 'https://sgp.cloud.appwrite.io/v1';
const PROJECT = process.env.APPWRITE_PROJECT_ID;
const KEY = process.env.APPWRITE_API_KEY;
const DB = process.env.APPWRITE_DATABASE_ID || 'notelab';
const ADMIN = ['read("label:admin")', 'create("label:admin")', 'update("label:admin")', 'delete("label:admin")'];

async function aw(urlPath, { method = 'GET', body } = {}) {
  const res = await fetch(`${ENDPOINT}${urlPath}`, {
    method,
    headers: { 'X-Appwrite-Project': PROJECT, 'X-Appwrite-Key': KEY, 'Content-Type': 'application/json' },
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
  try { return await fn(); } catch (error) { if (error.status === 409) return null; throw error; }
}

async function ensureAttr(collectionId, key, type, size) {
  const col = await aw(`/databases/${DB}/collections/${collectionId}`);
  if ((col.attributes || []).some((attr) => attr.key === key)) return;
  const body = { key, required: false, array: false };
  if (type === 'string') body.size = size;
  await ignoreExists(() => aw(`/databases/${DB}/collections/${collectionId}/attributes/${type}`, { method: 'POST', body }));
}

async function waitReady(collectionId) {
  for (let i = 0; i < 40; i++) {
    const col = await aw(`/databases/${DB}/collections/${collectionId}`);
    if (!(col.attributes || []).some((attr) => attr.status && attr.status !== 'available')) return;
    await new Promise((resolve) => setTimeout(resolve, 800));
  }
}

async function main() {
  await ignoreExists(() => aw(`/databases/${DB}/collections`, {
    method: 'POST',
    body: { collectionId: 'mail_receipts', name: 'mail_receipts', permissions: ADMIN, documentSecurity: false, enabled: true },
  }));
  for (const [key, type, size] of [
    ['receiptKey', 'string', 180],
    ['kind', 'string', 40],
    ['targetId', 'string', 64],
    ['email', 'string', 255],
    ['sentAt', 'integer'],
  ]) await ensureAttr('mail_receipts', key, type, size);
  await waitReady('mail_receipts');
  await ignoreExists(() => aw(`/databases/${DB}/collections/mail_receipts/indexes`, {
    method: 'POST',
    body: { key: 'receipt_unique', type: 'unique', attributes: ['receiptKey'] },
  }));

  for (const key of ['workshopReminderEnabled', 'competitionReminderEnabled']) {
    await ensureAttr('mentor_settings', key, 'boolean');
  }
  await ensureAttr('member_profiles', 'eventMailOptOut', 'boolean');
  await waitReady('mentor_settings');
  await waitReady('member_profiles');
  console.log('Reminder schema is ready. Existing documents were left unchanged.');
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
