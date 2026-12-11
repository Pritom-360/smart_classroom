/**
 * Provision NoteLab Appwrite database, collections, indexes, and storage buckets.
 */
import { aw, ignoreExists, sleep, DB_ID } from './appwrite-client.mjs';

const COLLECTIONS = {
  profiles: [
    ['userId', 'string', 64, true],
    ['fullName', 'string', 128, true],
    ['email', 'string', 255, true],
    ['role', 'string', 16, true],
    ['showAsContributor', 'boolean', null, false],
    ['avatarUrl', 'string', 512, false],
  ],
  courses: [
    ['courseCode', 'string', 32, true],
    ['title', 'string', 255, true],
    ['subject', 'string', 128, true],
    ['role', 'string', 16, true],
    ['longDescription', 'string', 10000, false],
    ['sortOrder', 'integer', null, false],
    ['published', 'boolean', null, false],
  ],
  materials: [
    ['courseId', 'string', 64, true],
    ['type', 'string', 32, true],
    ['title', 'string', 255, false],
    ['url', 'string', 2000, false],
    ['youtubeId', 'string', 128, false],
    ['content', 'string', 20000, false],
    ['sortOrder', 'integer', null, false],
    ['contributorId', 'string', 64, false],
    ['showContributor', 'boolean', null, false],
    ['status', 'string', 16, true],
  ],
  contribution_requests: [
    ['userId', 'string', 64, true],
    ['targetCourseId', 'string', 64, true],
    ['type', 'string', 32, true],
    ['title', 'string', 255, false],
    ['url', 'string', 2000, false],
    ['youtubeId', 'string', 128, false],
    ['content', 'string', 20000, false],
    ['fileId', 'string', 64, false],
    ['status', 'string', 16, true],
    ['reviewerNote', 'string', 2000, false],
    ['showContributor', 'boolean', null, false],
  ],
  saved_notes: [
    ['userId', 'string', 64, true],
    ['courseId', 'string', 64, true],
    ['materialId', 'string', 64, false],
    ['note', 'string', 10000, false],
    ['title', 'string', 255, false],
  ],
  activity_events: [
    ['userId', 'string', 64, true],
    ['type', 'string', 64, true],
    ['meta', 'string', 10000, false],
  ],
  software: [
    ['name', 'string', 255, true],
    ['description', 'string', 5000, false],
    ['category', 'string', 128, false],
    ['icon', 'string', 64, false],
    ['keywords', 'string', 1000, false],
    ['downloadLink', 'string', 2000, false],
    ['featured', 'boolean', null, false],
    ['legacyId', 'string', 64, false],
  ],
  donors: [
    ['name', 'string', 255, true],
    ['email', 'string', 255, false],
    ['amount', 'string', 64, false],
    ['method', 'string', 64, false],
    ['date', 'string', 64, false],
  ],
  resource_contributors: [
    ['name', 'string', 255, true],
    ['email', 'string', 255, false],
    ['resource', 'string', 1000, false],
    ['date', 'string', 64, false],
    ['userId', 'string', 64, false],
  ],
  updates: [
    ['type', 'string', 64, true],
    ['title', 'string', 255, true],
    ['date', 'string', 64, false],
    ['description', 'string', 10000, false],
    ['image', 'string', 1000, false],
    ['author', 'string', 255, false],
    ['legacyId', 'string', 64, false],
  ],
  jobs: [
    ['title', 'string', 255, true],
    ['company', 'string', 255, false],
    ['location', 'string', 255, false],
    ['applyLink', 'string', 2000, false],
    ['legacyId', 'string', 64, false],
  ],
  simulators: [
    ['simId', 'string', 64, true],
    ['title', 'string', 255, true],
    ['category', 'string', 128, false],
    ['source', 'string', 128, false],
    ['description', 'string', 5000, false],
    ['tags', 'string', 2000, false],
    ['embedType', 'string', 32, true],
    ['src', 'string', 2000, false],
  ],
  competitions: [
    ['title', 'string', 255, true],
    ['description', 'string', 20000, false],
    ['rules', 'string', 20000, false],
    ['prizes', 'string', 5000, false],
    ['type', 'string', 16, true],
    ['maxTeamSize', 'integer', null, false],
    ['deadline', 'string', 64, false],
    ['registrationDeadline', 'string', 64, false],
    ['submissionStart', 'string', 64, false],
    ['submissionEnd', 'string', 64, false],
    ['customFields', 'string', 50000, false],
    ['sponsors', 'string', 50000, false],
    ['signatureUrl', 'string', 2000, false],
    ['rankingStructure', 'string', 20000, false],
    ['status', 'string', 16, true],
    ['legacyId', 'string', 64, false],
  ],
  registrations: [
    ['userId', 'string', 64, true],
    ['competitionId', 'string', 64, true],
    ['teamName', 'string', 255, false],
    ['formData', 'string', 100000, false],
    ['status', 'string', 32, true],
    ['submissionUrl', 'string', 2000, false],
    ['placement', 'integer', null, false],
    ['certificateIssued', 'boolean', null, false],
    ['certificateName', 'string', 255, false],
    ['legacyId', 'string', 64, false],
  ],
  team_members: [
    ['registrationId', 'string', 64, true],
    ['memberName', 'string', 255, false],
    ['memberEmail', 'string', 255, false],
    ['role', 'string', 32, false],
    ['legacyId', 'string', 64, false],
  ],
  otp_codes: [
    ['email', 'string', 255, true],
    ['purpose', 'string', 64, true],
    ['codeHash', 'string', 128, true],
    ['expiresAt', 'integer', null, true],
  ],
  mail_campaigns: [
    ['subject', 'string', 255, true],
    ['bodyHtml', 'string', 100000, false],
    ['segment', 'string', 64, true],
    ['status', 'string', 32, true],
    ['createdBy', 'string', 64, false],
    ['sentCount', 'integer', null, false],
  ],
  mail_logs: [
    ['campaignId', 'string', 64, false],
    ['toEmail', 'string', 255, true],
    ['subject', 'string', 255, true],
    ['status', 'string', 32, true],
    ['error', 'string', 2000, false],
    ['kind', 'string', 64, false],
  ],
  digest_prefs: [
    ['userId', 'string', 64, true],
    ['email', 'string', 255, true],
    ['weeklyDigest', 'boolean', null, false],
  ],
};

