import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../portal/client';
import AdminBroadcast from './AdminBroadcast';
import AdminMail from './AdminMail';
import AdminMailOps from './AdminMailOps';
import {
  AdminDrawer,
  AdminEmpty,
  AdminNotice,
  AdminPage,
  AdminRow,
  AdminSection,
  AdminTabs,
  AdminToggle,
  adminArea,
  adminDanger,
  adminField,
  adminGhost,
  adminPrimary,
} from '../components/AdminKit';

const blank = { id: '', title: '', message: '', startDate: '', endDate: '', actionUrl: '', status: 'active' };

function toLocal(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default function AdminComms() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'reminders';
  const [data, setData] = useState(null);
  const [draft, setDraft] = useState(null);
  const [note, setNote] = useState({ email: 'all', message: '', link: '' });
  const [msg, setMsg] = useState('');

  const load = () => api('/api/admin-portal', { auth: true }).then(setData).catch((error) => setMsg(error.message));
  useEffect(() => { load(); }, []);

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

  const setTab = (next) => {
    const copy = new URLSearchParams(params);
    if (next === 'reminders') copy.delete('tab');
    else copy.set('tab', next);
    setParams(copy);
  };

  return (
    <AdminPage title="Communications" hint="Reminders, broadcasts, digest, mail budget, and on-site announcements. Switches live here.">
      <AdminTabs tabs={[['reminders', 'Reminders'], ['broadcasts', 'Broadcasts'], ['digest', 'Digest'], ['announcements', 'Announcements']]} value={tab} onChange={setTab} />
      {msg && <AdminNotice>{msg}</AdminNotice>}
      {tab === 'reminders' && <AdminMailOps embedded />}
      {tab === 'broadcasts' && <AdminBroadcast embedded />}
      {tab === 'digest' && <AdminMail embedded />}
      {tab === 'announcements' && (
        <AdminSection title="On-site announcements" actions={<button type="button" className={adminPrimary} onClick={() => setDraft({ ...blank })}>+ New announcement</button>}>
          {(data?.announcements || []).map((item) => (
            <AdminRow key={item.id}>
              <div>
                <p className="font-medium">{item.title}</p>
                <p className="text-xs text-[#6B7C77]">{item.status}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <AdminToggle checked={item.status !== 'inactive'} onChange={() => act({ op: 'announcement.save', ...item, status: item.status === 'inactive' ? 'active' : 'inactive' })} />
                <button type="button" className={adminGhost} onClick={() => setDraft(item)}>Edit</button>
                <button type="button" className={adminDanger} onClick={() => { if (window.confirm('Delete this announcement?')) act({ op: 'announcement.delete', id: item.id }); }}>Delete</button>
              </div>
            </AdminRow>
          ))}
          {!data?.announcements?.length && <AdminEmpty>No announcements yet.</AdminEmpty>}
          <form className="flex flex-wrap gap-2 pt-2" onSubmit={(event) => { event.preventDefault(); act({ op: 'notify', ...note }); }}>
            <input className={`${adminField} max-w-[10rem]`} placeholder="all or one email" value={note.email} onChange={(event) => setNote({ ...note, email: event.target.value })} />
            <input className={`${adminField} flex-1 min-w-[12rem]`} placeholder="Bell message" value={note.message} onChange={(event) => setNote({ ...note, message: event.target.value })} />
            <input className={`${adminField} max-w-[12rem]`} placeholder="Link" value={note.link} onChange={(event) => setNote({ ...note, link: event.target.value })} />
            <button className={adminGhost}>Send bell</button>
          </form>
        </AdminSection>
      )}
      <AdminDrawer open={Boolean(draft)} title={draft?.id ? 'Edit announcement' : 'New announcement'} dirty onClose={() => setDraft(null)} onSave={() => act({ op: 'announcement.save', ...draft, startDate: draft.startDate || new Date().toISOString(), endDate: draft.endDate || new Date(Date.now() + 86400000).toISOString() }).then(() => setDraft(null))}>
        {draft && (
          <>
            <input className={adminField} placeholder="Title" value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} />
            <textarea className={adminArea} placeholder="Message" value={draft.message} onChange={(event) => setDraft({ ...draft, message: event.target.value })} />
            <input className={adminField} type="datetime-local" value={toLocal(draft.startDate)} onChange={(event) => setDraft({ ...draft, startDate: event.target.value ? new Date(event.target.value).toISOString() : '' })} />
            <input className={adminField} type="datetime-local" value={toLocal(draft.endDate)} onChange={(event) => setDraft({ ...draft, endDate: event.target.value ? new Date(event.target.value).toISOString() : '' })} />
            <input className={adminField} placeholder="Button link" value={draft.actionUrl || ''} onChange={(event) => setDraft({ ...draft, actionUrl: event.target.value })} />
          </>
        )}
      </AdminDrawer>
    </AdminPage>
  );
}
