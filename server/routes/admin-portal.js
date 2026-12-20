import { aw, DB, fail, requireAdmin } from '../lib/guard.js';
import { guardRequest } from '../lib/shield.js';
import {
  C,
  courseByCode,
  createEnrollment,
  fanOutNotification,
  getSettings,
  lessonsFor,
  listAll,
  notifyOne,
  publicCourse,
  removeDoc,
  saveImage,
  saveSettings,
  sendMail,
  upsertDoc,
} from '../lib/portal-data.js';

async function renumberLessons(courseCode) {
  const lessons = await lessonsFor(courseCode);
  for (let index = 0; index < lessons.length; index++) {
    await upsertDoc(C.lessons, lessons[index].$id, { lessonNumber: 1000 + index });
  }
  for (let index = 0; index < lessons.length; index++) {
    await upsertDoc(C.lessons, lessons[index].$id, { lessonNumber: index + 1 });
  }
  const course = await courseByCode(courseCode);
  if (course) await upsertDoc(C.courses, course.$id, { totalLessons: lessons.length });
}

function cleanCourse(body) {
  return {
    courseCode: String(body.courseCode || '').trim().toUpperCase().slice(0, 32),
    title: String(body.title || '').slice(0, 255),
    description: String(body.description || '').slice(0, 7900),
    thumbnailUrl: body.thumbnailUrl || '',
    price: Math.max(0, Number(body.price || 0)),
    totalLessons: Math.max(0, Number(body.totalLessons || 0)),
    durationDays: Math.max(1, Number(body.durationDays || 365)),
    durationText: String(body.durationText || 'Self-paced').slice(0, 64),
    status: body.status === 'suspended' ? 'suspended' : 'active',
  };
}

