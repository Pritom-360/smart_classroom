import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../portal/client';

const tabs = ['Settings', 'Courses', 'Orders', 'Access', 'Coupons', 'Workshops', 'Broadcasts'];

function fileToData(file) {
  return new Promise((resolve) => {
    if (!file) return resolve('');
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(file);
  });
}

export default function AdminPortal() {
  const [tab, setTab] = useState('Courses');
  const [data, setData] = useState(null);
  const [msg, setMsg] = useState('');
  const [course, setCourse] = useState({ courseCode: '', title: '', description: '', price: 0, durationDays: 365, durationText: 'Self-paced', status: 'active' });
  const [lesson, setLesson] = useState({ courseCode: '', lessonNumber: 1, title: '', videoUrl: '', duration: '' });
  const [coupon, setCoupon] = useState({ code: '', discountType: 'percentage', discountValue: 10, minCartValue: 0, usageLimit: 0, status: 'active', courseCode: '' });
  const [workshop, setWorkshop] = useState({ title: '', description: '', workshopDate: '', meetingLink: '', recordingUrl: '', status: 'active' });
  const [broadcast, setBroadcast] = useState({ title: '', message: '', startDate: '', endDate: '', actionUrl: '', status: 'active' });
  const [note, setNote] = useState({ email: 'all', message: '', link: '' });
  const [grant, setGrant] = useState({ email: '', courseCode: '' });

  const load = async () => {
    const next = await api('/api/admin-portal', { auth: true });
    setData(next);
  };

  useEffect(() => {
    load().catch((error) => setMsg(error.message));
  }, []);

  const act = async (body) => {
    setMsg('');
    try {
      await api('/api/admin-portal', { auth: true, method: 'POST', body });
      setMsg('Saved');
      await load();
    } catch (error) {
      setMsg(error.message);
    }
  };

  if (!data) return <div className="p-10">{msg || 'Loading admin portal…'}</div>;

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-4">
      <div className="flex justify-between gap-3">
        <h1 className="font-display text-3xl">Course & workshop admin</h1>
        <Link to="/admin" className="text-sm underline">Back to console</Link>
      </div>
      <div className="flex flex-wrap gap-2">
        {tabs.map((item) => (
          <button key={item} type="button" onClick={() => setTab(item)} className={`h-9 px-3 rounded-lg text-sm ${tab === item ? 'bg-[#0F766E] text-white' : 'border border-[#1F1B16]/15'}`}>{item}</button>
        ))}
      </div>
      {msg && <p className="text-sm">{msg}</p>}

      {tab === 'Settings' && (
        <form className="grid sm:grid-cols-2 gap-3" onSubmit={(event) => { event.preventDefault(); act({ op: 'settings', ...Object.fromEntries(new FormData(event.target)) }); }}>
          {['brandName', 'bkashNumber', 'adminEmail', 'signatoryName', 'signatoryTitle'].map((key) => (
            <label key={key} className="text-sm">{key}
              <input name={key} defaultValue={data.settings[key] || ''} className="mt-1 w-full h-10 rounded-lg border px-3 bg-transparent" />
            </label>
          ))}
          <button className="h-10 rounded-lg bg-[#0F766E] text-white">Save settings</button>
        </form>
      )}

      {tab === 'Courses' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <form className="space-y-2" onSubmit={async (event) => {
            event.preventDefault();
            const imageData = await fileToData(event.target.image.files[0]);
            await act({ op: 'course.save', ...course, imageData });
          }}>
            <input placeholder="Course code" value={course.courseCode} onChange={(event) => setCourse({ ...course, courseCode: event.target.value.toUpperCase() })} className="w-full h-10 rounded-lg border px-3 bg-transparent" />
            <input placeholder="Title" value={course.title} onChange={(event) => setCourse({ ...course, title: event.target.value })} className="w-full h-10 rounded-lg border px-3 bg-transparent" />
            <textarea placeholder="Description" value={course.description} onChange={(event) => setCourse({ ...course, description: event.target.value })} className="w-full min-h-24 rounded-lg border p-3 bg-transparent" />
            <input type="number" placeholder="Price 0 = free" value={course.price} onChange={(event) => setCourse({ ...course, price: Number(event.target.value) })} className="w-full h-10 rounded-lg border px-3 bg-transparent" />
            <input type="number" placeholder="Access days" value={course.durationDays} onChange={(event) => setCourse({ ...course, durationDays: Number(event.target.value) })} className="w-full h-10 rounded-lg border px-3 bg-transparent" />
            <input placeholder="Duration text" value={course.durationText} onChange={(event) => setCourse({ ...course, durationText: event.target.value })} className="w-full h-10 rounded-lg border px-3 bg-transparent" />
            <input name="image" type="file" accept="image/*" />
            <button className="h-10 px-4 rounded-lg bg-[#0F766E] text-white">Save course</button>
          </form>
          <div className="space-y-2">
            {data.courses.map((item) => (
              <div key={item.id} className="border rounded-xl p-3 text-sm flex justify-between gap-2">
                <div>
                  <p className="font-medium">{item.courseCode} · {item.title}</p>
                  <p>৳{item.price} · {item.durationDays} days · {item.totalLessons} lessons</p>
                </div>
                <div className="flex flex-col gap-1">
                  <button type="button" onClick={() => act({ op: 'course.status', id: item.id, status: item.status === 'active' ? 'suspended' : 'active' })}>{item.status}</button>
                  <button type="button" onClick={() => setCourse(item)}>Edit</button>
                  <button type="button" onClick={() => act({ op: 'course.delete', id: item.id })}>Delete</button>
                </div>
              </div>
            ))}
          </div>
          <form className="space-y-2 lg:col-span-2" onSubmit={(event) => { event.preventDefault(); act({ op: 'lesson.save', ...lesson }); }}>
            <h2 className="font-medium">Lessons</h2>
            <div className="grid sm:grid-cols-5 gap-2">
              <input placeholder="Course code" value={lesson.courseCode} onChange={(event) => setLesson({ ...lesson, courseCode: event.target.value.toUpperCase() })} className="h-10 rounded-lg border px-3 bg-transparent" />
              <input type="number" value={lesson.lessonNumber} onChange={(event) => setLesson({ ...lesson, lessonNumber: Number(event.target.value) })} className="h-10 rounded-lg border px-3 bg-transparent" />
              <input placeholder="Title" value={lesson.title} onChange={(event) => setLesson({ ...lesson, title: event.target.value })} className="h-10 rounded-lg border px-3 bg-transparent" />
              <input placeholder="YouTube URL" value={lesson.videoUrl} onChange={(event) => setLesson({ ...lesson, videoUrl: event.target.value })} className="h-10 rounded-lg border px-3 bg-transparent" />
              <input placeholder="Duration" value={lesson.duration} onChange={(event) => setLesson({ ...lesson, duration: event.target.value })} className="h-10 rounded-lg border px-3 bg-transparent" />
            </div>
            <button className="h-10 px-4 rounded-lg border">Save lesson</button>
            <ul className="text-sm space-y-1">
              {data.lessons.map((item) => (
                <li key={item.id} className="flex justify-between gap-2">
                  <span>{item.courseCode} #{item.lessonNumber} {item.title}</span>
                  <button type="button" onClick={() => act({ op: 'lesson.delete', id: item.id })}>Delete</button>
                </li>
              ))}
            </ul>
          </form>
        </div>
      )}

      {tab === 'Orders' && (
        <div className="space-y-2">
          {data.orders.filter((order) => order.status === 'PENDING').map((order) => (
            <div key={order.id} className="border rounded-xl p-3 text-sm">
              <p>{order.userName} · {order.userEmail} · {order.userPhone}</p>
              <p>{order.courseCodes} · {order.promoCode || 'no promo'} · {order.transactionId} · ৳{order.totalPaid}</p>
              <div className="flex gap-2 mt-2">
                <button type="button" onClick={() => act({ op: 'order.approve', id: order.id })} className="h-9 px-3 rounded-lg bg-[#0F766E] text-white">Approve</button>
                <button type="button" onClick={() => act({ op: 'order.reject', id: order.id })}>Reject</button>
              </div>
            </div>
          ))}
          {!data.orders.some((order) => order.status === 'PENDING') && <p className="text-sm">No pending orders.</p>}
        </div>
      )}

      {tab === 'Access' && (
        <div className="space-y-3">
          <form className="flex flex-wrap gap-2" onSubmit={(event) => { event.preventDefault(); act({ op: 'access.grant', ...grant }); }}>
            <input placeholder="Student email" value={grant.email} onChange={(event) => setGrant({ ...grant, email: event.target.value })} className="h-10 rounded-lg border px-3 bg-transparent" />
            <input placeholder="Course code" value={grant.courseCode} onChange={(event) => setGrant({ ...grant, courseCode: event.target.value.toUpperCase() })} className="h-10 rounded-lg border px-3 bg-transparent" />
            <button className="h-10 px-3 rounded-lg bg-[#0F766E] text-white">Grant</button>
            <button type="button" className="h-10 px-3 rounded-lg border" onClick={() => act({ op: 'access.revoke', ...grant })}>Revoke</button>
          </form>
          {data.students.map((student) => (
            <p key={student.email} className="text-sm">{student.name} · {student.email} · {(student.courses || []).join(', ') || 'no courses'}</p>
          ))}
        </div>
      )}

      {tab === 'Coupons' && (
        <div className="space-y-3">
          <form className="grid sm:grid-cols-3 gap-2" onSubmit={(event) => { event.preventDefault(); act({ op: 'coupon.save', ...coupon }); }}>
            <input placeholder="CODE" value={coupon.code} onChange={(event) => setCoupon({ ...coupon, code: event.target.value.toUpperCase() })} className="h-10 rounded-lg border px-3 bg-transparent" />
            <button type="button" onClick={() => setCoupon({ ...coupon, code: `CP-${Math.random().toString(36).slice(2, 8).toUpperCase()}` })}>Generate</button>
            <select value={coupon.discountType} onChange={(event) => setCoupon({ ...coupon, discountType: event.target.value })} className="h-10 rounded-lg border px-3 bg-transparent"><option value="percentage">percentage</option><option value="fixed">fixed</option></select>
            <input type="number" value={coupon.discountValue} onChange={(event) => setCoupon({ ...coupon, discountValue: Number(event.target.value) })} className="h-10 rounded-lg border px-3 bg-transparent" />
            <input type="number" placeholder="Min cart" value={coupon.minCartValue} onChange={(event) => setCoupon({ ...coupon, minCartValue: Number(event.target.value) })} className="h-10 rounded-lg border px-3 bg-transparent" />
            <input type="number" placeholder="Usage limit 0 = unlimited" value={coupon.usageLimit} onChange={(event) => setCoupon({ ...coupon, usageLimit: Number(event.target.value) })} className="h-10 rounded-lg border px-3 bg-transparent" />
            <input placeholder="Lock to course code" value={coupon.courseCode} onChange={(event) => setCoupon({ ...coupon, courseCode: event.target.value.toUpperCase() })} className="h-10 rounded-lg border px-3 bg-transparent" />
            <input type="datetime-local" onChange={(event) => setCoupon({ ...coupon, expiryDate: event.target.value ? new Date(event.target.value).toISOString() : '' })} className="h-10 rounded-lg border px-3 bg-transparent" />
            <button className="h-10 rounded-lg bg-[#0F766E] text-white">Save coupon</button>
          </form>
          {data.coupons.map((item) => (
            <p key={item.id} className="text-sm flex justify-between"><span>{item.code} · {item.discountType} {item.discountValue} · used {item.usageCount}/{item.usageLimit || '∞'} · {item.status}</span><button type="button" onClick={() => act({ op: 'coupon.delete', id: item.id })}>Delete</button></p>
          ))}
        </div>
      )}

      {tab === 'Workshops' && (
        <div className="space-y-3">
          <form className="grid gap-2" onSubmit={async (event) => {
            event.preventDefault();
            const imageData = await fileToData(event.target.cover.files[0]);
            await act({ op: 'workshop.save', ...workshop, imageData });
          }}>
            <input placeholder="Title" value={workshop.title} onChange={(event) => setWorkshop({ ...workshop, title: event.target.value })} className="h-10 rounded-lg border px-3 bg-transparent" />
            <textarea placeholder="Description" value={workshop.description} onChange={(event) => setWorkshop({ ...workshop, description: event.target.value })} className="min-h-24 rounded-lg border p-3 bg-transparent" />
            <input type="datetime-local" onChange={(event) => setWorkshop({ ...workshop, workshopDate: new Date(event.target.value).toISOString() })} className="h-10 rounded-lg border px-3 bg-transparent" />
            <input placeholder="Meeting link (private)" value={workshop.meetingLink} onChange={(event) => setWorkshop({ ...workshop, meetingLink: event.target.value })} className="h-10 rounded-lg border px-3 bg-transparent" />
            <input placeholder="Recording URL" value={workshop.recordingUrl} onChange={(event) => setWorkshop({ ...workshop, recordingUrl: event.target.value })} className="h-10 rounded-lg border px-3 bg-transparent" />
            <select value={workshop.status} onChange={(event) => setWorkshop({ ...workshop, status: event.target.value })} className="h-10 rounded-lg border px-3 bg-transparent"><option value="active">active</option><option value="archived">archived</option></select>
            <input name="cover" type="file" accept="image/*" />
            <button className="h-10 rounded-lg bg-[#0F766E] text-white">Save workshop</button>
          </form>
          {data.workshops.map((item) => (
            <div key={item.id} className="border rounded-xl p-3 text-sm">
              <p className="font-medium">{item.title} · {item.status} · {data.registrationCounts[item.id] || 0} attendees</p>
              <div className="flex gap-2 mt-2">
                <button type="button" onClick={() => setWorkshop(item)}>Edit</button>
                <button type="button" onClick={() => {
                  const recordingUrl = window.prompt('YouTube recording URL', item.recordingUrl || '');
                  if (recordingUrl != null) act({ op: 'workshop.save', ...item, status: 'archived', recordingUrl });
                }}>Archive</button>
                <button type="button" onClick={() => act({ op: 'workshop.delete', id: item.id })}>Delete</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'Broadcasts' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <form className="space-y-2" onSubmit={async (event) => {
            event.preventDefault();
            const imageData = await fileToData(event.target.banner.files[0]);
            await act({ op: 'announcement.save', ...broadcast, imageData });
          }}>
            <input placeholder="Title" value={broadcast.title} onChange={(event) => setBroadcast({ ...broadcast, title: event.target.value })} className="w-full h-10 rounded-lg border px-3 bg-transparent" />
            <textarea placeholder="Message" value={broadcast.message} onChange={(event) => setBroadcast({ ...broadcast, message: event.target.value })} className="w-full min-h-24 rounded-lg border p-3 bg-transparent" />
            <input type="datetime-local" onChange={(event) => setBroadcast({ ...broadcast, startDate: new Date(event.target.value).toISOString() })} className="w-full h-10 rounded-lg border px-3 bg-transparent" />
            <input type="datetime-local" onChange={(event) => setBroadcast({ ...broadcast, endDate: new Date(event.target.value).toISOString() })} className="w-full h-10 rounded-lg border px-3 bg-transparent" />
            <input placeholder="CTA URL" value={broadcast.actionUrl} onChange={(event) => setBroadcast({ ...broadcast, actionUrl: event.target.value })} className="w-full h-10 rounded-lg border px-3 bg-transparent" />
            <input name="banner" type="file" accept="image/*" />
            <button className="h-10 px-4 rounded-lg bg-[#0F766E] text-white">Publish broadcast</button>
          </form>
          <div className="border rounded-2xl p-4 max-w-sm">
            <p className="text-xs uppercase">Preview</p>
            <h3 className="text-xl">{broadcast.title || 'Title'}</h3>
            <p className="text-sm whitespace-pre-wrap">{broadcast.message || 'Message'}</p>
          </div>
          <div className="lg:col-span-2 space-y-2">
            {data.announcements.map((item) => (
              <p key={item.id} className="text-sm flex justify-between"><span>{item.title} · {item.status}</span><button type="button" onClick={() => act({ op: 'announcement.delete', id: item.id })}>Delete</button></p>
            ))}
            <form className="flex flex-wrap gap-2" onSubmit={(event) => { event.preventDefault(); act({ op: 'notify', ...note }); }}>
              <input placeholder="all or email" value={note.email} onChange={(event) => setNote({ ...note, email: event.target.value })} className="h-10 rounded-lg border px-3 bg-transparent" />
              <input placeholder="Bell message" value={note.message} onChange={(event) => setNote({ ...note, message: event.target.value })} className="h-10 rounded-lg border px-3 bg-transparent flex-1" />
              <input placeholder="Link" value={note.link} onChange={(event) => setNote({ ...note, link: event.target.value })} className="h-10 rounded-lg border px-3 bg-transparent" />
              <button className="h-10 px-3 rounded-lg border">Send bell</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
