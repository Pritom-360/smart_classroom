import { aw } from './appwrite-client.mjs';

const buckets = await aw('/storage/buckets');
console.log('buckets', buckets.total, buckets.buckets?.map((b) => b.$id));

const db = await aw('/databases/notelab/collections');
console.log(
  'collections',
  db.total,
  db.collections?.map((c) => c.$id).join(', ')
);
