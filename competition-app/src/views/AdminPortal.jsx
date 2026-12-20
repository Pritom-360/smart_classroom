import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../portal/client';
import { readCache, writeCache } from '../portal/cache';
import LoadGate, { PageBar } from '../components/LoadGate';
import SortableList from '../components/SortableList';

const CACHE_KEY = 'admin-portal';
const PAGE = 6;
const tabs = ['Courses', 'Lessons', 'Workshops', 'Orders', 'Access', 'Coupons', 'Broadcasts', 'Settings'];

const field = 'w-full h-10 rounded-lg border border-[#0F1C1A]/15 dark:border-white/15 px-3 bg-transparent';
const area = 'w-full min-h-24 rounded-lg border border-[#0F1C1A]/15 dark:border-white/15 p-3 bg-transparent';
const primary = 'h-10 px-4 rounded-lg bg-[#0F766E] text-white cursor-pointer hover:bg-[#0D9488] disabled:opacity-50 disabled:cursor-wait';
const ghost = 'h-9 px-3 rounded-lg border border-[#0F1C1A]/15 cursor-pointer hover:bg-[#E8F0EE] dark:hover:bg-[#1A2B27] disabled:opacity-50 disabled:cursor-wait';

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

function pageOf(list, page) {
  const pages = Math.max(1, Math.ceil((list || []).length / PAGE));
  const safe = Math.min(Math.max(1, page), pages);
  const start = (safe - 1) * PAGE;
  return { rows: (list || []).slice(start, start + PAGE), pages, page: safe };
}

