import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../portal/client';
import LoadGate, { PageBar } from '../components/LoadGate';
import AdminSurveys from './AdminSurveys';
import {
  AdminBadge,
  AdminDrawer,
  AdminEmpty,
  AdminNotice,
  AdminPage,
  AdminRow,
  AdminTabs,
  AdminMeter,
  AdminToggle,
  adminDanger,
  adminField,
  adminGhost,
  adminPrimary,
} from '../components/AdminKit';

const PAGE = 10;

export default function AdminUsers() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'users';
  const [q, setQ] = useState(params.get('q') || '');
  const [university, setUniversity] = useState('');
  const [verified, setVerified] = useState('');
  const [pro, setPro] = useState('');
  const [completeness, setCompleteness] = useState('');
  const [role, setRole] = useState('');
  const [rows, setRows] = useState([]);
  const [page, setPage] = useState(1);
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(true);
  const [active, setActive] = useState(null);
  const [credits, setCredits] = useState(0);
  const [grant, setGrant] = useState({ email: '', courseCode: '' });
  const [profileDraft, setProfileDraft] = useState(null);
  const [verifications, setVerifications] = useState([]);
  const [learnCourses, setLearnCourses] = useState([]);

  const load = async (search = q) => {
    setLoading(true);
    try {
      const query = new URLSearchParams({ q: search, university, verified, pro });
      const data = await api(`/api/admin-users?${query}`, { auth: true });
      setRows(data.users || []);
      const platform = await api('/api/admin-platform', { auth: true });
      setVerifications(platform.pendingVerifications || []);
      const portal = await api('/api/admin-portal', { auth: true });
      setLearnCourses(portal.courses || []);
      setMsg('');
    } catch (error) {
      setMsg(error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(q); }, []);

  const filtered = useMemo(() => rows.filter((row) => {
    if (completeness === 'low' && row.completeness >= 50) return false;
    if (completeness === 'high' && row.completeness < 50) return false;
    if (role === 'admin' && String(row.role || '') !== 'admin') return false;
    if (role === 'student' && String(row.role || '') === 'admin') return false;
    return true;
  }), [rows, completeness, role]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));
  const visible = filtered.slice((page - 1) * PAGE, page * PAGE);
  const universities = [...new Set(rows.map((row) => row.university).filter(Boolean))];

  const act = async (op, extra = {}) => {
    setMsg('');
    try {
      await api('/api/admin-users', { auth: true, method: 'POST', body: { op, ...grant, ...extra } });
      setMsg('Saved');
      await load();
      if (active) {
        const next = (await api(`/api/admin-users?q=${encodeURIComponent(active.email)}`, { auth: true })).users?.[0];
        if (next) {
          setActive(next);
          setCredits(next.credits || 0);
        }
      }
    } catch (error) {
      setMsg(error.message);
    }
  };

  const review = async (op, id) => {
    await api('/api/admin-platform', { auth: true, method: 'POST', body: { op, id } });
    await load();
  };

  const setTab = (next) => {
    const copy = new URLSearchParams(params);
    if (next === 'users') copy.delete('tab');
    else copy.set('tab', next);
    setParams(copy);
  };

  return (
    <AdminPage title="Users & Surveys" hint="Open a student to manage verification, Pro, credits, Learn access, League profile, and account status.">
      <AdminTabs tabs={[['users', 'Users'], ['verify', 'Student ID checks'], ['surveys', 'Onboarding surveys']]} value={tab} onChange={setTab} />
      {tab === 'surveys' && <AdminSurveys embedded />}
      {tab === 'verify' && (
        <div className="space-y-2">
          <LoadGate active={loading} label="Loading verifications" />
          {verifications.map((row) => (
            <AdminRow key={row.$id}>
              <div>
                <p className="font-medium">{row.note || 'Student ID submission'}</p>
                <p className="text-xs text-[#6B7C77]">{row.userId}</p>
              </div>
              <div className="flex gap-2">
                <button type="button" className={adminPrimary} onClick={() => review('verify.approve', row.$id)}>Approve</button>
                <button type="button" className={adminGhost} onClick={() => review('verify.reject', row.$id)}>Reject</button>
              </div>
            </AdminRow>
          ))}
          {!verifications.length && <AdminEmpty>No pending student ID checks.</AdminEmpty>}
        </div>
      )}
      {tab === 'users' && (
        <>
          <LoadGate active={loading} label="Loading users" />
          <form className="flex flex-wrap gap-2" onSubmit={(event) => { event.preventDefault(); setPage(1); load(q); }}>
            <input value={q} onChange={(event) => setQ(event.target.value)} placeholder="Search name, email, university" className={`${adminField} flex-1 min-w-[12rem]`} />
            <select value={university} onChange={(event) => setUniversity(event.target.value)} className={`${adminField} max-w-[12rem]`}>
              <option value="">All universities</option>
              {universities.map((item) => <option key={item}>{item}</option>)}
            </select>
            <select value={verified} onChange={(event) => setVerified(event.target.value)} className={`${adminField} max-w-[10rem]`}>
              <option value="">Verified any</option>
              <option value="1">Verified only</option>
            </select>
            <select value={pro} onChange={(event) => setPro(event.target.value)} className={`${adminField} max-w-[10rem]`}>
              <option value="">Pro any</option>
              <option value="1">Pro only</option>
            </select>
            <select value={completeness} onChange={(event) => setCompleteness(event.target.value)} className={`${adminField} max-w-[12rem]`}>
              <option value="">Any completeness</option>
              <option value="low">Under 50%</option>
              <option value="high">50% or more</option>
            </select>
            <select value={role} onChange={(event) => setRole(event.target.value)} className={`${adminField} max-w-[10rem]`}>
              <option value="">Any role</option>
              <option value="student">Student</option>
              <option value="admin">Admin</option>
            </select>
            <button className={adminPrimary}>Search</button>
          </form>
          {msg && <AdminNotice>{msg}</AdminNotice>}
          <div className="space-y-2">
            {visible.map((row) => (
              <button key={row.id} type="button" onClick={() => { setActive(row); setCredits(row.credits || 0); setGrant({ email: row.email, courseCode: '' }); setProfileDraft({ displayName: row.name, university: row.university, featured: row.featured }); }} className="w-full text-left">
                <AdminRow>
                  <div className="min-w-0">
                    <p className="font-medium">{row.name || 'Student'} · {row.email}</p>
                    <p className="text-xs text-[#6B7C77] mt-1">{row.university || 'No university'} · {row.role === 'admin' ? 'admin' : 'student'}</p>
                  </div>
                  <AdminMeter value={row.completeness} />
                  <div className="flex flex-wrap gap-1">
                    {row.verified && <AdminBadge tone="green">Verified</AdminBadge>}
                    {row.pro && <AdminBadge tone="teal">Pro</AdminBadge>}
                    {row.featured && <AdminBadge tone="amber">Featured</AdminBadge>}
                    {row.suspended && <AdminBadge tone="red">Suspended</AdminBadge>}
                    {!row.verified && !row.pro && !row.suspended && <AdminBadge>Free</AdminBadge>}
                  </div>
                </AdminRow>
              </button>
            ))}
          </div>
          {!visible.length && !loading && <AdminEmpty>No students match these filters.</AdminEmpty>}
          <PageBar page={page} pages={pages} onPage={setPage} />
        </>
      )}

      <AdminDrawer open={Boolean(active)} title={active?.name || 'Student'} onClose={() => setActive(null)}>
        {active && (
          <div className="space-y-4 text-sm">
            <div>
              <p>{active.email}</p>
              <p className="text-[#6B7C77]">{active.university || 'No university'} · {active.credits} gig credits</p>
              <AdminMeter value={active.completeness} />
              <p className="text-[#6B7C77]">{(active.courses || []).join(', ') || 'No Learn courses'}</p>
            </div>
            <AdminToggle checked={active.verified} onChange={() => act(active.verified ? 'unverify' : 'verify', { userId: active.userId })} label="Verified Student" />
            <AdminToggle checked={active.pro} onChange={() => act(active.pro ? 'revokePro' : 'grantPro', { userId: active.userId })} label="Pro Pass" />
            <AdminToggle checked={Boolean(active.featured)} onChange={() => act('feature', { userId: active.userId, featured: !active.featured })} label="Feature League profile" />
            <AdminToggle checked={!active.suspended} onChange={() => act(active.suspended ? 'unsuspend' : 'suspend', { userId: active.userId })} label={active.suspended ? 'Suspended' : 'Account active'} />
            <label className="block">Gig credits
              <div className="flex gap-2 mt-1">
                <input type="number" min="0" value={credits} onChange={(event) => setCredits(Number(event.target.value))} className={adminField} />
                <button type="button" className={adminGhost} onClick={() => act('setCredits', { userId: active.userId, credits })}>Save</button>
              </div>
            </label>
            <form className="space-y-2" onSubmit={(event) => { event.preventDefault(); act('grant'); }}>
              <select value={grant.courseCode} onChange={(event) => setGrant({ ...grant, courseCode: event.target.value })} className={adminField}>
                <option value="">Choose a Learn course</option>
                {learnCourses.map((course) => <option key={course.id || course.courseCode} value={course.courseCode}>{course.title} ({course.courseCode})</option>)}
              </select>
              <div className="flex gap-2">
                <button className={adminPrimary}>Grant course</button>
                <button type="button" className={adminGhost} onClick={() => act('revoke')}>Revoke course</button>
              </div>
            </form>
            {profileDraft && (
              <form className="space-y-2" onSubmit={(event) => { event.preventDefault(); act('profile', { userId: active.userId, displayName: profileDraft.displayName, university: profileDraft.university }); }}>
                <p className="font-medium">League profile</p>
                <input className={adminField} value={profileDraft.displayName || ''} onChange={(event) => setProfileDraft({ ...profileDraft, displayName: event.target.value })} placeholder="Display name" />
                <input className={adminField} value={profileDraft.university || ''} onChange={(event) => setProfileDraft({ ...profileDraft, university: event.target.value })} placeholder="University" />
                <button className={adminGhost}>Save profile</button>
              </form>
            )}
            <div className="flex flex-wrap gap-2">
              <button type="button" className={adminGhost} onClick={() => act('warn', { userId: active.userId })}>Warn</button>
              <button type="button" className={adminDanger} onClick={() => act(active.suspended ? 'unsuspend' : 'suspend', { userId: active.userId })}>{active.suspended ? 'Unban' : 'Suspend'}</button>
            </div>
          </div>
        )}
      </AdminDrawer>
    </AdminPage>
  );
}
