/**
 * Copy scripts/.env to the project .env that local tools and Vercel read.
 * Never prints secret values.
 */
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourcePath = path.join(root, 'scripts', '.env');
const targetPath = path.join(root, '.env');

function parse(text) {
  const out = new Map();
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(/^([^#=\s]+)\s*=\s*(.*)$/);
    if (!match) continue;
    out.set(match[1], match[2]);
  }
  return out;
}

function serialize(map) {
  return [...map.entries()].map(([key, value]) => `${key}=${value}`).join('\n') + '\n';
}

if (!fs.existsSync(sourcePath)) {
  console.error('scripts/.env is missing');
  process.exit(1);
}

const values = parse(fs.readFileSync(sourcePath, 'utf8'));
if (fs.existsSync(targetPath)) {
  for (const [key, value] of parse(fs.readFileSync(targetPath, 'utf8'))) {
    if (!values.has(key)) values.set(key, value);
  }
}
if (!values.get('DIGEST_CRON_SECRET')) {
  values.set('DIGEST_CRON_SECRET', crypto.randomBytes(24).toString('hex'));
}
if (!values.get('GROQ_MODEL')) values.set('GROQ_MODEL', 'openai/gpt-oss-20b');
if (!values.get('APPWRITE_DATABASE_ID')) values.set('APPWRITE_DATABASE_ID', 'notelab');

const body = serialize(values);
fs.writeFileSync(targetPath, body);
fs.writeFileSync(sourcePath, body);
const names = [...values.keys()];
console.log('env ready', names.join(','));
