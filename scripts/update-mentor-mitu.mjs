import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const envPath = path.join(path.dirname(fileURLToPath(import.meta.url)), '.env');
for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
  const match = line.match(/^([^#=\s]+)\s*=\s*(.*)$/);
  if (!match || process.env[match[1]]) continue;
  process.env[match[1]] = match[2].trim();
}

const res = await fetch(
  `${process.env.APPWRITE_ENDPOINT}/databases/${process.env.APPWRITE_DATABASE_ID || 'notelab'}/collections/mentor_settings/documents/default`,
  {
    method: 'PATCH',
    headers: {
      'X-Appwrite-Project': process.env.APPWRITE_PROJECT_ID,
      'X-Appwrite-Key': process.env.APPWRITE_API_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      data: {
        mentorName: 'EMO',
        welcome: 'আমি EMO, আরূপ ভাইয়ের অ্যাসিস্ট্যান্ট। নোট, ল্যাব, বা সাইটে ঘোরা — যেটা লাগবে বলো।',
      },
    }),
  }
);
console.log(res.status);
