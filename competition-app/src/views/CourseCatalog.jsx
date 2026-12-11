import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../portal/CartContext';
import { api, taka } from '../portal/client';
import { rememberReturn } from '../portal/returnTo';

export default function CourseCatalog() {
  const { user } = useAuth();
  const cart = useCart();
  const navigate = useNavigate();
  const [courses, setCourses] = useState([]);
  const [owned, setOwned] = useState([]);
  const [syllabus, setSyllabus] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/api/learn-public').then((data) => setCourses(data.courses || [])).catch(() => setError('Course list is not reachable from this preview. It loads after the site is deployed.'));
    if (user) {
      api('/api/learn-auth', { auth: true, method: 'POST', body: { op: 'mine' } })
        .then((data) => setOwned((data.courses || []).map((course) => course.courseCode)))
        .catch(() => {});
    }
  }, [user]);

  const enrollFree = async (course) => {
    if (!user) {
      rememberReturn(`/classroom?id=${course.courseCode}`);
      navigate('/login');
      return;
    }
    await api('/api/learn-auth', { auth: true, method: 'POST', body: { op: 'enroll', courseCode: course.courseCode } });
    navigate(`/classroom?id=${course.courseCode}`);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-10 space-y-6">
      <div>
        <p className="text-xs uppercase tracking-wide text-[#0F766E]">SRLeague Learn</p>
        <h1 className="font-display text-4xl">Courses</h1>
        <p className="text-[#5E554A] dark:text-[#A1A1A6] mt-2">Free and paid courses. University notes stay on the Courses page.</p>
      </div>
      {error && <p className="text-sm text-[#DC2626]">{error}</p>}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {courses.map((course) => (
          <article key={course.courseCode} className="border border-[#1F1B16]/10 dark:border-[#EDEDED]/10 rounded-2xl overflow-hidden bg-[#FDFBF7] dark:bg-[#19191B]">
            <div className="aspect-video bg-[#EFE9DF] dark:bg-[#232325]">
              {course.thumbnailUrl && <img src={course.thumbnailUrl} alt="" className="w-full h-full object-cover" />}
            </div>
            <div className="p-4 space-y-2">
              <span className="text-xs font-medium px-2 py-1 rounded-full bg-[#0F766E]/10 text-[#0F766E]">
                {course.price === 0 ? 'FREE' : `PAID ${taka(course.price)}`}
              </span>
              <h2 className="font-medium text-lg">{course.title}</h2>
              <p className="text-sm text-[#5E554A] dark:text-[#A1A1A6] line-clamp-3">{course.description}</p>
              <p className="text-xs text-[#7B7266]">{course.totalLessons} lessons · {course.durationText}</p>
              <div className="flex flex-wrap gap-2 pt-1">
                <button type="button" className="text-sm underline" onClick={async () => setSyllabus({ course, lessons: (await api(`/api/learn-public?code=${course.courseCode}&syllabus=1`)).lessons })}>
                  View syllabus
                </button>
                {owned.includes(course.courseCode) ? (
                  <Link to={`/classroom?id=${course.courseCode}`} className="text-sm font-medium text-[#0F766E]">Continue learning</Link>
                ) : course.price === 0 ? (
                  <button type="button" className="text-sm font-medium text-[#0F766E]" onClick={() => enrollFree(course)}>Enroll free</button>
                ) : (
                  <button type="button" className="text-sm font-medium text-[#0F766E]" onClick={() => cart.add(course)}>Add to cart</button>
                )}
              </div>
            </div>
          </article>
        ))}
      </div>
      {!courses.length && !error && <p className="text-sm text-[#7B7266]">No courses published yet.</p>}
      {syllabus && (
        <div className="fixed inset-0 z-[70] bg-black/40 flex items-center justify-center p-4" onClick={() => setSyllabus(null)}>
          <div className="bg-[#FDFBF7] dark:bg-[#19191B] rounded-2xl max-w-lg w-full p-5" onClick={(event) => event.stopPropagation()}>
            <h3 className="font-display text-2xl">{syllabus.course.title}</h3>
            <ol className="mt-3 space-y-2 text-sm">
              {(syllabus.lessons || []).map((lesson) => (
                <li key={lesson.lessonNumber}>{lesson.lessonNumber}. {lesson.title} {lesson.duration && <span className="text-[#7B7266]">· {lesson.duration}</span>}</li>
              ))}
            </ol>
            <button type="button" className="mt-4 text-sm underline" onClick={() => setSyllabus(null)}>Close</button>
          </div>
        </div>
      )}
    </div>
  );
}
