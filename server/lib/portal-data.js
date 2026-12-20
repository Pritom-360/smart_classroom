import { aw, DB, q, ENDPOINT, PROJECT, KEY } from './guard.js';

export const C = {
  courses: 'learn_courses',
  lessons: 'learn_lessons',
  enrollments: 'learn_enrollments',
  progress: 'learn_progress',
  orders: 'learn_orders',
  coupons: 'learn_coupons',
  reviews: 'learn_reviews',
  workshops: 'workshops',
  regs: 'workshop_registrations',
  announcements: 'announcements',
  notifications: 'notifications',
  settings: 'portal_settings',
};

const ADMIN_PERMS = ['read("label:admin")', 'update("label:admin")', 'delete("label:admin")'];

export function youtubeId(value) {
  const raw = String(value || '').trim();
  if (/^[\w-]{11}$/.test(raw)) return raw;
  const match = raw.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([\w-]{11})/);
  return match ? match[1] : '';
}

export function publicCourse(doc) {
  if (!doc) return null;
  return {
    id: doc.$id,
    courseCode: doc.courseCode,
    title: doc.title,
    description: doc.description || '',
    thumbnailUrl: doc.thumbnailUrl || '',
    price: Number(doc.price || 0),
    totalLessons: Number(doc.totalLessons || 0),
    durationDays: Number(doc.durationDays || 365),
    durationText: doc.durationText || 'Self-paced',
    status: doc.status || 'active',
  };
}

export function publicLesson(doc) {
  return {
    lessonNumber: Number(doc.lessonNumber || 0),
    title: doc.title,
    duration: doc.duration || '',
  };
}

export function publicWorkshop(doc) {
  return {
    id: doc.$id,
    title: doc.title,
    description: doc.description || '',
    imageUrl: doc.imageUrl || '',
    workshopDate: doc.workshopDate || '',
    status: doc.status || 'active',
    hasRecording: Boolean(doc.recordingUrl),
  };
}

async function listAll(collectionId, queries = []) {
  const docs = [];
  let offset = 0;
  while (true) {
    const page = await aw(
      `/databases/${DB}/collections/${collectionId}/documents?` +
        [`queries[]=${q({ method: 'limit', values: [100] })}`, `queries[]=${q({ method: 'offset', values: [offset] })}`, ...queries.map((query) => `queries[]=${q(query)}`)].join('&')
    );
    docs.push(...(page.documents || []));
    if (!page.documents?.length || docs.length >= (page.total || 0)) break;
    offset += 100;
  }
  return docs;
}

export async function getSettings() {
  try {
    const doc = await aw(`/databases/${DB}/collections/${C.settings}/documents/site`);
    return {
      brandName: doc.brandName || 'SRLeague',
      currency: doc.currency || 'BDT',
      bkashNumber: doc.bkashNumber || process.env.BKASH_NUMBER || '',
      adminEmail: doc.adminEmail || process.env.ADMIN_ALERT_EMAIL || '',
      signatoryName: doc.signatoryName || 'Arup Bhowmik Pritom',
      signatoryTitle: doc.signatoryTitle || 'Founder',
    };
  } catch {
    return {
      brandName: 'SRLeague',
      currency: 'BDT',
      bkashNumber: process.env.BKASH_NUMBER || '',
      adminEmail: process.env.ADMIN_ALERT_EMAIL || '',
      signatoryName: 'Arup Bhowmik Pritom',
      signatoryTitle: 'Founder',
    };
  }
}

export async function saveSettings(data) {
  const payload = {
    brandName: String(data.brandName || 'SRLeague').slice(0, 80),
    currency: 'BDT',
    bkashNumber: String(data.bkashNumber || '').slice(0, 32),
    adminEmail: String(data.adminEmail || '').slice(0, 255),
    signatoryName: String(data.signatoryName || '').slice(0, 128),
    signatoryTitle: String(data.signatoryTitle || '').slice(0, 128),
  };
  try {
    await aw(`/databases/${DB}/collections/${C.settings}/documents/site`, {
      method: 'PATCH',
      body: { data: payload },
    });
  } catch {
    await aw(`/databases/${DB}/collections/${C.settings}/documents`, {
      method: 'POST',
      body: { documentId: 'site', data: payload, permissions: ADMIN_PERMS },
    });
  }
  return getSettings();
}

export async function listCourses(activeOnly = true) {
  const docs = await listAll(C.courses);
  return docs
    .filter((doc) => (activeOnly ? doc.status === 'active' : true))
    .map(publicCourse)
    .sort((a, b) => a.title.localeCompare(b.title));
}

export async function courseByCode(code) {
  const docs = await listAll(C.courses, [{ method: 'equal', attribute: 'courseCode', values: [code] }]);
  return docs[0] || null;
}

export async function lessonsFor(code) {
  const docs = await listAll(C.lessons, [{ method: 'equal', attribute: 'courseCode', values: [code] }]);
  return docs.sort((a, b) => Number(a.lessonNumber) - Number(b.lessonNumber));
}

