/**
 * Copy the second Supabase project into Appwrite.
 * Password hashes are imported as bcrypt. Plain passwords are never printed or stored in a file.
 */
import { aw, DB_ID, sleep } from './appwrite-client.mjs';

const URL = process.env.SUPABASE_URL;
const KEY = process.env.SUPABASE_SECRET_KEY;
if (!URL || !KEY) {
  console.error('Supabase env missing');
  process.exit(1);
}

const sbHeaders = { apikey: KEY, Authorization: `Bearer ${KEY}` };
const PRIVATE = ['read("label:admin")', 'update("label:admin")', 'delete("label:admin")'];
const PUBLIC_READ = ['read("any")', 'update("label:admin")', 'delete("label:admin")'];

function q(obj) {
  return encodeURIComponent(JSON.stringify(obj));
}
function safe(error) {
  return String(error.message || error).replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+/gi, '[email]');
}
function emailOf(value) {
  return String(value || '').trim().toLowerCase();
}
function num(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}
function iso(value) {
  if (!value) return '';
  const time = Date.parse(value);
  return Number.isFinite(time) ? new Date(time).toISOString() : String(value);
}

async function sb(table, select = '*') {
  const res = await fetch(`${URL}/rest/v1/${table}?select=${encodeURIComponent(select)}`, { headers: sbHeaders });
  if (!res.ok) throw new Error(`${table} ${res.status}`);
  return res.json();
}

async function findOne(collection, attribute, value) {
  const page = await aw(
    `/databases/${DB_ID}/collections/${collection}/documents?queries[]=${q({
      method: 'equal',
      attribute,
      values: [value],
    })}&queries[]=${q({ method: 'limit', values: [1] })}`
  );
  return page.documents?.[0] || null;
}

async function findUser(email) {
  const page = await aw(
    `/users?queries[]=${q({ method: 'equal', attribute: 'email', values: [email] })}&queries[]=${q({
      method: 'limit',
      values: [1],
    })}`
  );
  return page.users?.[0] || null;
}

const stats = {};
function bump(key) {
  stats[key] = (stats[key] || 0) + 1;
}

const users = await sb('users', 'id,name,email,password,role,status');
for (const row of users) {
  const email = emailOf(row.email);
  const hash = String(row.password || '');
  if (!email.includes('@') || !hash.startsWith('$2')) {
    bump('usersSkipped');
    continue;
  }
  let account = await findUser(email);
  if (!account) {
    try {
      account = await aw('/users/bcrypt', {
        method: 'POST',
        body: {
          userId: String(row.id),
          email,
          password: hash,
          name: String(row.name || 'Student').slice(0, 128),
        },
      });
      bump('usersCreated');
    } catch (error) {
      if (error.status === 409) {
        account = await findUser(email);
        bump('usersExists');
      } else {
        bump('usersFailed');
        console.warn('user', safe(error));
        continue;
      }
    }
  } else bump('usersExists');
  if (!account?.$id) continue;

  const active = String(row.status || 'active') === 'active';
  await aw(`/users/${account.$id}/verification`, {
    method: 'PATCH',
    body: { emailVerification: active },
  }).catch(() => bump('verifyFailed'));
  if (row.role === 'admin') {
    await aw(`/users/${account.$id}/labels`, { method: 'PUT', body: { labels: ['admin'] } }).catch((error) =>
      console.warn('label', safe(error))
    );
  }

  const profile = await findOne('profiles', 'email', email);
  const profileData = {
    userId: account.$id,
    fullName: String(row.name || 'Student').slice(0, 128),
    email,
    role: row.role === 'admin' ? 'admin' : 'user',
    showAsContributor: true,
    avatarUrl: profile?.avatarUrl || '',
  };
  if (profile) {
    await aw(`/databases/${DB_ID}/collections/profiles/documents/${profile.$id}`, {
      method: 'PATCH',
      body: { data: profileData },
    });
    bump('profilesUpdated');
  } else {
    await aw(`/databases/${DB_ID}/collections/profiles/documents`, {
      method: 'POST',
      body: {
        documentId: 'unique()',
        data: profileData,
        permissions: [
          'read("users")',
          `read("user:${account.$id}")`,
          `update("user:${account.$id}")`,
          `delete("user:${account.$id}")`,
          'update("label:admin")',
          'delete("label:admin")',
        ],
      },
    });
    bump('profilesCreated');
  }
  await sleep(40);
}

const courses = await sb('courses');
for (const row of courses) {
  const code = String(row.course_code || '').trim();
  if (!code) continue;
  const existing = await findOne('learn_courses', 'courseCode', code);
  const data = {
    courseCode: code,
    title: String(row.title || code).slice(0, 255),
    description: String(row.description || '').slice(0, 7900),
    thumbnailUrl: String(row.thumbnail_url || '').slice(0, 1000),
    price: Math.max(0, num(row.price)),
    totalLessons: Math.max(0, num(row.total_lessons)),
    durationDays: Math.max(1, num(row.duration_days, 365)),
    durationText: String(row.duration_text || 'Self-paced').slice(0, 64),
    status: row.status === 'suspended' ? 'suspended' : 'active',
  };
  if (existing) {
    await aw(`/databases/${DB_ID}/collections/learn_courses/documents/${existing.$id}`, {
      method: 'PATCH',
      body: { data },
    });
    bump('coursesUpdated');
  } else {
    await aw(`/databases/${DB_ID}/collections/learn_courses/documents`, {
      method: 'POST',
      body: { documentId: 'unique()', data, permissions: PUBLIC_READ },
    });
    bump('coursesCreated');
  }
}

