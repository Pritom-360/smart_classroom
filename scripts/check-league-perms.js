/**
 * Read-only permission check. Prints collection id and permission strings only.
 *   node scripts/check-league-perms.js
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
const IDS = ['mail_quota_daily', 'onboarding_surveys', 'content_reports', 'study_plans', 'user_ai_memory'];

async function main() {
  let failed = false;
  for (const id of IDS) {
    const res = await fetch(`${ENDPOINT}/databases/${DB}/collections/${id}`, {
      headers: { 'X-Appwrite-Project': PROJECT, 'X-Appwrite-Key': KEY },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      console.log(id, 'missing', res.status);
      failed = true;
      continue;
    }
    const perms = data.$permissions || data.permissions || [];
    const open = perms.some((item) => String(item).includes('read("any")') || String(item).includes("read('any')"));
    console.log(id, open ? 'PUBLIC_READ' : 'private', perms.join(' '));
    if (open) failed = true;
  }
  if (failed) process.exit(1);
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
