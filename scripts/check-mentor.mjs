import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const envPath = path.join(path.dirname(fileURLToPath(import.meta.url)), '.env');
for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
  const match = line.match(/^([^#=\s]+)\s*=\s*(.*)$/);
  if (!match || process.env[match[1]]) continue;
  process.env[match[1]] = match[2].trim();
}
const key = process.env.GROQ_API_KEY;
const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
  method: 'POST',
  headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({
    model: process.env.GROQ_MODEL || 'openai/gpt-oss-20b',
    temperature: 0.4,
    max_tokens: 400,
    messages: [
      { role: 'system', content: 'Reply in one short Bangla sentence. Tell the student CSE103 notes are at /course.html?id=CSE103.' },
      { role: 'user', content: 'CSE103 notes koi pabo?' },
    ],
  }),
});
const data = await res.json();
const message = data.choices?.[0]?.message || {};
console.log(JSON.stringify({
  status: res.status,
  finish: data.choices?.[0]?.finish_reason,
  keys: Object.keys(message),
  contentLen: String(message.content || '').length,
  reasoningLen: String(message.reasoning || message.reasoning_content || '').length,
  sample: String(message.content || '').slice(0, 160),
}));
