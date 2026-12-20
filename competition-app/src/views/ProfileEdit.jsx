import React, { useEffect, useState } from 'react';
import { api } from '../portal/client';

const OPEN = ['Hackathon Team', 'Project Collab', 'Internship / Job', 'Study Partner', 'Content / Vlog', 'Freelance Work'];

export default function ProfileEdit() {
  const [form, setForm] = useState({
    displayName: '', headline: '', university: '', department: '', academicYear: '', city: '', bio: '',
    skills: '', interests: '', openTo: [], cvUrl: '', socials: { github: '', linkedin: '', facebook: '', portfolio: '', youtube: '' },
    privacy: { isPublicInLeague: true, showEmail: false, showAge: false }, nudgeOptOut: false,
  });
  const [msg, setMsg] = useState('');

  useEffect(() => {
    api('/api/league?view=me', { auth: true }).then((data) => {
      const profile = data.profile;
      if (!profile) return;
      setForm((prev) => ({
        ...prev,
        ...profile,
        skills: profile.skills || '',
        interests: profile.interests || '',
        openTo: String(profile.openTo || '').split(',').map((item) => item.trim()).filter(Boolean),
        socials: (() => { try { return { ...prev.socials, ...JSON.parse(profile.socials || '{}') }; } catch { return prev.socials; } })(),
        privacy: (() => { try { return { ...prev.privacy, ...JSON.parse(profile.privacy || '{}') }; } catch { return prev.privacy; } })(),
      }));
    }).catch((error) => setMsg(error.message));
  }, []);

  const toggle = (item) => setForm((prev) => ({ ...prev, openTo: prev.openTo.includes(item) ? prev.openTo.filter((row) => row !== item) : [...prev.openTo, item] }));

  return (
    <form className="max-w-2xl mx-auto px-4 py-8 space-y-3" onSubmit={async (event) => {
      event.preventDefault();
      const data = await api('/api/league', { auth: true, method: 'POST', body: { op: 'profile.save', ...form } });
      setMsg(`Saved. Profile is ${data.profileCompleteness}% complete.`);
    }}>
      <h1 className="font-display text-3xl">League profile</h1>
      <p className="text-sm text-[#4A5C58]">Email and age stay hidden unless you choose to show them.</p>
      {['displayName', 'headline', 'university', 'department', 'academicYear', 'city', 'cvUrl', 'skills', 'interests'].map((key) => (
        <input key={key} value={form[key] || ''} onChange={(event) => setForm({ ...form, [key]: event.target.value })} placeholder={key} className="w-full h-10 rounded-lg border px-3 bg-transparent" />
      ))}
      <textarea value={form.bio} onChange={(event) => setForm({ ...form, bio: event.target.value })} placeholder="Short bio" className="w-full min-h-24 rounded-lg border p-3 bg-transparent" />
      <div className="flex flex-wrap gap-2">
        {OPEN.map((item) => (
          <button key={item} type="button" onClick={() => toggle(item)} className={`h-8 px-3 rounded-full text-sm ${form.openTo.includes(item) ? 'bg-[#0F766E] text-white' : 'border'}`}>{item}</button>
        ))}
      </div>
      {Object.keys(form.socials).map((key) => (
        <input key={key} value={form.socials[key] || ''} onChange={(event) => setForm({ ...form, socials: { ...form.socials, [key]: event.target.value } })} placeholder={key} className="w-full h-10 rounded-lg border px-3 bg-transparent" />
      ))}
      <label className="flex gap-2 text-sm"><input type="checkbox" checked={form.privacy.isPublicInLeague} onChange={(event) => setForm({ ...form, privacy: { ...form.privacy, isPublicInLeague: event.target.checked } })} /> Show me in League</label>
      <label className="flex gap-2 text-sm"><input type="checkbox" checked={form.nudgeOptOut} onChange={(event) => setForm({ ...form, nudgeOptOut: event.target.checked })} /> Do not email me profile reminders</label>
      <button className="h-10 px-4 rounded-lg bg-[#0F766E] text-white">Save profile</button>
      {msg && <p className="text-sm">{msg}</p>}
    </form>
  );
}
