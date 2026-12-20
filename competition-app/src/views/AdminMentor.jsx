import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../portal/client';

export default function AdminMentor() {
  const [form, setForm] = useState({ enabled: true, mentorName: 'EMO', welcome: '', dailyLimit: 20, contextLimit: 6, planChatDailyLimit: 5, planAuditDailyLimit: 1, globalDailyAiBudget: 85, digestDailyCap: 65, digestEnabled: false });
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
      <p className="text-sm text-[#4A5C58]">Students drag EMO anywhere. Groq GPT-OSS 20B answers. Daily caps keep the free tier usable.</p>
      <label className="flex gap-2 text-sm"><input type="checkbox" checked={form.enabled} onChange={(event) => setForm({ ...form, enabled: event.target.checked })} /> Mentor on</label>
      <input value={form.mentorName} onChange={(event) => setForm({ ...form, mentorName: event.target.value })} className="w-full h-10 rounded-lg border px-3 bg-transparent" placeholder="Name" />
      <textarea value={form.welcome} onChange={(event) => setForm({ ...form, welcome: event.target.value })} className="w-full min-h-24 rounded-lg border p-3 bg-transparent" placeholder="Welcome line" />
      <label className="text-sm block">Messages per IP per day
        <input type="number" min="5" max="40" value={form.dailyLimit} onChange={(event) => setForm({ ...form, dailyLimit: Number(event.target.value) })} className="mt-1 w-full h-10 rounded-lg border px-3 bg-transparent" />
      </label>
      <label className="text-sm block">Remember last messages
        <input type="number" min="2" max="8" value={form.contextLimit} onChange={(event) => setForm({ ...form, contextLimit: Number(event.target.value) })} className="mt-1 w-full h-10 rounded-lg border px-3 bg-transparent" />
      </label>
      <label className="text-sm block">My Plan chat turns per user per day
        <input type="number" min="1" max="12" value={form.planChatDailyLimit || 5} onChange={(event) => setForm({ ...form, planChatDailyLimit: Number(event.target.value) })} className="mt-1 w-full h-10 rounded-lg border px-3 bg-transparent" />
      </label>
      <label className="text-sm block">Plan generate or audit per user per day
        <input type="number" min="1" max="3" value={form.planAuditDailyLimit || 1} onChange={(event) => setForm({ ...form, planAuditDailyLimit: Number(event.target.value) })} className="mt-1 w-full h-10 rounded-lg border px-3 bg-transparent" />
      </label>
      <label className="text-sm block">Global AI calls per day
        <input type="number" min="10" max="95" value={form.globalDailyAiBudget || 85} onChange={(event) => setForm({ ...form, globalDailyAiBudget: Number(event.target.value) })} className="mt-1 w-full h-10 rounded-lg border px-3 bg-transparent" />
      </label>
      <label className="text-sm block">Daily digest cap
        <input type="number" min="1" max="65" value={form.digestDailyCap || 65} onChange={(event) => setForm({ ...form, digestDailyCap: Number(event.target.value) })} className="mt-1 w-full h-10 rounded-lg border px-3 bg-transparent" />
      </label>
      <label className="flex gap-2 text-sm"><input type="checkbox" checked={Boolean(form.digestEnabled)} onChange={(event) => setForm({ ...form, digestEnabled: event.target.checked })} /> Enable daily digest cron</label>
      <label className="flex gap-2 text-sm"><input type="checkbox" checked={Boolean(form.profileNudgeEnabled)} onChange={(event) => setForm({ ...form, profileNudgeEnabled: event.target.checked })} /> Enable profile nudge emails</label>
      <label className="text-sm block">League AI matches per user per day
        <input type="number" min="1" max="6" value={form.leagueMatchDailyLimit || 3} onChange={(event) => setForm({ ...form, leagueMatchDailyLimit: Number(event.target.value) })} className="mt-1 w-full h-10 rounded-lg border px-3 bg-transparent" />
      </label>
      <label className="text-sm block">Daily mail ceiling
        <input type="number" min="40" max="98" value={form.mailDailyCeiling || 98} onChange={(event) => setForm({ ...form, mailDailyCeiling: Number(event.target.value) })} className="mt-1 w-full h-10 rounded-lg border px-3 bg-transparent" />
      </label>
      <button className="h-10 px-4 rounded-lg bg-[#0F766E] text-white">Save</button>
      {msg && <p className="text-sm">{msg}</p>}
    </form>
  );
}
