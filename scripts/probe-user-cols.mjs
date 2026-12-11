import fs from 'fs';

for (const line of fs.readFileSync('.env', 'utf8').split(/\r?\n/)) {
  const match = line.match(/^([^#=\s]+)\s*=\s*(.*)$/);
  if (!match || process.env[match[1]]) continue;
  process.env[match[1]] = match[2];
}

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
const headers = { apikey: key, Authorization: `Bearer ${key}`, Accept: 'application/openapi+json' };
const spec = await (await fetch(`${url}/rest/v1/`, { headers })).json();
const userProps = spec.definitions?.users?.properties || spec.components?.schemas?.users?.properties || {};
console.log('userCols', Object.keys(userProps).join(','));
for (const name of ['users', 'courses', 'lessons', 'workshops', 'coupons', 'enrollments', 'pending_orders']) {
  const props = spec.definitions?.[name]?.properties || spec.components?.schemas?.[name]?.properties || {};
  console.log(name, Object.keys(props).join(','));
}
