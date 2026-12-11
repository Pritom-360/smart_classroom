/**
 * Match the admin profile to an Appwrite auth user.
 * Prints ids and labels only — never emails or document bodies.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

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
const DB = process.env.APPWRITE_DATABASE_ID || 'notelab';
const q = (o) => encodeURIComponent(JSON.stringify(o));

async function aw(urlPath) {
  const res = await fetch(`${ENDPOINT}${urlPath}`, {
    headers: { 'X-Appwrite-Project': PROJECT, 'X-Appwrite-Key': KEY },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || String(res.status));
  return data;
}

const prof = await aw(
  `/databases/${DB}/collections/profiles/documents?queries[]=${q({
    method: 'equal',
    attribute: 'role',
    values: ['admin'],
  })}&queries[]=${q({ method: 'limit', values: [5] })}`
);
const users = await aw('/users');
const list = users.users || [];
console.log('users total', users.total ?? list.length);

const summary = (prof.documents || []).map((p) => {
  const byId = list.find((u) => u.$id === p.userId);
  const byEmail = list.find(
    (u) => u.email && p.email && u.email.toLowerCase() === String(p.email).toLowerCase()
  );
  const match = byId || byEmail;
  return {
    profileId: p.$id,
    profileUserId: p.userId,
    matchedById: Boolean(byId),
    matchedByEmail: Boolean(byEmail) && !byId,
    appwriteId: match ? match.$id : null,
    labels: match ? match.labels : [],
  };
});

console.log(JSON.stringify({ authUsers: list.length, admins: summary }, null, 2));

const regAttrs = await aw(`/databases/${DB}/collections/registrations/attributes`);
console.log('reg keys', (regAttrs.attributes || []).map((a) => a.key).join(','));
