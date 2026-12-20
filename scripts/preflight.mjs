/**
 * Production preflight. Prints presence and health only. Never prints secret values.
 *   node scripts/preflight.mjs
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function load(file) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^([^#=\s]+)\s*=\s*(.*)$/);
    if (!match || process.env[match[1]]) continue;
    process.env[match[1]] = match[2].trim().replace(/^['"]|['"]$/g, '');
  }
}

load(path.join(ROOT, '.env'));
load(path.join(ROOT, 'scripts', '.env'));

const required = [
  'APPWRITE_ENDPOINT',
  'APPWRITE_PROJECT_ID',
  'APPWRITE_DATABASE_ID',
  'APPWRITE_API_KEY',
  'RESEND_API_KEY',
  'RESEND_FROM',
  'GROQ_API_KEY',
  'DIGEST_CRON_SECRET',
];

let failed = false;
for (const key of required) {
  const value = String(process.env[key] || '');
  const ok = key === 'DIGEST_CRON_SECRET' ? value.length >= 16 : Boolean(value);
  console.log(`${key}: ${ok ? 'ok' : 'missing'}`);
  if (!ok) failed = true;
}
if (process.env.RESEND_FROM && !String(process.env.RESEND_FROM).includes('catalyst-smart-classroom.me')) {
  console.log('RESEND_FROM: not using the production domain');
  failed = true;
}

const endpoint = process.env.APPWRITE_ENDPOINT;
const headers = {
  'X-Appwrite-Project': process.env.APPWRITE_PROJECT_ID,
  'X-Appwrite-Key': process.env.APPWRITE_API_KEY,
};
const db = process.env.APPWRITE_DATABASE_ID || 'notelab';

async function aw(urlPath) {
  const res = await fetch(`${endpoint}${urlPath}`, { headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${urlPath} ${res.status}`);
  return data;
}

const users = await aw(`/users?queries[]=${encodeURIComponent(JSON.stringify({ method: 'limit', values: [100] }))}`);
const admins = (users.users || []).filter((user) => (user.labels || []).includes('admin')).length;
console.log(`auth users: ${users.total}`);
console.log(`admin labels: ${admins}`);
if (admins < 1) failed = true;

const courses = await aw(`/databases/${db}/collections/courses/documents?queries[]=${encodeURIComponent(JSON.stringify({ method: 'limit', values: [1] }))}`);
const materials = await aw(`/databases/${db}/collections/materials/documents?queries[]=${encodeURIComponent(JSON.stringify({ method: 'limit', values: [1] }))}`);
const profiles = await aw(`/databases/${db}/collections/profiles/documents?queries[]=${encodeURIComponent(JSON.stringify({ method: 'limit', values: [1] }))}`);
console.log(`courses: ${courses.total}`);
console.log(`materials: ${materials.total}`);
console.log(`profiles: ${profiles.total}`);

const site = await aw(`/databases/${db}/collections/portal_settings/documents/site`);
console.log(`bkash configured: ${site.bkashNumber || process.env.BKASH_NUMBER ? 'yes' : 'no'}`);
console.log(`admin alert email configured: ${site.adminEmail || process.env.ADMIN_ALERT_EMAIL ? 'yes' : 'no'}`);

const otp = await aw(`/databases/${db}/collections/otp_codes`);
const orders = await aw(`/databases/${db}/collections/learn_orders`);
for (const [name, col] of [['otp_codes', otp], ['learn_orders', orders]]) {
  const open = (col.$permissions || []).some((perm) => perm.includes('any') || perm.includes('users'));
  console.log(`${name}: ${open ? 'TOO OPEN' : 'private'}`);
  if (open) failed = true;
}

if (failed) {
  console.log('preflight: needs attention');
  process.exit(1);
}
console.log('preflight: ok');
