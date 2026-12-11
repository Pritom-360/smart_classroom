import { Client, Databases, Query } from '../competition-app/node_modules/appwrite/dist/esm/sdk.js';

const c = new Client()
  .setEndpoint('https://sgp.cloud.appwrite.io/v1')
  .setProject('6b1be164000c1e461f95');
const db = new Databases(c);
const id = '6b1beedb5c3d9221bb8b';
const legacy = '34a5cfd6-bddb-4365-bc04-d1d59746d2c7';

const byId = await db.listDocuments('notelab', 'competitions', [
  Query.equal('$id', id),
  Query.limit(1),
]);
console.log('by $id', byId.total, byId.documents[0]?.title);

try {
  const doc = await db.getDocument('notelab', 'competitions', id);
  console.log('getDocument', doc.title);
} catch (e) {
  console.log('getDocument fail', e.message);
}

const byLegacy = await db.listDocuments('notelab', 'competitions', [
  Query.equal('legacyId', legacy),
  Query.limit(1),
]);
console.log('by legacy', byLegacy.total, byLegacy.documents[0]?.title);
