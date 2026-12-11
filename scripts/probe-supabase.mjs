/**
 * Inventory a Supabase project: table names and row counts only.
 * Does not print emails, passwords, or keys.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const envPath = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '.env');
for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
  const match = line.match(/^([^#=\s]+)\s*=\s*(.*)$/);
  if (!match || process.env[match[1]]) continue;
  process.env[match[1]] = match[2];
}

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error('missing supabase env');
  process.exit(1);
}

const headers = {
  apikey: key,
  Authorization: `Bearer ${key}`,
  Accept: 'application/openapi+json',
};

const specRes = await fetch(`${url}/rest/v1/`, { headers });
console.log('openapi', specRes.status);
const spec = await specRes.json().catch(() => ({}));
const paths = Object.keys(spec.paths || {}).filter((p) => p !== '/').map((p) => p.replace(/^\//, ''));
console.log('tables', paths.join(',') || '(none)');

for (const table of paths) {
  const res = await fetch(`${url}/rest/v1/${table}?select=*&limit=1`, {
    headers: { ...headers, Prefer: 'count=exact', Accept: 'application/json' },
  });
  const range = res.headers.get('content-range') || '';
  const total = range.split('/')[1] || res.status;
  const rows = await res.json().catch(() => []);
  const cols = rows[0] ? Object.keys(rows[0]).filter((k) => !/password|token|secret|hash/i.test(k)) : [];
  console.log(`${table} count=${total} cols=${cols.join('|')}`);
}

const authRes = await fetch(`${url}/auth/v1/admin/users?page=1&per_page=1`, {
  headers: { apikey: key, Authorization: `Bearer ${key}` },
});
const authBody = await authRes.json().catch(() => ({}));
const users = authBody.users || [];
const sample = users[0] || {};
console.log(
  'auth',
  authRes.status,
  'total',
  authBody.total ?? authBody.users?.length ?? '?',
  'hashField',
  Boolean(sample.encrypted_password),
  'keys',
  Object.keys(sample).filter((k) => !/password|token/i.test(k)).join('|')
);
