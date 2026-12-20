import { useEffect, useState } from 'react';
import { api, taka } from '../portal/client';
import LoadGate from '../components/LoadGate';

export default function AdminPlatform() {
  const [data, setData] = useState(null);
  const [settings, setSettings] = useState(null);
  const [error, setError] = useState('');

  const load = () => api('/api/admin-platform', { auth: true }).then((payload) => {
    setData(payload);
    setSettings(payload.settings);
  }).catch((err) => setError(err.message));

  useEffect(() => { load(); }, []);

  const act = async (body) => {
    await api('/api/admin-platform', { auth: true, method: 'POST', body });
    load();
  };

  return (
    <div className="space-y-6">
      <LoadGate active={!data && !error} label="Loading revenue and gigs" />
      <h1 className="font-display text-3xl">Revenue, verification, and Gigs</h1>
      {error && <p className="text-sm text-[#DC2626]">{error}</p>}
      {data && (
        <>
          <div className="grid sm:grid-cols-3 gap-3">
            <div className="rounded-2xl border p-4"><p className="text-xs">Approved revenue</p><p className="text-2xl">{taka(data.revenueApproved)}</p></div>
            <div className="rounded-2xl border p-4"><p className="text-xs">Approved orders</p><p className="text-2xl">{data.ordersApproved}</p></div>
            <div className="rounded-2xl border p-4"><p className="text-xs">Pending payments</p><p className="text-2xl">{data.pendingOrders.length}</p></div>
          </div>

          {settings && (
            <form className="rounded-2xl border p-4 grid sm:grid-cols-2 gap-2" onSubmit={async (event) => { event.preventDefault(); await act({ op: 'settings', ...settings }); }}>
              <h2 className="sm:col-span-2 font-medium">Prices</h2>
              {['proMonthPrice', 'proSemesterPrice', 'creditPackPrice', 'creditPackSize', 'boostPrice', 'freeProposals', 'proProposalCredits'].map((key) => (
                <label key={key} className="text-sm">{key}
                  <input type="number" value={settings[key]} onChange={(event) => setSettings({ ...settings, [key]: event.target.value })} className="mt-1 w-full h-10 rounded-lg border px-3 bg-transparent" />
                </label>
              ))}
              <button className="h-10 px-4 rounded-lg bg-[#0F766E] text-white">Save prices</button>
            </form>
          )}

          <section className="space-y-2">
            <h2 className="font-medium">Pending Pro / credit / boost payments</h2>
            {data.pendingOrders.map((order) => (
              <article key={order.$id} className="rounded-xl border p-3 text-sm flex flex-wrap justify-between gap-2">
                <span>{order.kind} · {taka(order.amount)} · {order.transactionId}</span>
                <span className="flex gap-2">
                  <button type="button" className="underline" onClick={() => act({ op: 'order.approve', id: order.$id })}>Approve</button>
                  <button type="button" className="underline" onClick={() => act({ op: 'order.reject', id: order.$id })}>Reject</button>
                </span>
              </article>
            ))}
          </section>

          <section className="space-y-2">
            <h2 className="font-medium">Student ID checks</h2>
            {data.pendingVerifications.map((row) => (
              <article key={row.$id} className="rounded-xl border p-3 text-sm">
                <p>{row.note}</p>
                <button type="button" className="underline mr-3" onClick={() => act({ op: 'verify.approve', id: row.$id })}>Approve</button>
                <button type="button" className="underline" onClick={() => act({ op: 'verify.reject', id: row.$id })}>Reject</button>
              </article>
            ))}
          </section>

          <section className="space-y-2">
            <h2 className="font-medium">Gig moderation</h2>
            {data.gigs.map((gig) => (
              <article key={gig.$id} className="rounded-xl border p-3 text-sm flex justify-between gap-2">
                <span>{gig.title} · {gig.status}</span>
                <button type="button" className="underline" onClick={() => act({ op: 'gig.hide', id: gig.$id })}>Hide</button>
              </article>
            ))}
          </section>

          <section className="space-y-2">
            <h2 className="font-medium">Reports</h2>
            {data.openReports.map((row) => (
              <article key={row.$id} className="rounded-xl border p-3 text-sm space-y-1">
                <p>{row.targetType} · {row.reason}</p>
                <button type="button" className="underline mr-3" onClick={() => act({ op: 'report.close', id: row.$id })}>Close</button>
                <button type="button" className="underline mr-3" onClick={() => act({ op: 'trust.warn', userId: row.reporterId })}>Warn reporter</button>
                <button type="button" className="underline" onClick={() => act({ op: 'trust.suspend', userId: row.reporterId })}>Suspend reporter</button>
              </article>
            ))}
          </section>
        </>
      )}
    </div>
  );
}
