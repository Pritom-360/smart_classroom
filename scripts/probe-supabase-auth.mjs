import fs from 'fs';

for (const line of fs.readFileSync('.env', 'utf8').split(/\r?\n/)) {
  const match = line.match(/^([^#=\s]+)\s*=\s*(.*)$/);
  if (!match || process.env[match[1]]) continue;
  process.env[match[1]] = match[2];
}

const url = process.env.SUPABASE_URL;
const pairs = [
  ['secret', process.env.SUPABASE_SECRET_KEY],
  ['publishable', process.env.SUPABASE_PUBLISHABLE_KEY],
];

for (const [name, key] of pairs) {
  for (const mode of ['both', 'apikey']) {
    const headers = { apikey: key, Accept: 'application/json' };
    if (mode === 'both') headers.Authorization = `Bearer ${key}`;
    const res = await fetch(`${url}/rest/v1/`, { headers: { ...headers, Accept: 'application/openapi+json' } });
    const text = await res.text();
    const msg = text.replace(/[A-Za-z0-9_\-]{20,}/g, '[redacted]').slice(0, 180);
    console.log(name, mode, res.status, msg);
  }
}
