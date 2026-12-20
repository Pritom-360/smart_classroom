import { fail, requireUser, rateLimit, clientIp } from '../lib/guard.js';
import { guardRequest } from '../lib/shield.js';
import {
  bumpCoupon,
  courseByCode,
  courseProgress,
  createEnrollment,
  createOrder,
  enrollmentFor,
  enrollmentOpen,
  enrollmentsFor,
  getSettings,
  lessonsFor,
  listCourses,
  markLesson,
  progressFor,
  publicCourse,
  revokeEnrollment,
  sendMail,
  validateCoupon,
  youtubeId,
} from '../lib/portal-data.js';

function lessonPayload(doc) {
  return {
    lessonNumber: Number(doc.lessonNumber || 0),
    title: doc.title,
    duration: doc.duration || '',
    videoUrl: youtubeId(doc.videoUrl),
  };
}

export default async function handler(req, res) {
  if (!(await guardRequest(req, res))) return;
  if (req.method !== 'POST') {
    fail(res, 405, 'Method not allowed');
    return;
  }
  const user = await requireUser(req);
  if (!user.ok) {
    fail(res, user.status, user.error);
    return;
  }
  if (!rateLimit(`learn:${user.userId}`, 60, 10 * 60 * 1000)) {
    fail(res, 429, 'Too many requests');
    return;
  }
  if (!rateLimit(`learn-ip:${clientIp(req)}`, 80, 10 * 60 * 1000)) {
    fail(res, 429, 'Too many requests');
    return;
  }

  const body = req.body || {};
  try {
    if (body.op === 'mine') {
      const [enrollments, courses] = await Promise.all([enrollmentsFor(user.email), listCourses(false)]);
      const mine = [];
      for (const enrollment of enrollments.filter((row) => row.status === 'active')) {
        const course = courses.find((item) => item.courseCode === enrollment.courseCode);
        if (!course) continue;
        const raw = await courseByCode(enrollment.courseCode);
        if (!enrollmentOpen(enrollment, raw)) {
          await revokeEnrollment(enrollment);
          continue;
        }
        const lessons = await lessonsFor(enrollment.courseCode);
        const done = await progressFor(user.email, enrollment.courseCode);
        const progress = courseProgress(lessons, done);
        mine.push({
          ...course,
          totalLessons: progress.total,
          completed: progress.completed,
          total: progress.total,
          percent: progress.percent,
        });
      }
      res.status(200).json({ courses: mine, settings: await getSettings() });
      return;
    }

    if (body.op === 'enroll') {
      const course = await courseByCode(String(body.courseCode || ''));
      if (!course || course.status !== 'active') {
        fail(res, 404, 'Course not found');
        return;
      }
      if (Number(course.price || 0) > 0) {
        fail(res, 400, 'This course is paid. Add it to the cart.');
        return;
      }
      await createEnrollment(user, course.courseCode);
      res.status(200).json({ ok: true, courseCode: course.courseCode });
      return;
    }

    if (body.op === 'classroom') {
      const course = await courseByCode(String(body.courseCode || ''));
      if (!course) {
        fail(res, 404, 'Course not found');
        return;
      }
      const enrollment = await enrollmentFor(user.email, course.courseCode);
      if (!enrollmentOpen(enrollment, course)) {
        if (enrollment?.status === 'active') await revokeEnrollment(enrollment);
        res.status(200).json({
          locked: true,
          course: publicCourse(course),
        });
        return;
      }
      const rawLessons = await lessonsFor(course.courseCode);
      const progressRows = await progressFor(user.email, course.courseCode);
      const progress = courseProgress(rawLessons, progressRows);
      res.status(200).json({
        locked: false,
        course: { ...publicCourse(course), totalLessons: progress.total },
        lessons: progress.lessons.map(lessonPayload),
        completed: progress.completedNumbers,
        completedCount: progress.completed,
        total: progress.total,
        percent: progress.percent,
        settings: await getSettings(),
      });
      return;
    }

    if (body.op === 'progress') {
      const code = String(body.courseCode || '');
      const course = await courseByCode(code);
      const enrollment = await enrollmentFor(user.email, code);
      if (!enrollmentOpen(enrollment, course)) {
        fail(res, 403, 'Enrollment is not active');
        return;
      }
      const lessons = await lessonsFor(code);
      const target = Number(body.lessonNumber);
      const index = lessons.findIndex((lesson) => Number(lesson.lessonNumber) === target);
      if (index < 0) {
        fail(res, 404, 'Lesson not found');
        return;
      }
      const done = new Set((await progressFor(user.email, code)).map((row) => Number(row.lessonNumber)));
      if (index > 0 && !done.has(Number(lessons[index - 1].lessonNumber))) {
        fail(res, 403, 'Finish the previous lesson first');
        return;
      }
      await markLesson(user, code, target);
      res.status(200).json({ ok: true });
      return;
    }

    if (body.op === 'coupon') {
      const codes = Array.isArray(body.courseCodes) ? body.courseCodes.map(String) : [];
      const courses = [];
      for (const code of codes) {
        const course = await courseByCode(code);
        if (course && course.status === 'active') courses.push(course);
      }
      const subtotal = courses.reduce((sum, course) => sum + Number(course.price || 0), 0);
      const result = await validateCoupon(body.code, courses.map((course) => course.courseCode), subtotal);
      if (!result.ok) {
        fail(res, 400, result.error);
        return;
      }
      res.status(200).json({ ok: true, total: result.total, discount: result.discount, subtotal });
      return;
    }

    if (body.op === 'order') {
      const codes = [...new Set((body.courseCodes || []).map(String))];
      const courses = [];
      for (const code of codes) {
        const course = await courseByCode(code);
        if (course && course.status === 'active' && Number(course.price) > 0) courses.push(course);
      }
      if (!courses.length) {
        fail(res, 400, 'Cart has no paid courses');
        return;
      }
      const subtotal = courses.reduce((sum, course) => sum + Number(course.price || 0), 0);
      let total = subtotal;
      let coupon = null;
      if (body.promoCode) {
        const result = await validateCoupon(body.promoCode, courses.map((course) => course.courseCode), subtotal);
        if (!result.ok) {
          fail(res, 400, result.error);
          return;
        }
        total = result.total;
        coupon = result.coupon;
      }
      const phone = String(body.phone || '').trim();
      const name = String(body.name || user.name || 'Student').slice(0, 120);
      let transactionId = String(body.transactionId || '').trim().toUpperCase();
      let method = 'bKash';
      let status = 'PENDING';
      if (total === 0) {
        method = 'free';
        transactionId = `FREE-${Date.now()}`;
        status = 'APPROVED';
      } else if (!/^[A-Z0-9]{6,32}$/.test(transactionId)) {
        fail(res, 400, 'Enter the bKash TrxID');
        return;
      }
      if (total > 0) {
        const { trxTaken } = await import('../lib/safe.js');
        if (await trxTaken(transactionId)) {
          fail(res, 409, 'This TrxID was already used');
          return;
        }
      }
      if (!phone && total > 0) {
        fail(res, 400, 'Phone number is required');
        return;
      }
      const order = await createOrder({
        userName: name,
        userEmail: user.email,
        userPhone: phone.slice(0, 32),
        courseCodes: courses.map((course) => course.courseCode).join(','),
        transactionId,
        promoCode: coupon?.code || '',
        paymentMethod: method,
        totalPaid: total,
        status,
      });
      if (coupon) await bumpCoupon(coupon);
      if (status === 'APPROVED') {
        for (const course of courses) await createEnrollment(user, course.courseCode);
      }
      const settings = await getSettings();
      const titles = courses.map((course) => course.title).join(', ');
      await sendMail(
        user.email,
        status === 'APPROVED' ? `Enrolled: ${titles}` : `Order received: ${titles}`,
        `<p>Hi ${name},</p><p>Order ${order.$id} for ${titles} is ${status}. Amount: ৳${total}.</p>`,
        { tier: 'CRITICAL' }
      );
      if (settings.adminEmail) {
        await sendMail(
          settings.adminEmail,
          `NoteLab order ${status}`,
          `<p>${name} (${user.email}) ordered ${titles}. TrxID ${transactionId}. ৳${total}. Status ${status}.</p>`
        );
      }
      res.status(200).json({ ok: true, orderId: order.$id, status, total });
      return;
    }

    if (body.op === 'review') {
      const code = String(body.courseCode || '');
      const course = await courseByCode(code);
      const lessons = await lessonsFor(code);
      const done = await progressFor(user.email, code);
      const progress = courseProgress(lessons, done);
      if (!course || !progress.total || progress.completed < progress.total) {
        fail(res, 400, 'Finish the course before reviewing');
        return;
      }
      const { listAll, C, upsertDoc } = await import('../lib/portal-data.js');
      const existing = await listAll(C.reviews, [
        { method: 'equal', attribute: 'userEmail', values: [user.email] },
        { method: 'equal', attribute: 'courseCode', values: [code] },
      ]);
      const rating = Math.min(5, Math.max(1, Number(body.rating || 5)));
      const data = {
        userEmail: user.email,
        courseCode: code,
        rating,
        reviewText: String(body.reviewText || '').slice(0, 1800),
        improvementText: String(body.improvementText || '').slice(0, 1800),
        isFeatured: false,
      };
      if (existing[0]) {
        await upsertDoc(C.reviews, existing[0].$id, data);
      } else {
        await upsertDoc(C.reviews, '', data);
      }
      res.status(200).json({ ok: true });
      return;
    }

    fail(res, 400, 'Unknown action');
  } catch (error) {
    console.error('learn-auth', error.detail || error.message);
    fail(res, error.status || 500, error.status === 400 ? error.message : 'Request failed');
  }
}
