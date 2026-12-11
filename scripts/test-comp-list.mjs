import { Client, Databases, Query } from '../competition-app/node_modules/appwrite/dist/esm/sdk.js';

const c = new Client()
  .setEndpoint('https://sgp.cloud.appwrite.io/v1')
  .setProject('6b1be164000c1e461f95');
const db = new Databases(c);

try {
  const withOrder = await db.listDocuments('notelab', 'competitions', [
    Query.orderDesc('$createdAt'),
    Query.limit(10),
  ]);
  console.log('with order', withOrder.total, withOrder.documents.map((d) => d.title));
} catch (e) {
  console.log('order fail', e.message);
}

try {
  const plain = await db.listDocuments('notelab', 'competitions', [Query.limit(10)]);
  console.log('plain', plain.total, plain.documents.map((d) => d.title));
} catch (e) {
  console.log('plain fail', e.message);
}
