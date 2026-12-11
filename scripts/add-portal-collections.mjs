/**
 * Add Course portal + Workshop collections. Does not touch existing collections.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
for (const line of fs.readFileSync(path.join(__dirname, '.env'), 'utf8').split(/\r?\n/)) {
  const match = line.match(/^([^#=\s]+)\s*=\s*(.*)$/);
  if (!match) continue;
  let value = match[2].trim();
  if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
    value = value.slice(1, -1);
  }
  if (!process.env[match[1]]) process.env[match[1]] = value;
}

const ENDPOINT = process.env.APPWRITE_ENDPOINT;
const PROJECT = process.env.APPWRITE_PROJECT_ID;
const KEY = process.env.APPWRITE_API_KEY;
const DB = process.env.APPWRITE_DATABASE_ID || 'notelab';
const PERMS = [
  'read("label:admin")',
  'create("label:admin")',
  'update("label:admin")',
  'delete("label:admin")',
];

async function aw(urlPath, { method = 'GET', body } = {}) {
  const res = await fetch(`${ENDPOINT}${urlPath}`, {
    method,
    headers: {
      'X-Appwrite-Project': PROJECT,
      'X-Appwrite-Key': KEY,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.message || `${res.status}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

async function ignoreExists(fn) {
  try {
    return await fn();
  } catch (error) {
    if (error.status === 409) return null;
    throw error;
  }
}

const COLLECTIONS = {
  learn_courses: [
    ['courseCode', 'string', 32, true],
    ['title', 'string', 255, true],
    ['description', 'string', 8000, false],
    ['thumbnailUrl', 'string', 1000, false],
    ['price', 'integer', null, true],
    ['totalLessons', 'integer', null, false],
    ['durationDays', 'integer', null, false],
    ['durationText', 'string', 64, false],
    ['status', 'string', 16, true],
  ],
  learn_lessons: [
    ['courseCode', 'string', 32, true],
    ['lessonNumber', 'integer', null, true],
    ['title', 'string', 255, true],
    ['videoUrl', 'string', 500, false],
    ['duration', 'string', 32, false],
  ],
  learn_enrollments: [
    ['userId', 'string', 64, true],
    ['userEmail', 'string', 255, true],
    ['courseCode', 'string', 32, true],
    ['enrolledAt', 'integer', null, true],
    ['status', 'string', 16, true],
  ],
  learn_progress: [
    ['userId', 'string', 64, true],
    ['userEmail', 'string', 255, true],
    ['courseCode', 'string', 32, true],
    ['lessonNumber', 'integer', null, true],
    ['completedAt', 'integer', null, true],
  ],
  learn_orders: [
    ['userName', 'string', 128, true],
    ['userEmail', 'string', 255, true],
    ['userPhone', 'string', 32, false],
    ['courseCodes', 'string', 500, true],
    ['transactionId', 'string', 64, true],
    ['promoCode', 'string', 32, false],
    ['paymentMethod', 'string', 16, true],
    ['totalPaid', 'integer', null, true],
    ['status', 'string', 16, true],
  ],
  learn_coupons: [
    ['code', 'string', 32, true],
    ['courseCode', 'string', 32, false],
    ['discountType', 'string', 16, true],
    ['discountValue', 'integer', null, true],
    ['minCartValue', 'integer', null, false],
    ['usageLimit', 'integer', null, false],
    ['usageCount', 'integer', null, false],
    ['expiryDate', 'string', 40, false],
    ['status', 'string', 16, true],
  ],
  learn_reviews: [
    ['userEmail', 'string', 255, true],
    ['courseCode', 'string', 32, true],
    ['rating', 'integer', null, true],
    ['reviewText', 'string', 2000, false],
    ['improvementText', 'string', 2000, false],
    ['isFeatured', 'boolean', null, false],
  ],
  workshops: [
    ['title', 'string', 255, true],
    ['description', 'string', 8000, false],
    ['imageUrl', 'string', 1000, false],
    ['workshopDate', 'string', 40, true],
    ['meetingLink', 'string', 500, false],
    ['recordingUrl', 'string', 500, false],
    ['status', 'string', 16, true],
  ],
  workshop_registrations: [
    ['email', 'string', 255, true],
    ['workshopId', 'string', 64, true],
    ['status', 'string', 16, true],
    ['reminderSent', 'boolean', null, false],
  ],
  announcements: [
    ['title', 'string', 255, true],
    ['message', 'string', 5000, true],
    ['imageUrl', 'string', 1000, false],
    ['actionUrl', 'string', 500, false],
    ['startDate', 'string', 40, true],
    ['endDate', 'string', 40, true],
    ['status', 'string', 16, true],
  ],
  notifications: [
    ['userEmail', 'string', 255, true],
    ['message', 'string', 1000, true],
    ['link', 'string', 500, false],
    ['isRead', 'boolean', null, false],
  ],
  portal_settings: [
    ['brandName', 'string', 80, true],
    ['currency', 'string', 8, true],
    ['bkashNumber', 'string', 32, false],
    ['adminEmail', 'string', 255, false],
    ['signatoryName', 'string', 128, false],
    ['signatoryTitle', 'string', 128, false],
  ],
};

const INDEXES = {
  learn_courses: [['course_code', 'unique', ['courseCode']]],
  learn_lessons: [['lesson_unique', 'unique', ['courseCode', 'lessonNumber']]],
  learn_enrollments: [['enroll_unique', 'unique', ['userEmail', 'courseCode']]],
  learn_progress: [['progress_unique', 'unique', ['userEmail', 'courseCode', 'lessonNumber']]],
  learn_orders: [['trx_unique', 'unique', ['transactionId']]],
  learn_coupons: [['coupon_code', 'unique', ['code']]],
  learn_reviews: [['review_unique', 'unique', ['userEmail', 'courseCode']]],
  workshop_registrations: [['ws_reg_unique', 'unique', ['email', 'workshopId']]],
  notifications: [['note_email', 'key', ['userEmail']]],
};

async function createAttr(collectionId, [key, type, size, required]) {
  const body = { key, required: Boolean(required), array: false };
  let urlPath = `/databases/${DB}/collections/${collectionId}/attributes/${type}`;
  if (type === 'string') body.size = size || 255;
  await ignoreExists(() => aw(urlPath, { method: 'POST', body }));
}

async function waitAttrs(collectionId) {
  for (let i = 0; i < 40; i++) {
    const col = await aw(`/databases/${DB}/collections/${collectionId}`);
    const pending = (col.attributes || []).filter((attr) => attr.status && attr.status !== 'available');
    if (!pending.length) return;
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
}

for (const [id, attrs] of Object.entries(COLLECTIONS)) {
  console.log('collection', id);
  await ignoreExists(() =>
    aw(`/databases/${DB}/collections`, {
      method: 'POST',
      body: {
        collectionId: id,
        name: id,
        permissions: PERMS,
        documentSecurity: true,
        enabled: true,
      },
    })
  );
  for (const attr of attrs) await createAttr(id, attr);
  await waitAttrs(id);
  for (const [key, type, attributes] of INDEXES[id] || []) {
    await ignoreExists(() =>
      aw(`/databases/${DB}/collections/${id}/indexes`, {
        method: 'POST',
        body: { key, type, attributes, orders: attributes.map(() => 'ASC') },
      })
    );
  }
}

await ignoreExists(() =>
  aw('/storage/buckets', {
    method: 'POST',
    body: {
      bucketId: 'portal-images',
      name: 'portal-images',
      permissions: ['read("any")', 'create("label:admin")', 'update("label:admin")', 'delete("label:admin")'],
      fileSecurity: false,
      enabled: true,
      maximumFileSize: 5000000,
      allowedFileExtensions: ['jpg', 'jpeg', 'png', 'webp'],
      compression: 'none',
      encryption: false,
      antivirus: false,
    },
  })
);

await ignoreExists(() =>
  aw(`/databases/${DB}/collections/portal_settings/documents`, {
    method: 'POST',
    body: {
      documentId: 'site',
      data: {
        brandName: 'NoteLab',
        currency: 'BDT',
        bkashNumber: '',
        adminEmail: '',
        signatoryName: 'Arup Bhowmik Pritom',
        signatoryTitle: 'Founder',
      },
      permissions: PERMS,
    },
  })
);

console.log('portal collections ready');