const INDEXES = {
  profiles: [
    ['userId_unique', 'unique', ['userId']],
    ['email_idx', 'key', ['email']],
  ],
  courses: [
    ['courseCode_role', 'key', ['courseCode', 'role']],
    ['role_subject', 'key', ['role', 'subject']],
    ['published_idx', 'key', ['published']],
  ],
  materials: [
    ['courseId_idx', 'key', ['courseId']],
    ['status_idx', 'key', ['status']],
  ],
  contribution_requests: [
    ['status_idx', 'key', ['status']],
    ['userId_idx', 'key', ['userId']],
  ],
  saved_notes: [['userId_idx', 'key', ['userId']]],
  activity_events: [['userId_idx', 'key', ['userId']]],
  simulators: [['simId_unique', 'unique', ['simId']]],
  competitions: [
    ['status_idx', 'key', ['status']],
    ['legacyId_idx', 'key', ['legacyId']],
  ],
  registrations: [
    ['userId_idx', 'key', ['userId']],
    ['competitionId_idx', 'key', ['competitionId']],
    ['legacyId_idx', 'key', ['legacyId']],
  ],
  team_members: [
    ['registrationId_idx', 'key', ['registrationId']],
    ['memberEmail_idx', 'key', ['memberEmail']],
  ],
  otp_codes: [['email_purpose', 'key', ['email', 'purpose']]],
  digest_prefs: [['userId_unique', 'unique', ['userId']]],
};

