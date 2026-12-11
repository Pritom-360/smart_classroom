import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  databases,
  DB_ID,
  COLLECTIONS,
  Query,
  listAll,
} from '../lib/appwrite';

export default function StudyLibrary() {
  const { user, profile, refreshProfile } = useAuth();
  const [saves, setSaves] = useState([]);
  const [activity, setActivity] = useState([]);
  const [contribs, setContribs] = useState([]);
  const [showName, setShowName] = useState(true);
  const [msg, setMsg] = useState('');

  const load = async () => {
    if (!user) return;
    const [s, a, c] = await Promise.all([
      listAll(COLLECTIONS.saved_notes, [Query.equal('userId', user.$id)]),
      listAll(COLLECTIONS.activity_events, [Query.equal('userId', user.$id)]),
      listAll(COLLECTIONS.contribution_requests, [Query.equal('userId', user.$id)]),
    ]);
    setSaves(s);
    setActivity(a.slice(0, 30));
    setContribs(c);
    setShowName(profile?.showAsContributor !== false);
  };

  useEffect(() => {
    load();
  }, [user, profile]);

  const toggleCredit = async () => {
    if (!profile) return;
    const next = !showName;
    await databases.updateDocument(DB_ID, COLLECTIONS.profiles, profile.$id, {
      showAsContributor: next,
    });
    setShowName(next);
    await refreshProfile();
    setMsg(next ? 'Your name will show on approved contributions.' : 'Your name is hidden on contributions.');
  };

  const removeSave = async (id) => {
    await databases.deleteDocument(DB_ID, COLLECTIONS.saved_notes, id);
    load();
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-10 space-y-8">
      <h1 className="text-2xl font-semibold">My study library</h1>
      {msg && <p className="text-sm text-emerald-700">{msg}</p>}

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-medium">Saved notes</h2>
          <Link to="/contribute" className="text-sm text-[#0F766E]">
            Contribute a resource
          </Link>
        </div>
        {saves.length === 0 && <p className="text-sm text-[#6B7C77]">Nothing saved yet.</p>}
        {saves.map((s) => (
          <div key={s.$id} className="flex justify-between gap-3 p-3 border rounded-lg bg-white dark:bg-[#12201D]">
            <div>
              <div className="font-medium">{s.title || 'Saved item'}</div>
              <div className="text-xs text-[#6B7C77]">{s.note}</div>
              {s.materialId && (
                <Link className="text-sm text-[#0F766E]" to={`/viewer?material=${s.materialId}`}>
                  Open in sandbox
                </Link>
              )}
            </div>
            <button type="button" className="text-sm text-red-600" onClick={() => removeSave(s.$id)}>
              Remove
            </button>
          </div>
        ))}
      </section>

      <section className="space-y-3">
        <h2 className="font-medium">My contributions</h2>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={showName} onChange={toggleCredit} />
          Show my name when contributions are approved
        </label>
        {contribs.map((c) => (
          <div key={c.$id} className="p-3 border rounded-lg text-sm">
            <span className="font-medium">{c.title || c.type}</span> — {c.status}
          </div>
        ))}
      </section>

      <section className="space-y-3">
        <h2 className="font-medium">Recent activity</h2>
        {activity.map((a) => (
          <div key={a.$id} className="text-sm text-[#6B7C77]">
            {a.type} · {new Date(a.$createdAt).toLocaleString()}
          </div>
        ))}
      </section>

      <p className="text-sm">
        Competition entries live in your{' '}
        <Link className="text-[#0F766E]" to="/dashboard">
          competition dashboard
        </Link>
        .
      </p>
    </div>
  );
}

export async function logActivity(userId, type, meta = {}) {
  if (!userId) return;
  try {
    await databases.createDocument(
      DB_ID,
      COLLECTIONS.activity_events,
      ID.unique(),
      {
        userId,
        type,
        meta: JSON.stringify(meta),
      },
      userPerms(userId)
    );
  } catch {
    /* ignore */
  }
}