export default async function handler(req, res) {
  if (!(await guardRequest(req, res))) return;
  const admin = await requireAdmin(req);
  if (!admin.ok) {
    fail(res, admin.status, admin.error);
    return;
  }
  try {
    if (req.method === 'GET') {
      const [courses, lessons, orders, coupons, workshops, regs, announcements, settings, profiles] = await Promise.all([
        listAll(C.courses),
        listAll(C.lessons),
        listAll(C.orders),
        listAll(C.coupons),
        listAll(C.workshops),
        listAll(C.regs),
        listAll(C.announcements),
        getSettings(),
        listAll('profiles'),
      ]);
      const enrollments = await listAll(C.enrollments);
      res.status(200).json({
        courses: courses.map((doc) => ({ ...publicCourse(doc), id: doc.$id })),
        lessons: lessons.map((doc) => ({
          id: doc.$id,
          courseCode: doc.courseCode,
          lessonNumber: doc.lessonNumber,
          title: doc.title,
          videoUrl: doc.videoUrl || '',
          duration: doc.duration || '',
        })),
        orders: orders.map((doc) => ({
          id: doc.$id,
          userName: doc.userName,
          userEmail: doc.userEmail,
          userPhone: doc.userPhone,
          courseCodes: doc.courseCodes,
          transactionId: doc.transactionId,
          promoCode: doc.promoCode,
          paymentMethod: doc.paymentMethod,
          totalPaid: doc.totalPaid,
          status: doc.status,
          createdAt: doc.$createdAt,
        })),
        coupons: coupons.map((doc) => ({ ...doc, id: doc.$id })),
        workshops: workshops.map((doc) => ({ ...doc, id: doc.$id, meetingLink: doc.meetingLink || '', recordingUrl: doc.recordingUrl || '' })),
        registrationCounts: regs.reduce((map, row) => {
          map[row.workshopId] = (map[row.workshopId] || 0) + 1;
          return map;
        }, {}),
        registrations: regs.map((doc) => ({
          id: doc.$id,
          workshopId: doc.workshopId,
          userEmail: doc.email || doc.userEmail || '',
          userName: doc.userName || doc.name || doc.email || '',
          userPhone: doc.userPhone || doc.phone || '',
          status: doc.status || '',
        })),
        announcements: announcements.map((doc) => ({ ...doc, id: doc.$id })),
        students: profiles.map((doc) => ({
          email: doc.email,
          name: doc.fullName || doc.email,
          courses: enrollments.filter((row) => row.userEmail === String(doc.email || '').toLowerCase() && row.status === 'active').map((row) => row.courseCode),
        })),
        settings,
      });
      return;
    }

    if (req.method !== 'POST') {
      fail(res, 405, 'Method not allowed');
      return;
    }
    const body = req.body || {};
    const op = body.op;

    if (op === 'settings') {
      res.status(200).json(await saveSettings(body));
      return;
    }

    if (op === 'course.save') {
      const data = cleanCourse(body);
      if (!data.courseCode || !data.title) {
        fail(res, 400, 'Course code and title are required');
        return;
      }
      if (body.imageData) data.thumbnailUrl = await saveImage(body.imageData);
      const existing = body.id ? null : await courseByCode(data.courseCode);
      const saved = await upsertDoc(C.courses, body.id || existing?.$id || '', data);
      const count = (await lessonsFor(data.courseCode)).length;
      if (count !== data.totalLessons) {
        await aw(`/databases/${DB}/collections/${C.courses}/documents/${saved.$id}`, {
          method: 'PATCH',
          body: { data: { totalLessons: count || data.totalLessons } },
        });
      }
      res.status(200).json({ ok: true, id: saved.$id });
      return;
    }

    if (op === 'course.delete') {
      const course = (await listAll(C.courses)).find((doc) => doc.$id === body.id);
      if (course) {
        const lessons = await lessonsFor(course.courseCode);
        for (const lesson of lessons) await removeDoc(C.lessons, lesson.$id);
      }
      await removeDoc(C.courses, body.id);
      res.status(200).json({ ok: true });
      return;
    }

    if (op === 'course.status') {
      await upsertDoc(C.courses, body.id, { status: body.status === 'suspended' ? 'suspended' : 'active' });
      res.status(200).json({ ok: true });
      return;
    }

    if (op === 'lesson.save') {
      const data = {
        courseCode: String(body.courseCode || '').toUpperCase(),
        lessonNumber: Number(body.lessonNumber || 1),
        title: String(body.title || '').slice(0, 255),
        videoUrl: String(body.videoUrl || '').slice(0, 500),
        duration: String(body.duration || '').slice(0, 32),
      };
      await upsertDoc(C.lessons, body.id || '', data);
      await renumberLessons(data.courseCode);
      res.status(200).json({ ok: true });
      return;
    }

    if (op === 'lesson.delete') {
      const lesson = (await listAll(C.lessons)).find((doc) => doc.$id === body.id);
      await removeDoc(C.lessons, body.id);
      if (lesson) await renumberLessons(lesson.courseCode);
      res.status(200).json({ ok: true });
      return;
    }

    if (op === 'lesson.reorder') {
      const code = String(body.courseCode || '').toUpperCase();
      const ids = Array.isArray(body.ids) ? body.ids.map(String) : [];
      const lessons = await lessonsFor(code);
      const byId = new Map(lessons.map((lesson) => [lesson.$id, lesson]));
      const ordered = ids.map((id) => byId.get(id)).filter(Boolean);
      if (!code || ordered.length !== lessons.length) {
        fail(res, 400, 'Send every lesson id for this course, in the new order');
        return;
      }
      for (let index = 0; index < ordered.length; index++) {
        await upsertDoc(C.lessons, ordered[index].$id, { lessonNumber: 1000 + index });
      }
      for (let index = 0; index < ordered.length; index++) {
        await upsertDoc(C.lessons, ordered[index].$id, { lessonNumber: index + 1 });
      }
      const course = await courseByCode(code);
      if (course) await upsertDoc(C.courses, course.$id, { totalLessons: ordered.length });
      res.status(200).json({ ok: true });
      return;
    }

    if (op === 'order.approve') {
      const orders = await listAll(C.orders);
      const order = orders.find((doc) => doc.$id === body.id);
      if (!order) {
        fail(res, 404, 'Order not found');
        return;
      }
      const codes = String(order.courseCodes || '').split(',').map((code) => code.trim()).filter(Boolean);
      for (const code of codes) {
        await createEnrollment({ userId: order.userEmail, email: String(order.userEmail).toLowerCase() }, code);
      }
      await upsertDoc(C.orders, order.$id, { status: 'APPROVED' });
      await sendMail(
        order.userEmail,
        'Your SRLeague course is unlocked',
        `<p>Hi ${order.userName},</p><p>Payment approved. Open My Courses to start.</p>`,
        { tier: 'CRITICAL' }
      );
      await notifyOne(String(order.userEmail).toLowerCase(), 'Your course is unlocked', '/my-courses');
      res.status(200).json({ ok: true });
      return;
    }

    if (op === 'order.reject') {
      await upsertDoc(C.orders, body.id, { status: 'REJECTED' });
      res.status(200).json({ ok: true });
      return;
    }

    if (op === 'access.grant' || op === 'access.revoke') {
      const email = String(body.email || '').toLowerCase();
      const code = String(body.courseCode || '').toUpperCase();
      const rows = await listAll(C.enrollments, [
        { method: 'equal', attribute: 'userEmail', values: [email] },
        { method: 'equal', attribute: 'courseCode', values: [code] },
      ]);
      if (op === 'access.revoke') {
        if (rows[0]) await upsertDoc(C.enrollments, rows[0].$id, { status: 'revoked' });
      } else if (rows[0]) {
        await upsertDoc(C.enrollments, rows[0].$id, { status: 'active', enrolledAt: Date.now() });
      } else {
        await createEnrollment({ userId: email, email }, code);
      }
      res.status(200).json({ ok: true });
      return;
    }

    if (op === 'coupon.save') {
      const data = {
        code: String(body.code || '').trim().toUpperCase().slice(0, 32),
        courseCode: String(body.courseCode || '').trim().toUpperCase().slice(0, 32),
        discountType: body.discountType === 'fixed' ? 'fixed' : 'percentage',
        discountValue: Math.max(0, Number(body.discountValue || 0)),
        minCartValue: Math.max(0, Number(body.minCartValue || 0)),
        usageLimit: Math.max(0, Number(body.usageLimit || 0)),
        usageCount: Math.max(0, Number(body.usageCount || 0)),
        expiryDate: body.expiryDate || '',
        status: body.status === 'inactive' ? 'inactive' : 'active',
      };
      if (!data.code) {
        fail(res, 400, 'Coupon code is required');
        return;
      }
      await upsertDoc(C.coupons, body.id || '', data);
      res.status(200).json({ ok: true });
      return;
    }

    if (op === 'coupon.delete') {
      await removeDoc(C.coupons, body.id);
      res.status(200).json({ ok: true });
      return;
    }

    if (op === 'workshop.save') {
      const data = {
        title: String(body.title || '').slice(0, 255),
        description: String(body.description || '').slice(0, 7900),
        imageUrl: body.imageUrl || '',
        workshopDate: body.workshopDate || new Date().toISOString(),
        meetingLink: String(body.meetingLink || '').slice(0, 500),
        recordingUrl: String(body.recordingUrl || '').slice(0, 500),
        status: body.status === 'archived' ? 'archived' : 'active',
      };
      if (body.imageData) data.imageUrl = await saveImage(body.imageData);
      if (!data.title) {
        fail(res, 400, 'Title is required');
        return;
      }
      await upsertDoc(C.workshops, body.id || '', data);
      res.status(200).json({ ok: true });
      return;
    }

    if (op === 'workshop.delete') {
      const regs = await listAll(C.regs, [{ method: 'equal', attribute: 'workshopId', values: [body.id] }]);
      for (const reg of regs) await removeDoc(C.regs, reg.$id);
      await removeDoc(C.workshops, body.id);
      res.status(200).json({ ok: true });
      return;
    }

    if (op === 'announcement.save') {
      const data = {
        title: String(body.title || '').slice(0, 255),
        message: String(body.message || '').slice(0, 4900),
        imageUrl: body.imageUrl || '',
        actionUrl: String(body.actionUrl || '').slice(0, 500),
        startDate: body.startDate || new Date().toISOString(),
        endDate: body.endDate || new Date(Date.now() + 86400000).toISOString(),
        status: body.status === 'inactive' ? 'inactive' : 'active',
      };
      if (Date.parse(data.startDate) >= Date.parse(data.endDate)) {
        fail(res, 400, 'Start must be before end');
        return;
      }
      if (body.imageData) data.imageUrl = await saveImage(body.imageData);
      const created = !body.id;
      await upsertDoc(C.announcements, body.id || '', data);
      if (created) await fanOutNotification(data.title, data.actionUrl || '/');
      res.status(200).json({ ok: true });
      return;
    }

    if (op === 'announcement.delete') {
      await removeDoc(C.announcements, body.id);
      res.status(200).json({ ok: true });
      return;
    }

    if (op === 'notify') {
      const message = String(body.message || '').slice(0, 900);
      if (!message) {
        fail(res, 400, 'Message is required');
        return;
      }
      if (body.email && body.email !== 'all') {
        await notifyOne(String(body.email).toLowerCase(), message, body.link || '');
      } else {
        await fanOutNotification(message, body.link || '');
      }
      res.status(200).json({ ok: true });
      return;
    }

    fail(res, 400, 'Unknown action');
  } catch (error) {
    console.error('admin-portal', error.detail || error.message);
    fail(res, error.status || 500, error.status === 400 ? error.message : 'Admin request failed');
  }
}
