import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const envPath = path.join(path.dirname(fileURLToPath(import.meta.url)), '.env');
for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
  const match = line.match(/^([^#=\s]+)\s*=\s*(.*)$/);
  if (!match || process.env[match[1]]) continue;
  process.env[match[1]] = match[2].trim();
}

const { groqJson } = await import('../api/_lib/groq.js');
const draft = await groqJson('Page: home. Custom keywords: CSE103 notes, ভর্তি প্রস্তুতি');
console.log(JSON.stringify({
  titleLength: draft.title.length,
  hasBangla: /[\u0980-\u09FF]/.test(draft.keywords + draft.description),
  keywordCount: draft.keywords.split(',').filter(Boolean).length,
}));
