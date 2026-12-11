import fs from 'fs';

for (const line of fs.readFileSync('.env', 'utf8').split(/\r?\n/)) {
  const match = line.match(/^([^#=\s]+)\s*=\s*(.*)$/);
  if (!match || process.env[match[1]]) continue;
  process.env[match[1]] = match[2];
}

const endpoint = process.env.APPWRITE_ENDPOINT || 'https://sgp.cloud.appwrite.io/v1';
const project = process.env.APPWRITE_PROJECT_ID;
const key = process.env.APPWRITE_API_KEY;
const from = process.env.RESEND_FROM || '';
console.log('resendFromDomain', from.replace(/.*@/, '').replace(/>.*/, '') || '(empty)');

const headers = {
  'X-Appwrite-Project': project,
  'X-Appwrite-Key': key,
  'Content-Type': 'application/json',
};

async function list(url) {
  const res = await fetch(url, { headers });
  const text = await res.text();
  let data = {};
  try { data = JSON.parse(text); } catch { data = { raw: text.slice(0, 160) }; }
  return { status: res.status, data };
}

const listed = await list(`${endpoint}/projects/${project}/platforms`);
const platforms = listed.data.platforms || [];
console.log('list', listed.status, platforms.map((p) => `${p.type}:${p.hostname || p.key || p.name}`).join(' | ') || listed.data.message || listed.data.raw || '');

const needed = ['www.catalyst-smart-classroom.me', 'catalyst-smart-classroom.me', 'localhost'];
const have = new Set(platforms.map((p) => p.hostname));
for (const hostname of needed) {
  if (have.has(hostname)) {
    console.log('have', hostname);
    continue;
  }
  const res = await fetch(`${endpoint}/projects/${project}/platforms`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      platformId: hostname.replace(/[^a-z0-9]/gi, '').slice(0, 36),
      type: 'web',
      name: hostname,
      hostname,
    }),
  });
  const body = await res.json().catch(() => ({}));
  console.log('add', hostname, res.status, body.message || body.hostname || 'ok');
}

const mail = await fetch('https://api.resend.com/domains', {
  headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}` },
});
const mailBody = await mail.json().catch(() => ({}));
const domains = (mailBody.data || []).map((d) => `${d.name}:${d.status}`);
console.log('resendDomains', mail.status, domains.join(' | ') || mailBody.message || 'none');
