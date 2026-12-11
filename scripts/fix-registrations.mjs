import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { Client, Databases, ID, Query } from 'node-appwrite';
import 'dotenv/config';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const client = new Client()
  .setEndpoint(process.env.APPWRITE_ENDPOINT)
  .setProject(process.env.APPWRITE_PROJECT_ID)
  .setKey(process.env.APPWRITE_API_KEY);
const databases = new Databases(client);
const DB = process.env.APPWRITE_DATABASE_ID || 'notelab';

const dumps = fs
  .readdirSync(path.join(__dirname, '..', 'backups'))
  .filter((d) => d.startsWith('supabase-'))
  .sort()
  .reverse();
const dumpDir = path.join(__dirname, '..', 'backups', dumps[0]);

const competitions = JSON.parse(fs.readFileSync(path.join(dumpDir, 'competitions.json'), 'utf8'));
const registrations = JSON.parse(fs.readFileSync(path.join(dumpDir, 'registrations.json'), 'utf8'));

const comps = await databases.listDocuments(DB, 'competitions', [Query.limit(100)]);
const compMap = new Map();
for (const c of comps.documents) {
  if (c.legacyId) compMap.set(c.legacyId, c.$id);
}
for (const legacy of competitions) {
  if (!compMap.has(legacy.id)) {
    const found = comps.documents.find((c) => c.title === legacy.title);
    if (found) compMap.set(legacy.id, found.$id);
  }
}
console.log('comp map size', compMap.size);

for (const r of registrations) {
  const doc = await databases.createDocument(DB, 'registrations', ID.unique(), {
    userId: r.user_id,
    competitionId: compMap.get(r.competition_id) || String(r.competition_id),
    teamName: r.team_name || '',
    formData: JSON.stringify(r.form_data || {}),
    status: r.status || 'registered',
    submissionUrl: r.submission_url || '',
    placement: r.placement ?? 0,
    certificateIssued: Boolean(r.certificate_issued),
    certificateName: r.certificate_name || '',
    legacyId: String(r.id),
  });
  console.log('reg', doc.$id, r.id);
}