export async function enrollmentFor(email, code) {
  const docs = await listAll(C.enrollments, [
    { method: 'equal', attribute: 'userEmail', values: [email] },
    { method: 'equal', attribute: 'courseCode', values: [code] },
  ]);
  return docs[0] || null;
}

export async function enrollmentsFor(email) {
  return listAll(C.enrollments, [{ method: 'equal', attribute: 'userEmail', values: [email] }]);
}

export async function progressFor(email, code) {
  return listAll(C.progress, [
    { method: 'equal', attribute: 'userEmail', values: [email] },
    { method: 'equal', attribute: 'courseCode', values: [code] },
  ]);
}

export function courseProgress(lessons, progressRows) {
  const ordered = [...(lessons || [])].sort((a, b) => Number(a.lessonNumber) - Number(b.lessonNumber));
  const valid = new Set(ordered.map((lesson) => Number(lesson.lessonNumber)));
  const done = new Set();
  for (const row of progressRows || []) {
    const number = Number(row.lessonNumber ?? row);
    if (valid.has(number)) done.add(number);
  }
  const total = ordered.length;
  const completed = done.size;
  const percent = total ? Math.min(100, Math.max(0, Math.round((completed / total) * 100))) : 0;
  return { lessons: ordered, completed, total, percent, completedNumbers: [...done] };
}

export async function createEnrollment(user, code) {
  const existing = await enrollmentFor(user.email, code);
  if (existing && existing.status === 'active') return existing;
  if (existing && existing.status === 'revoked') {
    return aw(`/databases/${DB}/collections/${C.enrollments}/documents/${existing.$id}`, {
      method: 'PATCH',
      body: { data: { status: 'active', enrolledAt: Date.now(), userId: user.userId } },
    });
  }
  return aw(`/databases/${DB}/collections/${C.enrollments}/documents`, {
    method: 'POST',
    body: {
      documentId: 'unique()',
      data: {
        userId: user.userId,
        userEmail: user.email,
        courseCode: code,
        enrolledAt: Date.now(),
        status: 'active',
      },
      permissions: ADMIN_PERMS,
    },
  });
}

export function enrollmentOpen(enrollment, course) {
  if (!enrollment || enrollment.status !== 'active' || !course) return false;
  const days = Number(course.durationDays || 365);
  return Date.now() <= Number(enrollment.enrolledAt || 0) + days * 86400000;
}

export async function revokeEnrollment(doc) {
  if (!doc?.$id) return;
  await aw(`/databases/${DB}/collections/${C.enrollments}/documents/${doc.$id}`, {
    method: 'PATCH',
    body: { data: { status: 'revoked' } },
  });
}

export async function markLesson(user, code, lessonNumber) {
  const existing = await listAll(C.progress, [
    { method: 'equal', attribute: 'userEmail', values: [user.email] },
    { method: 'equal', attribute: 'courseCode', values: [code] },
    { method: 'equal', attribute: 'lessonNumber', values: [Number(lessonNumber)] },
  ]);
  if (existing[0]) return existing[0];
  return aw(`/databases/${DB}/collections/${C.progress}/documents`, {
    method: 'POST',
    body: {
      documentId: 'unique()',
      data: {
        userId: user.userId,
        userEmail: user.email,
        courseCode: code,
        lessonNumber: Number(lessonNumber),
        completedAt: Date.now(),
      },
      permissions: ADMIN_PERMS,
    },
  });
}

export async function validateCoupon(code, courseCodes, subtotal) {
  const normalized = String(code || '').trim().toUpperCase();
  if (!normalized) return { ok: false, error: 'Enter a coupon code' };
  const docs = await listAll(C.coupons, [{ method: 'equal', attribute: 'code', values: [normalized] }]);
  const coupon = docs[0];
  if (!coupon || coupon.status !== 'active') return { ok: false, error: 'Coupon is not active' };
  if (coupon.expiryDate && Date.now() > Date.parse(coupon.expiryDate)) return { ok: false, error: 'Coupon has expired' };
  if (Number(coupon.minCartValue || 0) > subtotal) return { ok: false, error: 'Cart total is below this coupon minimum' };
  if (Number(coupon.usageLimit || 0) > 0 && Number(coupon.usageCount || 0) >= Number(coupon.usageLimit)) {
    return { ok: false, error: 'Coupon usage limit reached' };
  }
  if (coupon.courseCode && !courseCodes.includes(coupon.courseCode)) {
    return { ok: false, error: 'Coupon does not apply to these courses' };
  }
  let total = subtotal;
  if (coupon.discountType === 'percentage') {
    total = Math.max(0, Math.round(subtotal * (100 - Number(coupon.discountValue || 0)) / 100));
  } else {
    total = Math.max(0, subtotal - Number(coupon.discountValue || 0));
  }
  return { ok: true, coupon, total, discount: subtotal - total };
}