export default function AdminPortal() {
  const cached = readCache(CACHE_KEY);
  const [tab, setTab] = useState('Courses');
  const [data, setData] = useState(cached);
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(!cached);
  const [busy, setBusy] = useState(false);
  const [page, setPage] = useState(1);
  const [course, setCourse] = useState(blankCourse);
  const [lesson, setLesson] = useState(blankLesson);
  const [coupon, setCoupon] = useState({ id: '', code: '', discountType: 'percentage', discountValue: 10, minCartValue: 0, usageLimit: 0, status: 'active', courseCode: '' });
  const [workshop, setWorkshop] = useState(blankWorkshop);
  const [broadcast, setBroadcast] = useState({ id: '', title: '', message: '', startDate: '', endDate: '', actionUrl: '', status: 'active' });
  const [note, setNote] = useState({ email: 'all', message: '', link: '' });
  const [grant, setGrant] = useState({ email: '', courseCode: '' });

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
  const coursePage = useMemo(() => pageOf(courses, page), [courses, page]);
  const lessonPage = useMemo(() => pageOf(lessons, page), [lessons, page]);
  const workshopPage = useMemo(() => pageOf(workshops, page), [workshops, page]);
  const orderPage = useMemo(() => pageOf((data?.orders || []).filter((order) => order.status === 'PENDING'), page), [data, page]);
  const studentPage = useMemo(() => pageOf(data?.students || [], page), [data, page]);

  const openTab = (item) => {
    setTab(item);
    setPage(1);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-4">
      <LoadGate active={(loading && !data) || busy} label={busy ? 'Saving' : 'Loading courses and workshops'} />
      <div className="flex flex-wrap justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl">Learn & workshops</h1>
          <p className="text-sm text-[#4A5C58] dark:text-[#A1A1A6]">Add a new course or workshop, or press Edit on a row to change it.</p>
        </div>
        <Link to="/admin" className="text-sm underline h-9 inline-flex items-center">Back to console</Link>
      </div>
      <div className="flex flex-wrap gap-2">
        {tabs.map((item) => (
          <button key={item} type="button" onClick={() => openTab(item)} className={`h-9 px-3 rounded-lg text-sm cursor-pointer ${tab === item ? 'bg-[#0F766E] text-white' : 'border border-[#0F1C1A]/15 hover:bg-[#E8F0EE] dark:hover:bg-[#1A2B27]'}`}>{item}</button>
        ))}
      </div>
      {msg && <p className="text-sm rounded-lg border border-[#0F1C1A]/10 px-3 py-2">{msg}</p>}
      {!data && !loading && <p className="text-sm">Could not load the admin lists. Sign in again as admin, then refresh.</p>}

      {data && tab === 'Settings' && (
        <form className="grid sm:grid-cols-2 gap-3" onSubmit={(event) => { event.preventDefault(); act({ op: 'settings', ...Object.fromEntries(new FormData(event.target)) }); }}>
          {!data.settings?.bkashNumber && <p className="sm:col-span-2 text-sm rounded-lg border border-[#EA580C]/40 bg-[#EA580C]/10 px-3 py-2">bKash number is blank. Paid checkout cannot show a payment number until this is saved.</p>}
          {['brandName', 'bkashNumber', 'adminEmail', 'signatoryName', 'signatoryTitle'].map((key) => (
            <label key={key} className="text-sm">{key}
              <input name={key} defaultValue={data.settings[key] || ''} className={`mt-1 ${field} ${key === 'bkashNumber' && !data.settings?.bkashNumber ? 'border-[#EA580C]' : ''}`} />
            </label>
          ))}
          <button className={primary} disabled={busy}>Save settings</button>
        </form>
      )}

      {data && tab === 'Courses' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <form key={course.id || 'new-course'} className="space-y-2 rounded-2xl border border-[#0F1C1A]/10 p-4" onSubmit={async (event) => {
            event.preventDefault();
            const imageData = await fileToData(event.target.image.files[0]);
            await act({ op: 'course.save', ...course, imageData });
            if (!course.id) setCourse(blankCourse);
          }}>
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-medium">{course.id ? `Edit ${course.courseCode}` : 'Add a course'}</h2>
              {course.id && <button type="button" className={ghost} onClick={() => setCourse(blankCourse)}>New instead</button>}
            </div>
            <label className="text-sm block">Course code
              <input value={course.courseCode} onChange={(event) => setCourse({ ...course, courseCode: event.target.value.toUpperCase() })} className={`mt-1 ${field}`} required />
            </label>
            <label className="text-sm block">Title
              <input value={course.title} onChange={(event) => setCourse({ ...course, title: event.target.value })} className={`mt-1 ${field}`} required />
            </label>
            <label className="text-sm block">Description
              <textarea value={course.description || ''} onChange={(event) => setCourse({ ...course, description: event.target.value })} className={`mt-1 ${area}`} />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-sm">Price in BDT, 0 = free
                <input type="number" min="0" value={course.price} onChange={(event) => setCourse({ ...course, price: Number(event.target.value) })} className={`mt-1 ${field}`} />
              </label>
              <label className="text-sm">Access days
                <input type="number" min="1" value={course.durationDays} onChange={(event) => setCourse({ ...course, durationDays: Number(event.target.value) })} className={`mt-1 ${field}`} />
              </label>
            </div>
            <label className="text-sm block">Duration label
              <input value={course.durationText || ''} onChange={(event) => setCourse({ ...course, durationText: event.target.value })} className={`mt-1 ${field}`} />
            </label>
            <label className="text-sm block">Cover image
              <input name="image" type="file" accept="image/*" className="mt-1 block text-sm cursor-pointer" />
            </label>
            <button className={primary} disabled={busy}>{course.id ? 'Update course' : 'Add course'}</button>
          </form>
          <div className="space-y-2">
            <div className="max-h-[32rem] overflow-y-auto space-y-2 pr-1">
              {coursePage.rows.map((item) => (
                <div key={item.id} className="border border-[#0F1C1A]/10 rounded-xl p-3 text-sm flex justify-between gap-2">
                  <div>
                    <p className="font-medium">{item.courseCode} · {item.title}</p>
                    <p className="text-[#4A5C58]">৳{item.price} · {item.durationDays} days · {item.totalLessons} lessons · {item.status}</p>
                  </div>
                  <div className="flex flex-col gap-1">
                    <button type="button" className={ghost} onClick={() => { setCourse(item); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Edit</button>
                    <button type="button" className={ghost} disabled={busy} onClick={() => act({ op: 'course.status', id: item.id, status: item.status === 'active' ? 'suspended' : 'active' })}>{item.status === 'active' ? 'Hide' : 'Publish'}</button>
                    <button type="button" className={ghost} disabled={busy} onClick={() => { if (window.confirm(`Delete ${item.courseCode}?`)) act({ op: 'course.delete', id: item.id }); }}>Delete</button>
                  </div>
                </div>
              ))}
              {!courses.length && <p className="text-sm text-[#6B7C77]">No courses yet. Use the form to add the first one.</p>}
            </div>
            <PageBar page={coursePage.page} pages={coursePage.pages} onPage={setPage} />
          </div>
        </div>
      )}

      {data && tab === 'Lessons' && (
        <div className="space-y-4">
          <form className="space-y-2 rounded-2xl border border-[#0F1C1A]/10 p-4" onSubmit={(event) => { event.preventDefault(); act({ op: 'lesson.save', ...lesson }); }}>
            <div className="flex items-center justify-between">
              <h2 className="font-medium">{lesson.id ? 'Edit lesson' : 'Add a lesson'}</h2>
              {lesson.id && <button type="button" className={ghost} onClick={() => setLesson(blankLesson)}>New instead</button>}
            </div>
            <div className="grid sm:grid-cols-5 gap-2">
              <input placeholder="Course code" value={lesson.courseCode} onChange={(event) => setLesson({ ...lesson, courseCode: event.target.value.toUpperCase() })} className={field} required />
              <input type="number" min="1" value={lesson.lessonNumber} onChange={(event) => setLesson({ ...lesson, lessonNumber: Number(event.target.value) })} className={field} />
              <input placeholder="Title" value={lesson.title} onChange={(event) => setLesson({ ...lesson, title: event.target.value })} className={field} required />
              <input placeholder="YouTube URL" value={lesson.videoUrl} onChange={(event) => setLesson({ ...lesson, videoUrl: event.target.value })} className={field} />
              <input placeholder="Duration" value={lesson.duration} onChange={(event) => setLesson({ ...lesson, duration: event.target.value })} className={field} />
            </div>
            <button className={primary} disabled={busy}>{lesson.id ? 'Update lesson' : 'Add lesson'}</button>
          </form>
          <div className="max-h-[28rem] overflow-y-auto">
            <SortableList
              items={[...lessons].sort((a, b) => String(a.courseCode).localeCompare(b.courseCode) || a.lessonNumber - b.lessonNumber)}
              getId={(item) => item.id}
              onReorder={async (next) => {
                const codes = [...new Set(next.map((item) => item.courseCode))];
                for (const code of codes) {
                  const ids = next.filter((item) => item.courseCode === code).map((item) => item.id);
                  if (code && ids.length) await act({ op: 'lesson.reorder', courseCode: code, ids });
                }
              }}
              renderItem={(item) => (
                <div className="flex justify-between gap-2 text-sm px-3 py-2 border border-[#0F1C1A]/10 rounded-xl">
                  <span>{item.courseCode} · Lesson {item.lessonNumber} · {item.title}</span>
                  <span className="flex gap-2 shrink-0">
                    <button type="button" className="underline cursor-pointer" onClick={() => setLesson(item)}>Edit</button>
                    <button type="button" className="underline cursor-pointer" disabled={busy} onClick={() => act({ op: 'lesson.delete', id: item.id })}>Delete</button>
                  </span>
                </div>
              )}
            />
            {!lessons.length && <p className="text-sm p-3 text-[#6B7C77]">No lessons yet.</p>}
          </div>
          <PageBar page={lessonPage.page} pages={lessonPage.pages} onPage={setPage} />
        </div>
      )}

      {data && tab === 'Workshops' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <form key={workshop.id || 'new-workshop'} className="grid gap-2 rounded-2xl border border-[#0F1C1A]/10 p-4" onSubmit={async (event) => {
            event.preventDefault();
            const imageData = await fileToData(event.target.cover.files[0]);
            await act({ op: 'workshop.save', ...workshop, imageData });
            if (!workshop.id) setWorkshop(blankWorkshop);
          }}>
            <div className="flex items-center justify-between">
              <h2 className="font-medium">{workshop.id ? 'Edit workshop' : 'Add a workshop'}</h2>
              {workshop.id && <button type="button" className={ghost} onClick={() => setWorkshop(blankWorkshop)}>New instead</button>}
            </div>
            <input placeholder="Title" value={workshop.title} onChange={(event) => setWorkshop({ ...workshop, title: event.target.value })} className={field} required />
            <textarea placeholder="Description" value={workshop.description || ''} onChange={(event) => setWorkshop({ ...workshop, description: event.target.value })} className={area} />
            <input type="datetime-local" value={toLocal(workshop.workshopDate)} onChange={(event) => setWorkshop({ ...workshop, workshopDate: event.target.value ? new Date(event.target.value).toISOString() : '' })} className={field} />
            <input placeholder="Meeting link, kept private" value={workshop.meetingLink || ''} onChange={(event) => setWorkshop({ ...workshop, meetingLink: event.target.value })} className={field} />
            <input placeholder="Recording URL" value={workshop.recordingUrl || ''} onChange={(event) => setWorkshop({ ...workshop, recordingUrl: event.target.value })} className={field} />
            <select value={workshop.status || 'active'} onChange={(event) => setWorkshop({ ...workshop, status: event.target.value })} className={field}>
              <option value="active">Upcoming / live</option>
              <option value="archived">Archived</option>
            </select>
            <input name="cover" type="file" accept="image/*" className="text-sm cursor-pointer" />
            <button className={primary} disabled={busy}>{workshop.id ? 'Update workshop' : 'Add workshop'}</button>
          </form>
          <div>
            <div className="max-h-[32rem] overflow-y-auto space-y-2 pr-1">
              {workshopPage.rows.map((item) => (
                <div key={item.id} className="border border-[#0F1C1A]/10 rounded-xl p-3 text-sm">
                  <p className="font-medium">{item.title}</p>
                  <p className="text-[#4A5C58]">{item.status} · {data.registrationCounts[item.id] || 0} attendees</p>
                  <div className="flex flex-wrap gap-2 mt-2">
                    <button type="button" className={ghost} onClick={() => { setWorkshop(item); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Edit</button>
                    <button type="button" className={ghost} disabled={busy} onClick={() => act({ op: 'workshop.save', ...item, status: item.status === 'archived' ? 'active' : 'archived' })}>{item.status === 'archived' ? 'Reopen' : 'Archive'}</button>
                    <button type="button" className={ghost} disabled={busy} onClick={() => { if (window.confirm(`Delete ${item.title}?`)) act({ op: 'workshop.delete', id: item.id }); }}>Delete</button>
                  </div>
                </div>
              ))}
              {!workshops.length && <p className="text-sm text-[#6B7C77]">No workshops yet. Use the form to add one.</p>}
            </div>
            <PageBar page={workshopPage.page} pages={workshopPage.pages} onPage={setPage} />
          </div>
        </div>
      )}

      {data && tab === 'Orders' && (
        <div className="space-y-2">
          <div className="max-h-[32rem] overflow-y-auto space-y-2">
            {orderPage.rows.map((order) => (
              <div key={order.id} className="border border-[#0F1C1A]/10 rounded-xl p-3 text-sm">
                <p>{order.userName} · {order.userEmail} · {order.userPhone}</p>
                <p>{order.courseCodes} · {order.promoCode || 'no promo'} · {order.transactionId} · ৳{order.totalPaid}</p>
                <div className="flex gap-2 mt-2">
                  <button type="button" disabled={busy} onClick={() => act({ op: 'order.approve', id: order.id })} className={primary}>Approve</button>
                  <button type="button" disabled={busy} onClick={() => act({ op: 'order.reject', id: order.id })} className={ghost}>Reject</button>
                </div>
              </div>
            ))}
            {!orderPage.rows.length && <p className="text-sm">No pending orders.</p>}
          </div>
          <PageBar page={orderPage.page} pages={orderPage.pages} onPage={setPage} />
        </div>
      )}

      {data && tab === 'Access' && (
        <div className="space-y-3">
          <form className="flex flex-wrap gap-2" onSubmit={(event) => { event.preventDefault(); act({ op: 'access.grant', ...grant }); }}>
            <input placeholder="Student email" value={grant.email} onChange={(event) => setGrant({ ...grant, email: event.target.value })} className={field} />
            <input placeholder="Course code" value={grant.courseCode} onChange={(event) => setGrant({ ...grant, courseCode: event.target.value.toUpperCase() })} className={field} />
            <button className={primary} disabled={busy}>Grant</button>
            <button type="button" className={ghost} disabled={busy} onClick={() => act({ op: 'access.revoke', ...grant })}>Revoke</button>
          </form>
          <div className="max-h-80 overflow-y-auto space-y-1">
            {studentPage.rows.map((student) => (
              <p key={student.email} className="text-sm">{student.name} · {student.email} · {(student.courses || []).join(', ') || 'no courses'}</p>
            ))}
          </div>
          <PageBar page={studentPage.page} pages={studentPage.pages} onPage={setPage} />
        </div>
      )}

      {data && tab === 'Coupons' && (
        <div className="space-y-3">
          <form className="grid sm:grid-cols-3 gap-2" onSubmit={(event) => { event.preventDefault(); act({ op: 'coupon.save', ...coupon }); }}>
            <input placeholder="CODE" value={coupon.code} onChange={(event) => setCoupon({ ...coupon, code: event.target.value.toUpperCase() })} className={field} />
            <button type="button" className={ghost} onClick={() => setCoupon({ ...coupon, code: `CP-${Math.random().toString(36).slice(2, 8).toUpperCase()}` })}>Generate</button>
            <select value={coupon.discountType} onChange={(event) => setCoupon({ ...coupon, discountType: event.target.value })} className={field}><option value="percentage">percentage</option><option value="fixed">fixed</option></select>
            <input type="number" value={coupon.discountValue} onChange={(event) => setCoupon({ ...coupon, discountValue: Number(event.target.value) })} className={field} />
            <input type="number" placeholder="Min cart" value={coupon.minCartValue} onChange={(event) => setCoupon({ ...coupon, minCartValue: Number(event.target.value) })} className={field} />
            <input type="number" placeholder="Usage limit, 0 = unlimited" value={coupon.usageLimit} onChange={(event) => setCoupon({ ...coupon, usageLimit: Number(event.target.value) })} className={field} />
            <input placeholder="Lock to course code" value={coupon.courseCode} onChange={(event) => setCoupon({ ...coupon, courseCode: event.target.value.toUpperCase() })} className={field} />
            <button className={primary} disabled={busy}>Save coupon</button>
          </form>
          <div className="max-h-80 overflow-y-auto space-y-1">
            {(data.coupons || []).map((item) => (
              <p key={item.id} className="text-sm flex justify-between gap-2"><span>{item.code} · {item.discountType} {item.discountValue} · used {item.usageCount}/{item.usageLimit || '∞'} · {item.status}</span><button type="button" className="underline cursor-pointer" disabled={busy} onClick={() => act({ op: 'coupon.delete', id: item.id })}>Delete</button></p>
            ))}
          </div>
        </div>
      )}

      {data && tab === 'Broadcasts' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <form className="space-y-2" onSubmit={async (event) => {
            event.preventDefault();
            const imageData = await fileToData(event.target.banner.files[0]);
            await act({ op: 'announcement.save', ...broadcast, imageData });
          }}>
            <h2 className="font-medium">{broadcast.id ? 'Edit broadcast' : 'New broadcast'}</h2>
            <input placeholder="Title" value={broadcast.title} onChange={(event) => setBroadcast({ ...broadcast, title: event.target.value })} className={field} />
            <textarea placeholder="Message" value={broadcast.message} onChange={(event) => setBroadcast({ ...broadcast, message: event.target.value })} className={area} />
            <input type="datetime-local" value={toLocal(broadcast.startDate)} onChange={(event) => setBroadcast({ ...broadcast, startDate: event.target.value ? new Date(event.target.value).toISOString() : '' })} className={field} />
            <input type="datetime-local" value={toLocal(broadcast.endDate)} onChange={(event) => setBroadcast({ ...broadcast, endDate: event.target.value ? new Date(event.target.value).toISOString() : '' })} className={field} />
            <input placeholder="Button link" value={broadcast.actionUrl} onChange={(event) => setBroadcast({ ...broadcast, actionUrl: event.target.value })} className={field} />
            <input name="banner" type="file" accept="image/*" className="text-sm cursor-pointer" />
            <button className={primary} disabled={busy}>Publish broadcast</button>
          </form>
          <div className="border border-[#0F1C1A]/10 rounded-2xl p-4 max-w-sm">
            <p className="text-xs uppercase">Preview</p>
            <h3 className="text-xl">{broadcast.title || 'Title'}</h3>
            <p className="text-sm whitespace-pre-wrap">{broadcast.message || 'Message'}</p>
          </div>
          <div className="lg:col-span-2 space-y-2 max-h-64 overflow-y-auto">
            {(data.announcements || []).map((item) => (
              <p key={item.id} className="text-sm flex justify-between gap-2"><span>{item.title} · {item.status}</span><span className="flex gap-3"><button type="button" className="underline cursor-pointer" onClick={() => setBroadcast(item)}>Edit</button><button type="button" className="underline cursor-pointer" disabled={busy} onClick={() => act({ op: 'announcement.delete', id: item.id })}>Delete</button></span></p>
            ))}
            <form className="flex flex-wrap gap-2" onSubmit={(event) => { event.preventDefault(); act({ op: 'notify', ...note }); }}>
              <input placeholder="all or one email" value={note.email} onChange={(event) => setNote({ ...note, email: event.target.value })} className={field} />
              <input placeholder="Bell message" value={note.message} onChange={(event) => setNote({ ...note, message: event.target.value })} className={`${field} flex-1`} />
              <input placeholder="Link" value={note.link} onChange={(event) => setNote({ ...note, link: event.target.value })} className={field} />
              <button className={ghost} disabled={busy}>Send bell</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
