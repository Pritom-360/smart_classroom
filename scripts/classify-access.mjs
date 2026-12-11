import fs from 'fs';
for (const line of fs.readFileSync('.env', 'utf8').split(/\r?\n/)) {
  const match = line.match(/^([^#=\s]+)\s*=\s*(.*)$/);
  if (!match || process.env[match[1]]) continue;
  process.env[match[1]] = match[2];
}
const headers = {
  apikey: process.env.SUPABASE_SECRET_KEY,
  Authorization: `Bearer ${process.env.SUPABASE_SECRET_KEY}`,
};
const rows = await (await fetch(`${process.env.SUPABASE_URL}/rest/v1/users?select=access`, { headers })).json();
const shapes = {};
for (const row of rows) {
  const value = row.access;
  const kind = value == null ? 'null' : Array.isArray(value) ? 'array' : typeof value;
  shapes[kind] = (shapes[kind] || 0) + 1;
}
const sample = rows.find((row) => row.access);
const text = sample ? JSON.stringify(sample.access) : '';
console.log(JSON.stringify(shapes), 'sampleLen', text.length, 'looksJson', text.startsWith('[') || text.startsWith('{'));
