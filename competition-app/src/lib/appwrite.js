import { Client, Account, Databases, Storage, ID, Query, Permission, Role } from 'appwrite';

export const APPWRITE_ENDPOINT =
  import.meta.env.VITE_APPWRITE_ENDPOINT || 'https://sgp.cloud.appwrite.io/v1';
export const APPWRITE_PROJECT =
  import.meta.env.VITE_APPWRITE_PROJECT_ID || '6b1be164000c1e461f95';
export const DB_ID = import.meta.env.VITE_APPWRITE_DATABASE_ID || 'notelab';
export const BUCKET_ID = 'course-files';

export const client = new Client().setEndpoint(APPWRITE_ENDPOINT).setProject(APPWRITE_PROJECT);

export const account = new Account(client);
export const databases = new Databases(client);
export const storage = new Storage(client);

export { ID, Query, Permission, Role };

export const COLLECTIONS = {
  profiles: 'profiles',
  courses: 'courses',
  materials: 'materials',
  contribution_requests: 'contribution_requests',
  saved_notes: 'saved_notes',
  activity_events: 'activity_events',
  software: 'software',
  donors: 'donors',
  resource_contributors: 'resource_contributors',
  updates: 'updates',
  jobs: 'jobs',
  simulators: 'simulators',
  competitions: 'competitions',
  registrations: 'registrations',
  team_members: 'team_members',
  mail_campaigns: 'mail_campaigns',
  mail_logs: 'mail_logs',
  digest_prefs: 'digest_prefs',
};

const ADMIN_LABEL = 'label:admin';

export function contentPerms() {
  return [
    Permission.read(Role.any()),
    Permission.update(ADMIN_LABEL),
    Permission.delete(ADMIN_LABEL),
  ];
}

export function publicPerms() {
  return contentPerms();
}

export function profilePerms(userId) {
  return [
    Permission.read(Role.users()),
    Permission.update(Role.user(userId)),
    Permission.delete(Role.user(userId)),
    Permission.read(ADMIN_LABEL),
    Permission.update(ADMIN_LABEL),
    Permission.delete(ADMIN_LABEL),
  ];
}

export function userPerms(userId) {
  return [
    Permission.read(Role.user(userId)),
    Permission.update(Role.user(userId)),
    Permission.delete(Role.user(userId)),
    Permission.read(ADMIN_LABEL),
    Permission.update(ADMIN_LABEL),
    Permission.delete(ADMIN_LABEL),
  ];
}

export async function listAll(collectionId, queries = []) {
  const documents = [];
  let offset = 0;
  for (;;) {
    const page = await databases.listDocuments(DB_ID, collectionId, [
      ...queries,
      Query.limit(100),
      Query.offset(offset),
    ]);
    documents.push(...page.documents);
    if (documents.length >= page.total || page.documents.length === 0) break;
    offset += 100;
  }
  return documents;
}
