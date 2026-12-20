import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../portal/client';
import { readCache, writeCache } from '../portal/cache';
import LoadGate from '../components/LoadGate';
import SortableList from '../components/SortableList';
import {
  AdminBadge,
  AdminBreadcrumb,
  AdminDrawer,
  AdminEmpty,
  AdminNotice,
  AdminPage,
  AdminRow,
  AdminTabs,
  AdminToggle,
  adminArea,
  adminDanger,
  adminField,
  adminGhost,
  adminPrimary,
} from '../components/AdminKit';

const CACHE_KEY = 'admin-portal';
const blankCourse = { id: '', courseCode: '', title: '', description: '', price: 0, durationDays: 365, durationText: 'Self-paced', status: 'active', thumbnailUrl: '' };
const blankLesson = { id: '', courseCode: '', lessonNumber: 1, title: '', videoUrl: '', duration: '' };
const blankWorkshop = { id: '', title: '', description: '', workshopDate: '', meetingLink: '', recordingUrl: '', status: 'active', imageUrl: '' };

function fileToData(file) {
  return new Promise((resolve) => {
    if (!file) return resolve('');
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(file);
  });
}

function toLocal(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default function AdminPortal() {
  const { courseCode } = useParams();
  const navigate = useNavigate();
  const cached = readCache(CACHE_KEY);
  const [tab, setTab] = useState('courses');
  const [data, setData] = useState(cached);
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(!cached);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState('');
  const [courseDraft, setCourseDraft] = useState(null);
  const [lessonDraft, setLessonDraft] = useState(null);
  const [workshopDraft, setWorkshopDraft] = useState(null);
  const [attendeesFor, setAttendeesFor] = useState(null);
  const [imageFile, setImageFile] = useState(null);

  const load = async (quiet = false) => {
    if (!quiet) setLoading(true);
    try {
      const next = await api('/api/admin-portal', { auth: true });
      setData(next);
      writeCache(CACHE_KEY, next);
      setMsg('');
    } catch (error) {
      setMsg(error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(Boolean(cached));
  }, []);

  const act = async (body) => {
    setMsg('');
    setBusy(true);
    try {
      await api('/api/admin-portal', { auth: true, method: 'POST', body });
      setMsg('Saved');
      await load(true);
    } catch (error) {
      setMsg(error.message);
    } finally {
      setBusy(false);
    }
  };

  const courses = data?.courses || [];
  const lessons = data?.lessons || [];
  const workshops = data?.workshops || [];
  const students = data?.students || [];
  const active = courses.find((item) => item.courseCode === String(courseCode || '').toUpperCase()) || null;
  const courseLessons = lessons
    .filter((item) => item.courseCode === active?.courseCode)
    .sort((a, b) => a.lessonNumber - b.lessonNumber);
  const enrolledCount = (code) => students.filter((student) => (student.courses || []).includes(code)).length;
  const lessonCount = (code) => lessons.filter((item) => item.courseCode === code).length;
  const visibleCourses = courses.filter((item) => `${item.courseCode} ${item.title}`.toLowerCase().includes(query.toLowerCase()));
  const attendees = (data?.registrations || []).filter((row) => row.workshopId === attendeesFor?.id);

  const saveCourse = async () => {
    const imageData = await fileToData(imageFile);
    await act({ op: 'course.save', ...courseDraft, imageData });
    setCourseDraft(null);
    setImageFile(null);
  };

  const saveLesson = async () => {
    await act({
      op: 'lesson.save',
      ...lessonDraft,
      courseCode: active.courseCode,
      lessonNumber: lessonDraft.id ? lessonDraft.lessonNumber : courseLessons.length + 1,
    });
    setLessonDraft(null);
  };

  const saveWorkshop = async () => {
    const imageData = await fileToData(imageFile);
    await act({ op: 'workshop.save', ...workshopDraft, imageData });
    setWorkshopDraft(null);
    setImageFile(null);
  };

  if (courseCode) {
    return (
      <AdminPage
        title={active ? active.title : 'Manage lessons'}
        hint="Lessons stay bound to this course. Reorder them and the numbers update automatically."
        actions={<button type="button" className={adminPrimary} disabled={!active} onClick={() => setLessonDraft({ ...blankLesson, courseCode: active.courseCode, lessonNumber: courseLessons.length + 1 })}>+ Add Lesson</button>}
      >
        <LoadGate active={(loading && !data) || busy} label={busy ? 'Saving' : 'Loading lessons'} />
        <AdminBreadcrumb items={[{ label: 'Learn Courses', to: '/admin/portal' }, { label: active ? `${active.title} (${active.courseCode})` : courseCode }]} />
        {msg && <AdminNotice>{msg}</AdminNotice>}
        {!active && !loading && <AdminEmpty>That Learn course was not found.</AdminEmpty>}
        {active && (
          <SortableList
            items={courseLessons}
            getId={(item) => item.id}
            onReorder={(next) => act({ op: 'lesson.reorder', courseCode: active.courseCode, ids: next.map((item) => item.id) })}
            renderItem={(item, index) => (
              <AdminRow>
                <div className="min-w-0">
                  <p className="font-medium">{index + 1}. {item.title}</p>
                  <p className="text-xs text-[#6B7C77]">{item.duration || 'No duration'} · {item.videoUrl || 'No video yet'}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className={adminGhost} onClick={() => setLessonDraft(item)}>Edit Lesson</button>
                  <button type="button" className={adminDanger} onClick={() => { if (window.confirm(`Delete lesson ${item.title}?`)) act({ op: 'lesson.delete', id: item.id }); }}>Delete</button>
                </div>
              </AdminRow>
            )}
          />
        )}
        {active && !courseLessons.length && <AdminEmpty>No lessons yet. Add the first lesson for {active.courseCode}.</AdminEmpty>}
        <AdminDrawer open={Boolean(lessonDraft)} title={lessonDraft?.id ? 'Edit lesson' : `Add lesson to ${active?.courseCode || ''}`} dirty onClose={() => setLessonDraft(null)} saving={busy} onSave={saveLesson}>
          {lessonDraft && (
            <>
              <p className="text-sm text-[#6B7C77]">Course {active?.courseCode} is already selected.</p>
              <input className={adminField} placeholder="Lesson title" value={lessonDraft.title} onChange={(event) => setLessonDraft({ ...lessonDraft, title: event.target.value })} />
              <input className={adminField} placeholder="YouTube URL" value={lessonDraft.videoUrl} onChange={(event) => setLessonDraft({ ...lessonDraft, videoUrl: event.target.value })} />
              <input className={adminField} placeholder="Duration" value={lessonDraft.duration} onChange={(event) => setLessonDraft({ ...lessonDraft, duration: event.target.value })} />
            </>
          )}
        </AdminDrawer>
      </AdminPage>
    );
  }

  return (
    <AdminPage
      title="Learn & Workshops"
      hint="Open a course to manage its lessons. Workshops stay in their own tab."
      actions={tab === 'workshops'
        ? <button type="button" className={adminPrimary} onClick={() => { setWorkshopDraft({ ...blankWorkshop }); setImageFile(null); }}>+ New Workshop</button>
        : <button type="button" className={adminPrimary} onClick={() => { setCourseDraft({ ...blankCourse }); setImageFile(null); }}>+ New Course</button>}
    >
      <LoadGate active={(loading && !data) || busy} label={busy ? 'Saving' : 'Loading courses and workshops'} />
      <AdminTabs tabs={[['courses', 'Courses'], ['workshops', 'Workshops']]} value={tab} onChange={setTab} />
      {msg && <AdminNotice>{msg}</AdminNotice>}
      {!data && !loading && <AdminNotice tone="error">Could not load the admin lists. Sign in again as admin, then refresh.</AdminNotice>}

      {data && tab === 'courses' && (
        <>
          <input className={`${adminField} max-w-sm`} placeholder="Search course title or code" value={query} onChange={(event) => setQuery(event.target.value)} />
          <div className="grid sm:grid-cols-2 gap-3">
            {visibleCourses.map((item) => (
              <article key={item.id} className="rounded-2xl border border-[#0F1C1A]/8 dark:border-white/10 bg-[#FFFFFF] dark:bg-[#12201D] overflow-hidden">
                <div className="h-28 bg-[#E8F0EE] dark:bg-[#1A2B27]">
                  {item.thumbnailUrl ? <img src={item.thumbnailUrl} alt="" className="w-full h-full object-cover" /> : null}
                </div>
                <div className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-medium truncate">{item.title}</p>
                      <p className="text-xs text-[#6B7C77] mt-1">{item.courseCode} · ৳{item.price} · {lessonCount(item.courseCode)} lessons · {enrolledCount(item.courseCode)} enrolled</p>
                    </div>
                    <AdminBadge tone={item.status === 'active' ? 'green' : 'muted'}>{item.status === 'active' ? 'Live' : 'Hidden'}</AdminBadge>
                  </div>
                  <AdminToggle checked={item.status === 'active'} onChange={() => act({ op: 'course.status', id: item.id, status: item.status === 'active' ? 'suspended' : 'active' })} label={item.status === 'active' ? 'Published' : 'Hidden'} />
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className={adminGhost} onClick={() => { setCourseDraft(item); setImageFile(null); }}>Edit Course</button>
                    <button type="button" className={adminPrimary} onClick={() => navigate(`/admin/portal/${item.courseCode}`)}>Manage Lessons</button>
                    <button type="button" className={adminDanger} onClick={() => { if (window.confirm(`Delete ${item.courseCode}?`)) act({ op: 'course.delete', id: item.id }); }}>Delete</button>
                  </div>
                </div>
              </article>
            ))}
          </div>
          {!visibleCourses.length && <AdminEmpty>No Learn courses yet.</AdminEmpty>}
        </>
      )}

      {data && tab === 'workshops' && (
        <div className="space-y-2">
          {workshops.map((item) => (
            <AdminRow key={item.id}>
              <div className="min-w-0">
                <p className="font-medium">{item.title}</p>
                <p className="text-xs text-[#6B7C77]">{item.status} · {data.registrationCounts?.[item.id] || 0} attendees · {item.workshopDate ? new Date(item.workshopDate).toLocaleString() : 'No date'}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" className={adminGhost} onClick={() => { setWorkshopDraft(item); setImageFile(null); }}>Edit</button>
                <button type="button" className={adminGhost} onClick={() => setAttendeesFor(item)}>Attendees</button>
                <button type="button" className={adminGhost} onClick={() => act({ op: 'workshop.save', ...item, status: item.status === 'archived' ? 'active' : 'archived' })}>{item.status === 'archived' ? 'Reopen' : 'Archive'}</button>
                <button type="button" className={adminDanger} onClick={() => { if (window.confirm(`Delete ${item.title}?`)) act({ op: 'workshop.delete', id: item.id }); }}>Delete</button>
              </div>
            </AdminRow>
          ))}
          {!workshops.length && <AdminEmpty>No workshops yet.</AdminEmpty>}
        </div>
      )}

      <AdminDrawer open={Boolean(courseDraft)} title={courseDraft?.id ? 'Edit course' : 'New Learn course'} dirty onClose={() => setCourseDraft(null)} saving={busy} onSave={saveCourse}>
        {courseDraft && (
          <>
            <input className={adminField} placeholder="Course code" value={courseDraft.courseCode} onChange={(event) => setCourseDraft({ ...courseDraft, courseCode: event.target.value.toUpperCase() })} />
            <input className={adminField} placeholder="Title" value={courseDraft.title} onChange={(event) => setCourseDraft({ ...courseDraft, title: event.target.value })} />
            <textarea className={adminArea} placeholder="Description" value={courseDraft.description || ''} onChange={(event) => setCourseDraft({ ...courseDraft, description: event.target.value })} />
            <div className="grid grid-cols-2 gap-2">
              <input className={adminField} type="number" min="0" value={courseDraft.price} onChange={(event) => setCourseDraft({ ...courseDraft, price: Number(event.target.value) })} />
              <input className={adminField} type="number" min="1" value={courseDraft.durationDays} onChange={(event) => setCourseDraft({ ...courseDraft, durationDays: Number(event.target.value) })} />
            </div>
            <input className={adminField} placeholder="Duration label" value={courseDraft.durationText || ''} onChange={(event) => setCourseDraft({ ...courseDraft, durationText: event.target.value })} />
            <AdminToggle checked={courseDraft.status !== 'suspended'} onChange={(value) => setCourseDraft({ ...courseDraft, status: value ? 'active' : 'suspended' })} label="Published" />
            <input type="file" accept="image/*" className="text-sm" onChange={(event) => setImageFile(event.target.files[0])} />
          </>
        )}
      </AdminDrawer>

      <AdminDrawer open={Boolean(workshopDraft)} title={workshopDraft?.id ? 'Edit workshop' : 'New workshop'} dirty onClose={() => setWorkshopDraft(null)} saving={busy} onSave={saveWorkshop}>
        {workshopDraft && (
          <>
            <input className={adminField} placeholder="Title" value={workshopDraft.title} onChange={(event) => setWorkshopDraft({ ...workshopDraft, title: event.target.value })} />
            <textarea className={adminArea} placeholder="Description" value={workshopDraft.description || ''} onChange={(event) => setWorkshopDraft({ ...workshopDraft, description: event.target.value })} />
            <input className={adminField} type="datetime-local" value={toLocal(workshopDraft.workshopDate)} onChange={(event) => setWorkshopDraft({ ...workshopDraft, workshopDate: event.target.value ? new Date(event.target.value).toISOString() : '' })} />
            <input className={adminField} placeholder="Meeting link" value={workshopDraft.meetingLink || ''} onChange={(event) => setWorkshopDraft({ ...workshopDraft, meetingLink: event.target.value })} />
            <input className={adminField} placeholder="Recording URL" value={workshopDraft.recordingUrl || ''} onChange={(event) => setWorkshopDraft({ ...workshopDraft, recordingUrl: event.target.value })} />
            <input type="file" accept="image/*" className="text-sm" onChange={(event) => setImageFile(event.target.files[0])} />
          </>
        )}
      </AdminDrawer>

      <AdminDrawer open={Boolean(attendeesFor)} title={attendeesFor ? `Attendees · ${attendeesFor.title}` : 'Attendees'} onClose={() => setAttendeesFor(null)}>
        {attendees.map((row) => (
          <AdminRow key={row.id}>
            <div>
              <p className="font-medium">{row.userName || 'Student'}</p>
              <p className="text-xs text-[#6B7C77]">{row.userEmail} {row.userPhone ? `· ${row.userPhone}` : ''}</p>
            </div>
          </AdminRow>
        ))}
        {!attendees.length && <AdminEmpty>No attendees yet.</AdminEmpty>}
      </AdminDrawer>
    </AdminPage>
  );
}
