/**
 * Give an existing Appwrite account the admin label.
 * Does not change passwords, profiles, or course data.
 *
 * Usage: node scripts/grant-admin.mjs user@email.com
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const email = String(process.argv[2] || '').toLowerCase().trim();
if (!email.includes('@')) {
  console.error('Usage: node scripts/grant-admin.mjs user@email.com');
  process.exit(1);
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
for (const line of fs.readFileSync(path.join(__dirname, '.env'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^([^#=\s]+)\s*=\s*(.*)$/);
  if (!m) continue;
  let v = m[2].trim();
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
  if (!process.env[m[1]]) process.env[m[1]] = v;
}

const ENDPOINT = process.env.APPWRITE_ENDPOINT;
const PROJECT = process.env.APPWRITE_PROJECT_ID;
const KEY = process.env.APPWRITE_API_KEY;
const q = (obj) => encodeURIComponent(JSON.stringify(obj));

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
  if (!res.ok) throw new Error(data.message || `${res.status}`);
  return data;
}

const found = await aw(
  `/users?queries[]=${q({ method: 'equal', attribute: 'email', values: [email] })}&queries[]=${q({
    method: 'limit',
    values: [1],
  })}`
);
const user = found.users?.[0];
if (!user) {
  console.error('No Appwrite account for that email. Sign up first, then run this again.');
  process.exit(1);
}

const labels = Array.from(new Set([...(user.labels || []), 'admin']));
await aw(`/users/${user.$id}/labels`, { method: 'PUT', body: { labels } });
console.log('admin label set', user.$id, labels.join(','));
