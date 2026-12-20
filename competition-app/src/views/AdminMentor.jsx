import { useEffect, useState } from 'react';
import { api } from '../portal/client';
import { AdminNotice, AdminPage, AdminToggle, adminArea, adminField, adminPrimary } from '../components/AdminKit';

export default function AdminMentor({ embedded = false }) {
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

  const body = (
    <form onSubmit={save} className="max-w-xl space-y-3 rounded-2xl border border-[#0F1C1A]/8 dark:border-white/10 bg-[#FFFFFF] dark:bg-[#12201D] p-4">
      <p className="text-sm text-[#4A5C58]">Students drag EMO on the public site. Groq GPT-OSS 20B answers. Daily caps keep the free tier usable. Reminder switches live in Communications.</p>
      <AdminToggle checked={form.enabled} onChange={(value) => setForm({ ...form, enabled: value })} label="Mentor on" />
      <input value={form.mentorName} onChange={(event) => setForm({ ...form, mentorName: event.target.value })} className={adminField} placeholder="Name" />
      <textarea value={form.welcome} onChange={(event) => setForm({ ...form, welcome: event.target.value })} className={adminArea} placeholder="Welcome line" />
      {[
        ['dailyLimit', 'Messages per IP per day', 5, 40],
        ['contextLimit', 'Remember last messages', 2, 8],
        ['planChatDailyLimit', 'My Plan chat turns per user per day', 1, 12],
        ['planAuditDailyLimit', 'Plan generate or audit per user per day', 1, 3],
        ['globalDailyAiBudget', 'Global AI calls per day', 10, 95],
        ['digestDailyCap', 'Daily digest cap', 1, 65],
        ['leagueMatchDailyLimit', 'League AI matches per user per day', 1, 6],
        ['mailDailyCeiling', 'Daily mail ceiling', 40, 98],
      ].map(([key, label, min, max]) => (
        <label key={key} className="text-sm block">{label}
          <input type="number" min={min} max={max} value={form[key] || min} onChange={(event) => setForm({ ...form, [key]: Number(event.target.value) })} className={`mt-1 ${adminField}`} />
        </label>
      ))}
      <button className={adminPrimary}>Save</button>
      {msg && <AdminNotice>{msg}</AdminNotice>}
    </form>
  );

  if (embedded) return body;
  return <AdminPage title="AI Control Center">{body}</AdminPage>;
}
