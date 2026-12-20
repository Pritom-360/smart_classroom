import React, { useEffect, useState } from 'react';
import { api } from '../portal/client';

export default function AdminCommunity() {
  const [data, setData] = useState(null);
  const [msg, setMsg] = useState('');

  const load = () => api('/api/admin-league?view=community', { auth: true }).then(setData).catch((error) => setMsg(error.message));
  useEffect(() => { load(); }, []);

  const act = async (body) => {
    await api('/api/admin-league', { auth: true, method: 'POST', body });
    load();
  };

  if (!data) return <p className="text-sm">{msg || 'Loading community…'}</p>;

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl">Community & squads</h1>
      <section className="space-y-2">
        <h2 className="font-medium">Reports</h2>
        {(data.reports || []).map((row) => (
          <div key={row.$id} className="rounded-xl border p-3 text-sm flex justify-between gap-2">
            <span>{row.targetType} · {row.reason} · {row.status}</span>
            <button type="button" className="underline" onClick={() => act({ op: 'report.close', id: row.$id })}>Close</button>
          </div>
        ))}
      </section>
      <section className="space-y-2">
        <h2 className="font-medium">Posts</h2>
        {(data.posts || []).map((row) => (
          <div key={row.$id} className="rounded-xl border p-3 text-sm flex justify-between gap-2">
            <span>{row.title} · {row.status}</span>
            <button type="button" className="underline" onClick={() => act({ op: 'post.delete', id: row.$id })}>Remove</button>
          </div>
        ))}
      </section>
      <section className="space-y-2">
        <h2 className="font-medium">Squads</h2>
        {(data.squads || []).map((row) => (
          <div key={row.$id} className="rounded-xl border p-3 text-sm flex justify-between gap-2">
            <span>{row.name}</span>
            {!row.official && <button type="button" className="underline" onClick={() => act({ op: 'squad.delete', id: row.$id })}>Delete</button>}
          </div>
        ))}
      </section>
      <section className="space-y-2">
        <h2 className="font-medium">Profiles</h2>
        {(data.profiles || []).map((row) => (
          <div key={row.$id} className="rounded-xl border p-3 text-sm flex justify-between gap-2">
            <span>{row.displayName} · {row.profileCompleteness || 0}%</span>
            <button type="button" className="underline" onClick={() => act({ op: 'profile.feature', id: row.$id, featured: !row.featured, verified: true })}>{row.featured ? 'Unfeature' : 'Feature'}</button>
          </div>
        ))}
      </section>
    </div>
  );
}
