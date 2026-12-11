/**
 * Attempt Supabase → Appwrite migration.
 * Uses SUPABASE_URL + SUPABASE_ANON_KEY (or SUPABASE_SERVICE_ROLE_KEY if set).
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { aw, DB_ID, sleep } from './appwrite-client.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;

async function sb(table, query = 'select=*') {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?${query}`, {
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
    },
  });
  if (!res.ok) {
    const t = await res.text();
    throw new Error(`${table}: ${res.status} ${t}`);
  }
  return res.json();
}

async function createDoc(collectionId, data) {
  return aw(`/databases/${DB_ID}/collections/${collectionId}/documents`, {
    method: 'POST',
    body: {
      documentId: 'unique()',
      data,
      permissions: ['read("any")', 'update("label:admin")', 'delete("label:admin")'],
    },
  });
}

async function main() {
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    console.error('Missing SUPABASE_URL / key');
    process.exit(1);
  }

  const dumpDir = path.join(ROOT, 'backups', `supabase-${Date.now()}`);
  fs.mkdirSync(dumpDir, { recursive: true });

  const tables = ['profiles', 'competitions', 'registrations', 'team_members'];
  const data = {};

  for (const table of tables) {
    try {
      data[table] = await sb(table, 'select=*&limit=1000');
      fs.writeFileSync(path.join(dumpDir, `${table}.json`), JSON.stringify(data[table], null, 2));
      console.log(table, data[table].length);
    } catch (e) {
      console.warn('SKIP', table, e.message);
      data[table] = [];
      fs.writeFileSync(
        path.join(dumpDir, `${table}.error.txt`),
        e.message
      );
    }
  }

  const profileMap = new Map(); // legacy uuid -> appwrite doc id
  for (const p of data.profiles || []) {
    try {
      const doc = await createDoc('profiles', {
        userId: p.id,
        fullName: p.full_name || 'User',
        email: p.email || '',
        role: p.role || 'user',
        showAsContributor: true,
        avatarUrl: p.avatar_url || '',
      });
      profileMap.set(p.id, doc.$id);
      await sleep(40);
    } catch (e) {
      console.warn('profile fail', e.message);
    }
  }

  const compMap = new Map();
  for (const c of data.competitions || []) {
    try {
      const doc = await createDoc('competitions', {
        title: c.title || '',
        description: c.description || '',
        rules: c.rules || '',
        prizes: c.prizes || '',
        type: c.type || 'solo',
        maxTeamSize: c.max_team_size || 1,
        deadline: c.deadline || '',
        registrationDeadline: c.registration_deadline || '',
        submissionStart: c.submission_start || '',
        submissionEnd: c.submission_end || '',
        customFields: JSON.stringify(c.custom_fields || []),
        sponsors: JSON.stringify(c.sponsors || []),
        signatureUrl: c.signature_url || '',
        rankingStructure: JSON.stringify(c.ranking_structure || []),
        status: c.status || 'draft',
        legacyId: String(c.id || ''),
      });
      compMap.set(c.id, doc.$id);
      await sleep(40);
    } catch (e) {
      console.warn('competition fail', e.message);
    }
  }

  const regMap = new Map();
  for (const r of data.registrations || []) {
    try {
      const doc = await createDoc('registrations', {
        userId: r.user_id,
        competitionId: compMap.get(r.competition_id) || r.competition_id,
        teamName: r.team_name || '',
        formData: JSON.stringify(r.form_data || {}),
        status: r.status || 'registered',
        submissionUrl: r.submission_url || '',
        placement: r.placement ?? 0,
        certificateIssued: Boolean(r.certificate_issued),
        certificateName: r.certificate_name || '',
        legacyId: String(r.id ?? ''),
      });
      regMap.set(r.id, doc.$id);
      await sleep(40);
    } catch (e) {
      console.warn('registration fail', e.message);
    }
  }

  for (const m of data.team_members || []) {
    try {
      await createDoc('team_members', {
        registrationId: regMap.get(m.registration_id) || m.registration_id,
        memberName: m.member_name || m.name || '',
        memberEmail: m.member_email || m.email || '',
        role: m.role || 'member',
        legacyId: String(m.id ?? ''),
      });
      await sleep(40);
    } catch (e) {
      console.warn('team_member fail', e.message);
    }
  }

  console.log('Supabase migration finished. Dump at', dumpDir);
  console.log(
    'If tables were empty/unreachable, add SUPABASE_SERVICE_ROLE_KEY to scripts/.env and re-run.'
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
