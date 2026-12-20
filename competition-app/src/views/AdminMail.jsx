import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { sendAdminMail } from '../lib/mail';
import { account } from '../lib/appwrite';
import { useAuth } from '../context/AuthContext';
import { COLLECTIONS, Query, listAll } from '../lib/appwrite';
import { adminField, adminGhost, adminPrimary } from '../components/AdminKit';

export default function AdminMail({ embedded = false }) {
  const { user } = useAuth();
  const [subject, setSubject] = useState('');
  const [bodyHtml, setBodyHtml] = useState('<p>Hello from NoteLab,</p><p></p>');
  const [segment, setSegment] = useState('all');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(false);
  const [logs, setLogs] = useState([]);
  const [campaigns, setCampaigns] = useState([]);

  const loadLogs = async () => {
    try {
      const [l, c] = await Promise.all([
        listAll(COLLECTIONS.mail_logs, [Query.orderDesc('$createdAt')]),
        listAll(COLLECTIONS.mail_campaigns, [Query.orderDesc('$createdAt')]),
      ]);
      setLogs(l.slice(0, 40));
      setCampaigns(c.slice(0, 20));
    } catch {
      /* optional if perms deny */
    }
  };

  useEffect(() => {
    loadLogs();
  }, []);

  const send = async (e) => {
    e.preventDefault();
    setLoading(true);
    setStatus('');
    try {
      const res = await sendAdminMail({
        subject,
        bodyHtml,
        segment,
        createdBy: user?.$id || '',
        kind: 'broadcast',
      });
      setStatus(`Sent ${res.sent}/${res.total}`);
      loadLogs();
    } catch (err) {
      setStatus(err.message);
    } finally {
      setLoading(false);
    }
  };

  const sendDigest = async () => {
    setLoading(true);
    setStatus('');
    try {
      const { jwt } = await account.createJWT();
      const res = await fetch('/api/mail-digest', {
        method: 'POST',
        headers: { Authorization: `Bearer ${jwt}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Digest failed');
      setStatus(
        data.reason === 'nothing_new'
          ? 'Nothing new this week — no digest sent.'
          : `Digest sent ${data.sent}/${data.total}`
      );
      loadLogs();
    } catch (err) {
      setStatus(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {!embedded && (
        <div className="flex justify-between items-center">
          <h1 className="text-2xl font-semibold">Mail center</h1>
          <Link to="/admin" className="text-sm text-[#0F766E]">
            Back
          </Link>
        </div>
      )}
      <form onSubmit={send} className="space-y-3 p-4 rounded-2xl border border-[#0F1C1A]/8 dark:border-white/10 bg-white dark:bg-[#12201D]">
        <input
          className={adminField}
          placeholder="Subject"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          required
        />
        <select
          className={adminField}
          value={segment}
          onChange={(e) => setSegment(e.target.value)}
        >
          <option value="all">All users</option>
          <option value="competitors">Competitors</option>
          <option value="contributors">Contributors</option>
        </select>
        <textarea
          className="w-full min-h-[180px] rounded-lg border border-[#0F1C1A]/8 dark:border-white/10 p-3 bg-transparent font-mono text-sm"
          value={bodyHtml}
          onChange={(e) => setBodyHtml(e.target.value)}
          required
        />
        <div className="flex flex-wrap gap-2">
          <button disabled={loading} className={adminPrimary}>Send campaign</button>
          <button type="button" disabled={loading} onClick={sendDigest} className={adminGhost}>Run weekly digest</button>
        </div>
      </form>
      {status && <p className="text-sm">{status}</p>}

      <section className="space-y-2">
        <h2 className="font-medium">Recent campaigns</h2>
        {campaigns.length === 0 && <p className="text-sm text-[#6B7C77]">No campaigns yet.</p>}
        {campaigns.map((c) => (
          <div key={c.$id} className="text-sm rounded-xl border border-[#0F1C1A]/8 dark:border-white/10 px-3 py-2">
            <span className="font-medium">{c.subject}</span> · {c.segment} · {c.status} · sent{' '}
            {c.sentCount ?? 0}
          </div>
        ))}
      </section>

      <section className="space-y-2">
        <h2 className="font-medium">Mail logs</h2>
        {logs.length === 0 && <p className="text-sm text-[#6B7C77]">No logs yet.</p>}
        {logs.map((l) => (
          <div key={l.$id} className="text-xs rounded-xl border border-[#0F1C1A]/8 dark:border-white/10 px-3 py-2 flex flex-wrap gap-x-3">
            <span>{l.toEmail}</span>
            <span>{l.kind || 'broadcast'}</span>
            <span className={l.status === 'sent' ? 'text-emerald-700' : 'text-red-600'}>
              {l.status}
            </span>
            <span className="text-[#6B7C77]">{new Date(l.$createdAt).toLocaleString()}</span>
          </div>
        ))}
      </section>
    </div>
  );
}
