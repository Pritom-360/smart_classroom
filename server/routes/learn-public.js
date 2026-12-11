import { fail } from '../lib/guard.js';
import { guardRequest } from '../lib/shield.js';
import { courseByCode, getSettings, lessonsFor, listCourses, publicLesson } from '../lib/portal-data.js';

export default async function handler(req, res) {
  if (!(await guardRequest(req, res))) return;
  if (req.method !== 'GET') {
    fail(res, 405, 'Method not allowed');
    return;
  }
  try {
    if (req.query?.settings === '1') {
      res.status(200).json(await getSettings());
      return;
    }
    const code = String(req.query?.code || '');
    if (code && req.query?.syllabus === '1') {
      const course = await courseByCode(code);
      if (!course || course.status === 'suspended') {
        fail(res, 404, 'Course not found');
        return;
      }
      const lessons = (await lessonsFor(code)).map(publicLesson);
      res.status(200).json({ lessons });
      return;
    }
    res.status(200).json({ courses: await listCourses(true) });
  } catch (error) {
    console.error('learn-public', error.detail || error.message);
    fail(res, 500, 'Could not load courses');
  }
}