const lessons = await sb('lessons');
for (const row of lessons) {
  const code = String(row.course_code || '').trim();
  const lessonNumber = num(row.lesson_number, 0);
  if (!code || !lessonNumber) continue;
  const page = await aw(
    `/databases/${DB_ID}/collections/learn_lessons/documents?queries[]=${q({
      method: 'equal',
      attribute: 'courseCode',
      values: [code],
    })}&queries[]=${q({ method: 'equal', attribute: 'lessonNumber', values: [lessonNumber] })}&queries[]=${q({
      method: 'limit',
      values: [1],
    })}`
  );
  const data = {
    courseCode: code,
    lessonNumber,
    title: String(row.title || `Lesson ${lessonNumber}`).slice(0, 255),
    videoUrl: String(row.video_url || '').slice(0, 500),
    duration: String(row.duration || '').slice(0, 32),
  };
  if (page.documents?.[0]) {
    await aw(`/databases/${DB_ID}/collections/learn_lessons/documents/${page.documents[0].$id}`, {
      method: 'PATCH',
      body: { data },
    });
    bump('lessonsUpdated');
  } else {
    await aw(`/databases/${DB_ID}/collections/learn_lessons/documents`, {
      method: 'POST',
      body: { documentId: 'unique()', data, permissions: PRIVATE },
    });
    bump('lessonsCreated');
  }
}

const notes = await sb('hand_notes', 'title,course_code,file_url');
let noteNumber = 900;
for (const row of notes) {
  const code = String(row.course_code || '').trim();
  if (!code || !row.file_url) continue;
  noteNumber += 1;
  const page = await aw(
    `/databases/${DB_ID}/collections/learn_lessons/documents?queries[]=${q({
      method: 'equal',
      attribute: 'courseCode',
      values: [code],
    })}&queries[]=${q({ method: 'equal', attribute: 'title', values: [String(row.title || 'Hand note')] })}&queries[]=${q({
      method: 'limit',
      values: [1],
    })}`
  );
  if (page.documents?.[0]) {
    bump('notesSkipped');
    continue;
  }
  await aw(`/databases/${DB_ID}/collections/learn_lessons/documents`, {
    method: 'POST',
    body: {
      documentId: 'unique()',
      data: {
        courseCode: code,
        lessonNumber: noteNumber,
        title: String(row.title || 'Hand note').slice(0, 255),
        videoUrl: String(row.file_url).slice(0, 500),
        duration: 'PDF',
      },
      permissions: PRIVATE,
    },
  });
  bump('notesCreated');
}

const workshopMap = new Map();
const workshops = await sb('workshops');
for (const row of workshops) {
  const title = String(row.title || '').slice(0, 255);
  if (!title) continue;
  const existing = await findOne('workshops', 'title', title);
  const data = {
    title,
    description: String(row.description || '').slice(0, 7900),
    imageUrl: String(row.image_url || '').slice(0, 1000),
    workshopDate: iso(row.workshop_date) || new Date().toISOString(),
    meetingLink: String(row.meeting_link || '').slice(0, 500),
    recordingUrl: String(row.recording_url || '').slice(0, 500),
    status: row.status === 'archived' ? 'archived' : 'active',
  };
  let id = existing?.$id;
  if (existing) {
    await aw(`/databases/${DB_ID}/collections/workshops/documents/${existing.$id}`, {
      method: 'PATCH',
      body: { data },
    });
    bump('workshopsUpdated');
  } else {
    const doc = await aw(`/databases/${DB_ID}/collections/workshops/documents`, {
      method: 'POST',
      body: { documentId: 'unique()', data, permissions: PRIVATE },
    });
    id = doc.$id;
    bump('workshopsCreated');
  }
  workshopMap.set(row.id, id);
}

const regs = await sb('workshop_registrations', 'workshop_id,email,reminder_sent');
for (const row of regs) {
  const email = emailOf(row.email);
  const workshopId = workshopMap.get(row.workshop_id);
  if (!email || !workshopId) {
    bump('regsSkipped');
    continue;
  }
  const page = await aw(
    `/databases/${DB_ID}/collections/workshop_registrations/documents?queries[]=${q({
      method: 'equal',
      attribute: 'email',
      values: [email],
    })}&queries[]=${q({ method: 'equal', attribute: 'workshopId', values: [workshopId] })}&queries[]=${q({
      method: 'limit',
      values: [1],
    })}`
  );
  if (page.documents?.[0]) {
    bump('regsSkipped');
    continue;
  }
  await aw(`/databases/${DB_ID}/collections/workshop_registrations/documents`, {
    method: 'POST',
    body: {
      documentId: 'unique()',
      data: { email, workshopId, status: 'REGISTERED', reminderSent: Boolean(row.reminder_sent) },
      permissions: PRIVATE,
    },
  });
  bump('regsCreated');
}

