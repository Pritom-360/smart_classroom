import fs from 'fs';

for (const line of fs.readFileSync('.env', 'utf8').split(/\r?\n/)) {
  const match = line.match(/^([^#=\s]+)\s*=\s*(.*)$/);
  if (!match || process.env[match[1]]) continue;
  process.env[match[1]] = match[2];
}

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
const headers = { apikey: key, Authorization: `Bearer ${key}` };

async function rows(table, select) {
  const res = await fetch(`${url}/rest/v1/${table}?select=${encodeURIComponent(select)}`, { headers });
  if (!res.ok) throw new Error(`${table} ${res.status}`);
  return res.json();
}

const users = await rows('users', 'password,role,status');
const kinds = {};
for (const user of users) {
  const value = String(user.password || '');
  let kind = 'empty';
  if (value.startsWith('$2a$') || value.startsWith('$2b$') || value.startsWith('$2y$')) kind = 'bcrypt';
  else if (value.length >= 50) kind = 'long-hash';
  else if (value) kind = 'short';
  kinds[kind] = (kinds[kind] || 0) + 1;
}
const roles = {};
const statuses = {};
for (const user of users) {
  roles[user.role || ''] = (roles[user.role || ''] || 0) + 1;
  statuses[user.status || ''] = (statuses[user.status || ''] || 0) + 1;
}
console.log('users', users.length, JSON.stringify(kinds), JSON.stringify(roles), JSON.stringify(statuses));
const courses = await rows('courses', 'course_code,title,price,status,total_lessons');
console.log('courses', courses.map((c) => `${c.course_code}:${c.status}:lessons${c.total_lessons}:price${c.price}`).join(' | '));
const workshops = await rows('workshops', 'title,status');
console.log('workshops', workshops.map((w) => `${w.status}`).join(','));
