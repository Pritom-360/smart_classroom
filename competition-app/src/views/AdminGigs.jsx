import { useEffect, useState } from 'react';
import { api } from '../portal/client';
import LoadGate from '../components/LoadGate';
import {
  AdminBadge,
  AdminDrawer,
  AdminEmpty,
  AdminNotice,
  AdminPage,
  AdminRow,
  adminDanger,
  adminField,
  adminGhost,
  adminPrimary,
} from '../components/AdminKit';

export default function AdminGigs({ embedded = false }) {
  const [data, setData] = useState(null);
  const [q, setQ] = useState('');
  const [error, setError] = useState('');
  const [active, setActive] = useState(null);

  const load = () => api('/api/admin-platform', { auth: true }).then(setData).catch((err) => setError(err.message));
  useEffect(() => { load(); }, []);

  const act = async (body) => {
    await api('/api/admin-platform', { auth: true, method: 'POST', body });
    load();
    setActive(null);
  };

  const gigs = (data?.gigs || []).filter((gig) => `${gig.title} ${gig.status} ${gig.category}`.toLowerCase().includes(q.toLowerCase()));

  const body = (
    <>
      <LoadGate active={!data && !error} label="Loading gigs" />
      {error && <AdminNotice tone="error">{error}</AdminNotice>}
      <input value={q} onChange={(event) => setQ(event.target.value)} placeholder="Search gigs" className={adminField} />
      <div className="space-y-2">
        {gigs.map((gig) => (
          <AdminRow key={gig.$id}>
            <div>
              <p className="font-medium">{gig.title}</p>
              <p className="text-xs text-[#6B7C77]">৳{gig.budget || 0} · {gig.category || 'General'}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <AdminBadge tone={gig.status === 'open' ? 'green' : 'muted'}>{gig.status}</AdminBadge>
              <button type="button" className={adminGhost} onClick={() => setActive(gig)}>Manage</button>
            </div>
          </AdminRow>
        ))}
        {!gigs.length && data && <AdminEmpty>No gigs match this search.</AdminEmpty>}
      </div>
      <section className="space-y-2">
        <h2 className="font-medium">Open reports</h2>
        {(data?.openReports || []).map((row) => (
          <AdminRow key={row.$id}>
            <p>{row.targetType} · {row.reason}</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={adminGhost} onClick={() => act({ op: 'report.close', id: row.$id })}>Resolve</button>
              <button type="button" className={adminGhost} onClick={() => act({ op: 'trust.warn', userId: row.reporterId })}>Warn reporter</button>
              <button type="button" className={adminDanger} onClick={() => act({ op: 'trust.suspend', userId: row.reporterId })}>Suspend reporter</button>
            </div>
          </AdminRow>
        ))}
      </section>
      <AdminDrawer open={Boolean(active)} title={active?.title || 'Gig'} onClose={() => setActive(null)}>
        {active && (
          <div className="space-y-3 text-sm">
            <p>{active.description || 'No description'}</p>
            <p className="text-[#6B7C77]">Status {active.status} · Budget ৳{active.budget || 0}</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={adminPrimary} onClick={() => act({ op: 'gig.boost', id: active.$id })}>Boost 3 days</button>
              <button type="button" className={adminGhost} onClick={() => act({ op: 'gig.open', id: active.$id })}>Reopen</button>
              <button type="button" className={adminGhost} onClick={() => act({ op: 'gig.close', id: active.$id })}>Close</button>
              <button type="button" className={adminDanger} onClick={() => act({ op: 'gig.hide', id: active.$id })}>Hide</button>
            </div>
          </div>
        )}
      </AdminDrawer>
    </>
  );

  if (embedded) return <div className="space-y-4">{body}</div>;
  return <AdminPage title="Gigs & Disputes" hint="Search, boost, close, hide, or reopen a gig.">{body}</AdminPage>;
}