const progress = await sb('user_progress', 'user_email,course_code,lesson_number,completed_at');
for (const row of progress) {
  const email = emailOf(row.user_email);
  const code = String(row.course_code || '').trim();
  const lessonNumber = num(row.lesson_number);
  if (!email || !code) continue;
  const account = await findUser(email);
  const page = await aw(
    `/databases/${DB_ID}/collections/learn_progress/documents?queries[]=${q({
      method: 'equal',
      attribute: 'userEmail',
      values: [email],
    })}&queries[]=${q({ method: 'equal', attribute: 'courseCode', values: [code] })}&queries[]=${q({
      method: 'equal',
      attribute: 'lessonNumber',
      values: [lessonNumber],
    })}&queries[]=${q({ method: 'limit', values: [1] })}`
  );
  if (page.documents?.[0]) {
    bump('progressSkipped');
    continue;
  }
  await aw(`/databases/${DB_ID}/collections/learn_progress/documents`, {
    method: 'POST',
    body: {
      documentId: 'unique()',
      data: {
        userId: account?.$id || email,
        userEmail: email,
        courseCode: code,
        lessonNumber,
        completedAt: Date.parse(row.completed_at) || Date.now(),
      },
      permissions: PRIVATE,
    },
  });
  bump('progressCreated');
}

const reviews = await sb('course_reviews', 'user_email,course_code,rating,comment,suggestions');
for (const row of reviews) {
  const email = emailOf(row.user_email);
  const code = String(row.course_code || '').trim();
  if (!email || !code) continue;
  const page = await aw(
    `/databases/${DB_ID}/collections/learn_reviews/documents?queries[]=${q({
      method: 'equal',
      attribute: 'userEmail',
      values: [email],
    })}&queries[]=${q({ method: 'equal', attribute: 'courseCode', values: [code] })}&queries[]=${q({
      method: 'limit',
      values: [1],
    })}`
  );
  const data = {
    userEmail: email,
    courseCode: code,
    rating: Math.min(5, Math.max(1, num(row.rating, 5))),
    reviewText: String(row.comment || '').slice(0, 1800),
    improvementText: String(row.suggestions || '').slice(0, 1800),
    isFeatured: false,
  };
  if (page.documents?.[0]) {
    await aw(`/databases/${DB_ID}/collections/learn_reviews/documents/${page.documents[0].$id}`, {
      method: 'PATCH',
      body: { data },
    });
    bump('reviewsUpdated');
  } else {
    await aw(`/databases/${DB_ID}/collections/learn_reviews/documents`, {
      method: 'POST',
      body: { documentId: 'unique()', data, permissions: PRIVATE },
    });
    bump('reviewsCreated');
  }
}

const announcements = await sb('announcements');
for (const row of announcements) {
  const title = String(row.title || '').slice(0, 255);
  if (!title) continue;
  const existing = await findOne('announcements', 'title', title);
  const data = {
    title,
    message: String(row.message || '').slice(0, 4900),
    imageUrl: String(row.image_url || '').slice(0, 1000),
    actionUrl: String(row.action_url || '').slice(0, 500),
    startDate: iso(row.start_date) || new Date().toISOString(),
    endDate: iso(row.end_date) || new Date(Date.now() + 7 * 86400000).toISOString(),
    status: row.status === 'inactive' ? 'inactive' : 'active',
  };
  if (existing) {
    await aw(`/databases/${DB_ID}/collections/announcements/documents/${existing.$id}`, {
      method: 'PATCH',
      body: { data },
    });
    bump('announcementsUpdated');
  } else {
    await aw(`/databases/${DB_ID}/collections/announcements/documents`, {
      method: 'POST',
      body: { documentId: 'unique()', data, permissions: PRIVATE },
    });
    bump('announcementsCreated');
  }
}

const notesFeed = await sb('notifications', 'user_email,message,link,is_read');
for (const row of notesFeed) {
  const email = emailOf(row.user_email);
  const message = String(row.message || '').slice(0, 900);
  if (!email || !message) continue;
  const page = await aw(
    `/databases/${DB_ID}/collections/notifications/documents?queries[]=${q({
      method: 'equal',
      attribute: 'userEmail',
      values: [email],
    })}&queries[]=${q({ method: 'equal', attribute: 'message', values: [message] })}&queries[]=${q({
      method: 'limit',
      values: [1],
    })}`
  );
  if (page.documents?.[0]) {
    bump('notificationsSkipped');
    continue;
  }
  await aw(`/databases/${DB_ID}/collections/notifications/documents`, {
    method: 'POST',
    body: {
      documentId: 'unique()',
      data: { userEmail: email, message, link: String(row.link || '').slice(0, 500), isRead: Boolean(row.is_read) },
      permissions: PRIVATE,
    },
  });
  bump('notificationsCreated');
}

console.log(JSON.stringify(stats, null, 2));
console.log('otp rows and support messages were left in Supabase. They are not student learning records.');
