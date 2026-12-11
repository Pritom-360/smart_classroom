import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../portal/client';

export default function AdminMentor() {
  const [form, setForm] = useState({ enabled: true, mentorName: 'EMO', welcome: '', dailyLimit: 20, contextLimit: 6 });
  const [msg, setMsg] = useState('');

  useEffect(() => {
    api('/api/admin-mentor', { auth: true }).then(setForm).catch((error) => setMsg(error.message));
  }, []);

  const save = async (event) => {
    event.preventDefault();
    setMsg('');
    try {
      await api('/api/admin-mentor', { auth: true, method: 'POST', body: form });
      setMsg('Mentor settings saved.');
    } catch (error) {
      setMsg(error.message);
    }
  };

  return (
    <form onSubmit={save} className="max-w-xl mx-auto px-4 py-8 space-y-3">
      <div className="flex justify-between">
        <h1 className="font-display text-3xl">SRLeague mentor</h1>
        <Link to="/admin" className="text-sm underline">Back</Link>
      </div>
      <p className="text-sm text-[#4A5C58]">Students drag Ria anywhere. Groq GPT-OSS 20B answers. Daily cap and short memory stop spam.</p>
      <label className="flex gap-2 text-sm"><input type="checkbox" checked={form.enabled} onChange={(event) => setForm({ ...form, enabled: event.target.checked })} /> Mentor on</label>
      <input value={form.mentorName} onChange={(event) => setForm({ ...form, mentorName: event.target.value })} className="w-full h-10 rounded-lg border px-3 bg-transparent" placeholder="Name" />
      <textarea value={form.welcome} onChange={(event) => setForm({ ...form, welcome: event.target.value })} className="w-full min-h-24 rounded-lg border p-3 bg-transparent" placeholder="Welcome line" />
      <label className="text-sm block">Messages per IP per day
        <input type="number" min="5" max="40" value={form.dailyLimit} onChange={(event) => setForm({ ...form, dailyLimit: Number(event.target.value) })} className="mt-1 w-full h-10 rounded-lg border px-3 bg-transparent" />
      </label>
      <label className="text-sm block">Remember last messages
        <input type="number" min="2" max="8" value={form.contextLimit} onChange={(event) => setForm({ ...form, contextLimit: Number(event.target.value) })} className="mt-1 w-full h-10 rounded-lg border px-3 bg-transparent" />
      </label>
      <button className="h-10 px-4 rounded-lg bg-[#0F766E] text-white">Save</button>
      {msg && <p className="text-sm">{msg}</p>}
    </form>
  );
}
