import React, { useEffect, useState } from 'react';
import { api } from '../portal/client';
import LoadGate, { PageBar } from '../components/LoadGate';

const PAGE = 8;

export default function AdminUsers() {
  const [q, setQ] = useState('');
  const [rows, setRows] = useState([]);
  const [page, setPage] = useState(1);
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(true);
  const [grant, setGrant] = useState({ email: '', courseCode: '' });

  const load = async (search = q) => {
    setLoading(true);
    try {
      const data = await api(`/api/admin-users?q=${encodeURIComponent(search)}`, { auth: true });
      setRows(data.users || []);
      setMsg('');
    } catch (error) {
      setMsg(error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load('');
  }, []);

  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const visible = rows.slice((page - 1) * PAGE, page * PAGE);

  const act = async (op) => {
    setMsg('');
    try {
      await api('/api/admin-users', { auth: true, method: 'POST', body: { op, ...grant } });
      setMsg(op === 'revoke' ? 'Access revoked' : 'Access granted');
      await load();
    } catch (error) {
      setMsg(error.message);
    }
  };

  return (
    <div className="space-y-4">
      <LoadGate active={loading} label="Loading users" />
      <h1 className="font-display text-3xl">Users & access</h1>
      <form className="flex flex-wrap gap-2" onSubmit={(event) => { event.preventDefault(); setPage(1); load(q); }}>
        <input value={q} onChange={(event) => setQ(event.target.value)} placeholder="Search name or email" className="h-10 px-3 rounded-lg border bg-transparent flex-1 min-w-[12rem]" />
        <button className="h-10 px-4 rounded-lg bg-[#0F766E] text-white">Search</button>
      </form>
      <form className="flex flex-wrap gap-2" onSubmit={(event) => { event.preventDefault(); act('grant'); }}>
        <input value={grant.email} onChange={(event) => setGrant({ ...grant, email: event.target.value })} placeholder="Student email" className="h-10 px-3 rounded-lg border bg-transparent" />
        <input value={grant.courseCode} onChange={(event) => setGrant({ ...grant, courseCode: event.target.value.toUpperCase() })} placeholder="Learn course code" className="h-10 px-3 rounded-lg border bg-transparent" />
        <button className="h-10 px-4 rounded-lg bg-[#0F766E] text-white">Grant</button>
        <button type="button" className="h-10 px-4 rounded-lg border" onClick={() => act('revoke')}>Revoke</button>
      </form>
      {msg && <p className="text-sm">{msg}</p>}
      <div className="space-y-2">
        {visible.map((row) => (
          <div key={row.id} className="rounded-xl border border-[#0F1C1A]/10 bg-[#FFFFFF] dark:bg-[#12201D] p-3 text-sm">
            <p className="font-medium">{row.name || 'Student'} · {row.email}</p>
            <p className="text-[#6B7C77]">{row.hasPlan ? 'Study plan saved' : 'No study plan'} · {(row.courses || []).join(', ') || 'No Learn courses'}</p>
          </div>
        ))}
      </div>
      <PageBar page={page} pages={pages} onPage={setPage} />
    </div>
  );
}