export async function bumpCoupon(coupon) {
  if (!coupon?.$id) return;
  await aw(`/databases/${DB}/collections/${C.coupons}/documents/${coupon.$id}`, {
    method: 'PATCH',
    body: { data: { usageCount: Number(coupon.usageCount || 0) + 1 } },
  });
}

export async function createOrder(data) {
  return aw(`/databases/${DB}/collections/${C.orders}/documents`, {
    method: 'POST',
    body: { documentId: 'unique()', data, permissions: ADMIN_PERMS },
  });
}

export async function sendMail(to, subject, html, bccOrOpts) {
  const opts = bccOrOpts && typeof bccOrOpts === 'object' ? bccOrOpts : { bcc: bccOrOpts };
  const { sendGovernedMail } = await import('./mail-governor.js');
  const result = await sendGovernedMail({
    to,
    subject,
    html,
    bcc: opts.bcc,
    tier: opts.tier || 'EVENT',
  });
  return result.ok;
}

export async function profileEmails() {
  const docs = await listAll('profiles');
  return [...new Set(docs.map((doc) => String(doc.email || '').toLowerCase()).filter((email) => email.includes('@')))];
}

export async function fanOutNotification(message, link) {
  const emails = await profileEmails();
  for (const email of emails) {
    await aw(`/databases/${DB}/collections/${C.notifications}/documents`, {
      method: 'POST',
      body: {
        documentId: 'unique()',
        data: { userEmail: email, message: String(message).slice(0, 900), link: link || '', isRead: false },
        permissions: ADMIN_PERMS,
      },
    });
  }
  return emails.length;
}

export async function notifyOne(email, message, link) {
  await aw(`/databases/${DB}/collections/${C.notifications}/documents`, {
    method: 'POST',
    body: {
      documentId: 'unique()',
      data: { userEmail: email, message: String(message).slice(0, 900), link: link || '', isRead: false },
      permissions: ADMIN_PERMS,
    },
  });
}

export async function saveImage(dataUrl) {
  if (!dataUrl) return '';
  if (/^https:\/\//i.test(dataUrl)) return dataUrl.slice(0, 1000);
  const match = String(dataUrl).match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/i);
  if (!match || !KEY) return '';
  const bytes = Buffer.from(match[2], 'base64');
  if (bytes.length > 1500000) {
    const err = new Error('Image must be under 1.5 MB');
    err.status = 400;
    throw err;
  }
  const fileId = `f${Date.now().toString(36)}`;
  const form = new FormData();
  form.append('fileId', fileId);
  form.append('file', new Blob([bytes], { type: match[1] }), 'upload.jpg');
  const res = await fetch(`${ENDPOINT}/storage/buckets/course-files/files`, {
    method: 'POST',
    headers: { 'X-Appwrite-Project': PROJECT, 'X-Appwrite-Key': KEY },
    body: form,
  });
  if (!res.ok) return '';
  return `${ENDPOINT}/storage/buckets/course-files/files/${fileId}/view?project=${PROJECT}`;
}

export async function saveCv(dataUrl) {
  if (!dataUrl) return '';
  if (/^https:\/\//i.test(dataUrl)) return dataUrl.slice(0, 1000);
  const match = String(dataUrl).match(/^data:(application\/pdf);base64,(.+)$/i);
  if (!match || !KEY) return '';
  const bytes = Buffer.from(match[2], 'base64');
  if (bytes.length > 1500000) {
    const err = new Error('CV must be under 1.5 MB');
    err.status = 400;
    throw err;
  }
  const fileId = `cv${Date.now().toString(36)}`;
  const form = new FormData();
  form.append('fileId', fileId);
  form.append('file', new Blob([bytes], { type: 'application/pdf' }), 'cv.pdf');
  const res = await fetch(`${ENDPOINT}/storage/buckets/course-files/files`, {
    method: 'POST',
    headers: { 'X-Appwrite-Project': PROJECT, 'X-Appwrite-Key': KEY },
    body: form,
  });
  if (!res.ok) return '';
  return `${ENDPOINT}/storage/buckets/course-files/files/${fileId}/view?project=${PROJECT}`;
}

export async function upsertDoc(collectionId, id, data) {
  if (id) {
    return aw(`/databases/${DB}/collections/${collectionId}/documents/${id}`, {
      method: 'PATCH',
      body: { data },
    });
  }
  const ownerId = collectionId === 'registrations' ? String(data.userId || '') : '';
  const permissions = ownerId
    ? [`read("user:${ownerId}")`, `update("user:${ownerId}")`, 'read("label:admin")', 'update("label:admin")', 'delete("label:admin")']
    : ADMIN_PERMS;
  return aw(`/databases/${DB}/collections/${collectionId}/documents`, {
    method: 'POST',
    body: { documentId: 'unique()', data, permissions },
  });
}

export async function removeDoc(collectionId, id) {
  await aw(`/databases/${DB}/collections/${collectionId}/documents/${id}`, { method: 'DELETE' });
}

export { listAll, ADMIN_PERMS };