async function createAttr(collectionId, [key, type, size, required]) {
  const base = {
    key,
    required: Boolean(required),
    array: false,
  };
  let path;
  let body = { ...base };
  if (type === 'string') {
    path = `/databases/${DB_ID}/collections/${collectionId}/attributes/string`;
    body.size = size || 255;
  } else if (type === 'integer') {
    path = `/databases/${DB_ID}/collections/${collectionId}/attributes/integer`;
  } else if (type === 'boolean') {
    path = `/databases/${DB_ID}/collections/${collectionId}/attributes/boolean`;
  } else {
    throw new Error(`Unknown attr type ${type}`);
  }
  await ignoreExists(() => aw(path, { method: 'POST', body }));
}

async function waitAttrs(collectionId) {
  for (let i = 0; i < 60; i++) {
    const col = await aw(`/databases/${DB_ID}/collections/${collectionId}`);
    const pending = (col.attributes || []).filter((a) => a.status !== 'available');
    if (pending.length === 0) return;
    await sleep(1500);
  }
  throw new Error(`Attributes not ready for ${collectionId}`);
}

async function createIndex(collectionId, [key, type, attrs]) {
  await ignoreExists(() =>
    aw(`/databases/${DB_ID}/collections/${collectionId}/indexes`, {
      method: 'POST',
      body: {
        key,
        type,
        attributes: attrs,
        orders: attrs.map(() => 'ASC'),
      },
    })
  );
}

async function setCollectionPermissions(collectionId, readPublic) {
  const permissions = readPublic
    ? ['read("any")', 'create("label:admin")', 'update("label:admin")', 'delete("label:admin")']
    : ['read("users")', 'create("users")', 'update("users")', 'delete("users")'];
  // Server key bypasses permissions; client uses document-level + collection
  await aw(`/databases/${DB_ID}/collections/${collectionId}`, {
    method: 'PUT',
    body: {
      name: collectionId,
      permissions,
      documentSecurity: true,
      enabled: true,
    },
  });
}

async function main() {
  console.log('Creating database', DB_ID);
  await ignoreExists(() =>
    aw('/databases', {
      method: 'POST',
      body: { databaseId: DB_ID, name: 'NoteLab' },
    })
  );

  const publicRead = new Set([
    'courses',
    'materials',
    'software',
    'donors',
    'resource_contributors',
    'updates',
    'jobs',
    'simulators',
    'competitions',
  ]);

  for (const [id, attrs] of Object.entries(COLLECTIONS)) {
    console.log('Collection', id);
    await ignoreExists(() =>
      aw(`/databases/${DB_ID}/collections`, {
        method: 'POST',
        body: {
          collectionId: id,
          name: id,
          permissions: publicRead.has(id)
            ? ['read("any")', 'create("label:admin")', 'update("label:admin")', 'delete("label:admin")']
            : ['read("users")', 'create("users")', 'update("users")', 'delete("users")'],
          documentSecurity: true,
          enabled: true,
        },
      })
    );

    for (const attr of attrs) {
      await createAttr(id, attr);
      await sleep(200);
    }
    await waitAttrs(id);

    for (const idx of INDEXES[id] || []) {
      await createIndex(id, idx);
      await sleep(300);
    }
  }

  const buckets = [
    ['course-files', true],
    ['challenge-submissions', true],
    ['avatars', true],
  ];
  for (const [bucketId, publicReadBucket] of buckets) {
    console.log('Bucket', bucketId);
    await ignoreExists(() =>
      aw('/storage/buckets', {
        method: 'POST',
        body: {
          bucketId,
          name: bucketId,
          permissions: publicReadBucket
            ? ['read("any")', 'create("users")', 'update("users")', 'delete("users")']
            : ['read("users")', 'create("users")', 'update("users")', 'delete("users")'],
          fileSecurity: true,
          enabled: true,
          maximumFileSize: 50_000_000,
          allowedFileExtensions: [],
          compression: 'none',
          encryption: false,
          antivirus: false,
        },
      })
    );
  }

  console.log('Schema ready.');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
