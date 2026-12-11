import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../portal/CartContext';
import { api, taka } from '../portal/client';
import { readCache, writeCache } from '../portal/cache';
import { rememberReturn } from '../portal/returnTo';
import LoadGate, { PageBar } from '../components/LoadGate';

const PAGE = 6;

export default function CourseCatalog() {
  const { user } = useAuth();
  const cart = useCart();
  const navigate = useNavigate();
  const cached = readCache('learn-public');
  const [courses, setCourses] = useState(cached?.courses || []);
  const [owned, setOwned] = useState([]);
  const [syllabus, setSyllabus] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(!cached);
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState('');

  useEffect(() => {
    api('/api/learn-public')
      .then((data) => {
        setCourses(data.courses || []);
        writeCache('learn-public', data);
      })
      .catch(() => { if (!cached) setError('Course list is not reachable from this preview. It loads after the site is deployed.'); })
      .finally(() => setLoading(false));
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
    setBusy(course.courseCode);
    try {
      await api('/api/learn-auth', { auth: true, method: 'POST', body: { op: 'enroll', courseCode: course.courseCode } });
      navigate(`/classroom?id=${course.courseCode}`);
    } finally {
      setBusy('');
    }
  };

  const pages = Math.max(1, Math.ceil(courses.length / PAGE));
  const visible = courses.slice((page - 1) * PAGE, page * PAGE);

  return (
    <div className="max-w-6xl mx-auto px-4 py-10 space-y-6">
      <div>
        <p className="text-xs uppercase tracking-wide text-[#0F766E]">SRLeague Learn</p>
        <h1 className="font-display text-4xl">Courses</h1>
        <p className="text-[#4A5C58] dark:text-[#A1A1A6] mt-2">Free and paid courses. University notes stay on the Courses page.</p>
      </div>
      <LoadGate active={loading && !courses.length} label="Loading courses" />
      {busy && <LoadGate active label="Opening the course" />}
      {error && <p className="text-sm text-[#DC2626]">{error}</p>}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {visible.map((course) => (
          <article key={course.courseCode} className="border border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 rounded-2xl overflow-hidden bg-[#FFFFFF] dark:bg-[#12201D]">
            <div className="aspect-video bg-[#E8F0EE] dark:bg-[#1A2B27]">
              {course.thumbnailUrl && <img src={course.thumbnailUrl} alt="" className="w-full h-full object-cover" />}
            </div>
            <div className="p-4 space-y-2">
              <span className="text-xs font-medium px-2 py-1 rounded-full bg-[#0F766E]/10 text-[#0F766E]">
                {course.price === 0 ? 'FREE' : `PAID ${taka(course.price)}`}
              </span>
              <h2 className="font-medium text-lg">{course.title}</h2>
              <p className="text-sm text-[#4A5C58] dark:text-[#A1A1A6] line-clamp-3">{course.description}</p>
              <p className="text-xs text-[#6B7C77]">{course.totalLessons} lessons · {course.durationText}</p>
              <div className="flex flex-wrap gap-2 pt-1">
                <button type="button" className="text-sm underline cursor-pointer" onClick={async () => setSyllabus({ course, lessons: (await api(`/api/learn-public?code=${course.courseCode}&syllabus=1`)).lessons })}>
                  View syllabus
                </button>
                {owned.includes(course.courseCode) ? (
                  <Link to={`/classroom?id=${course.courseCode}`} className="text-sm font-medium text-[#0F766E]">Continue learning</Link>
                ) : course.price === 0 ? (
                  <button type="button" className="text-sm font-medium text-[#0F766E] cursor-pointer disabled:cursor-wait" disabled={busy === course.courseCode} onClick={() => enrollFree(course)}>Enroll free</button>
                ) : (
                  <button type="button" className="text-sm font-medium text-[#0F766E] cursor-pointer" onClick={() => cart.add(course)}>Add to cart</button>
                )}
              </div>
            </div>
          </article>
        ))}
      </div>
      {!courses.length && !error && !loading && <p className="text-sm text-[#6B7C77]">No courses published yet.</p>}
      <PageBar page={page} pages={pages} onPage={setPage} />
      {syllabus && (
        <div className="fixed inset-0 z-[70] bg-black/40 flex items-center justify-center p-4" onClick={() => setSyllabus(null)}>
          <div className="bg-[#FFFFFF] dark:bg-[#12201D] rounded-2xl max-w-lg w-full p-5" onClick={(event) => event.stopPropagation()}>
            <h3 className="font-display text-2xl">{syllabus.course.title}</h3>
            <ol className="mt-3 space-y-2 text-sm">
              {(syllabus.lessons || []).map((lesson) => (
                <li key={lesson.lessonNumber}>{lesson.lessonNumber}. {lesson.title} {lesson.duration && <span className="text-[#6B7C77]">· {lesson.duration}</span>}</li>
              ))}
            </ol>
            <button type="button" className="mt-4 text-sm underline" onClick={() => setSyllabus(null)}>Close</button>
          </div>
        </div>
      )}
    </div>
  );
}
