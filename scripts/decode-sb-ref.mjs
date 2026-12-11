import fs from 'fs';

for (const line of fs.readFileSync('.env', 'utf8').split(/\r?\n/)) {
  const match = line.match(/^([^#=\s]+)\s*=\s*(.*)$/);
  if (!match || process.env[match[1]]) continue;
  process.env[match[1]] = match[2];
}

function inspect(label, value) {
  const raw = String(value || '');
  const body = raw.replace(/^sb_[a-z]+_/, '');
  const variants = [body, body.replace(/_/g, ''), body.split('_')[0], body.split('_').pop()];
  const notes = [];
  for (const variant of variants) {
    const pad = variant + '='.repeat((4 - (variant.length % 4)) % 4);
    const buf = Buffer.from(pad.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
    const text = buf.toString('utf8');
    const refs = text.match(/[a-z]{20}/g) || [];
    notes.push(`${variant.length}:${buf.length}:${refs[0] || '-'}`);
  }
  console.log(label, notes.join(' '));
}

inspect('pub', process.env.SUPABASE_PUBLISHABLE_KEY);
inspect('sec', process.env.SUPABASE_SECRET_KEY);
