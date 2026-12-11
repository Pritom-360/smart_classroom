import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
for (const line of fs.readFileSync(path.join(__dirname, '.env'), 'utf8').split(/\r?\n/)) {
  const match = line.match(/^([^#=\s]+)\s*=\s*(.*)$/);
  if (!match) continue;
  let value = match[2].trim();
  if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
  if (!process.env[match[1]]) process.env[match[1]] = value;
}

const res = await fetch(`${process.env.APPWRITE_ENDPOINT}/databases/${process.env.APPWRITE_DATABASE_ID || 'notelab'}/collections/portal_settings/documents`, {
  method: 'POST',
  headers: {
    'X-Appwrite-Project': process.env.APPWRITE_PROJECT_ID,
    'X-Appwrite-Key': process.env.APPWRITE_API_KEY,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    documentId: 'site',
    data: {
      brandName: 'NoteLab',
      currency: 'BDT',
      bkashNumber: '',
      adminEmail: '',
      signatoryName: 'Arup Bhowmik Pritom',
      signatoryTitle: 'Founder',
    },
    permissions: ['read("label:admin")', 'update("label:admin")', 'delete("label:admin")'],
  }),
});
const data = await res.json().catch(() => ({}));
console.log(res.status, data.message || data.$id || 'ok');
