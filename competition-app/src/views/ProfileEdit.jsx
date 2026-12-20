import React, { useEffect, useState } from 'react';
import { api } from '../portal/client';
import ProfileProgress from '../components/ProfileProgress';

const OPEN = ['Jobs / Internships', 'Projects', 'Hackathons', 'Content / Vlog', 'Competitive Programming', 'Freelance', 'Study Partner'];
const SOCIALS = ['github', 'linkedin', 'facebook', 'youtube', 'portfolio'];

const blankProject = { title: '', description: '', url: '' };

export default function ProfileEdit() {
  const [form, setForm] = useState({
    displayName: '', headline: '', university: '', department: '', academicYear: '', city: '', age: '', bio: '',
    skills: '', interests: '', openTo: [], cvUrl: '', cvData: '',
    projects: [{ ...blankProject }],
    socials: { github: '', linkedin: '', facebook: '', portfolio: '', youtube: '' },
    slug: '',
    privacy: { isPublicInLeague: true, showEmail: false, showAge: false, allowSearchIndex: true },
    nudgeOptOut: false,
    eventMailOptOut: false,
    email: '',
  });
  const [msg, setMsg] = useState('');

  useEffect(() => {
    api('/api/league?view=me', { auth: true }).then((data) => {
      const profile = data.profile;
      if (!profile) return;
      const projects = (() => {
        try {
          const parsed = JSON.parse(profile.projects || '[]');
          return Array.isArray(parsed) && parsed.length ? parsed : [{ ...blankProject }];
        } catch {
          return [{ ...blankProject }];
        }
      })();
      setForm((prev) => ({
        ...prev,
        ...profile,
        displayName: profile.displayName || profile.fullName || '',
        slug: profile.slug || '',
        age: profile.age || '',
        skills: profile.skills || '',
        interests: profile.interests || '',
        openTo: String(profile.openTo || '').split(',').map((item) => item.trim()).filter(Boolean),
        projects,
        socials: (() => { try { return { ...prev.socials, ...JSON.parse(profile.socials || '{}') }; } catch { return prev.socials; } })(),
        privacy: (() => { try { return { ...prev.privacy, allowSearchIndex: profile.allowSearchIndex !== false, ...JSON.parse(profile.privacy || '{}') }; } catch { return prev.privacy; } })(),
      }));
    }).catch((error) => setMsg(error.message));
  }, []);

  const toggle = (item) => setForm((prev) => ({ ...prev, openTo: prev.openTo.includes(item) ? prev.openTo.filter((row) => row !== item) : [...prev.openTo, item] }));

  const readCv = (file) => {
    if (!file) return;
    if (file.type !== 'application/pdf') {
      setMsg('Upload a PDF CV.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setForm((prev) => ({ ...prev, cvData: reader.result, cvUrl: '' }));
    reader.readAsDataURL(file);
  };

  return (
    <form className="max-w-2xl mx-auto px-4 py-8 space-y-4" onSubmit={async (event) => {
      event.preventDefault();
      setMsg('');
      try {
        const data = await api('/api/league', { auth: true, method: 'POST', body: { op: 'profile.save', ...form, age: form.age ? Number(form.age) : '' } });
        setMsg(`Saved. Profile is ${data.profileCompleteness}% complete.`);
      } catch (error) {
        setMsg(error.message);
      }
    }}>
      <h1 className="font-display text-3xl">League profile</h1>
      <p className="text-sm text-[#4A5C58]">This card lives in League. Email and age stay hidden unless you turn them on.</p>
      <ProfileProgress />

      <section className="space-y-2">
        <h2 className="font-medium">Basic and academic identity</h2>
        {[
          ['displayName', 'Name'],
          ['headline', 'Headline'],
          ['university', 'University'],
          ['department', 'Department'],
          ['academicYear', 'Academic year or semester'],
          ['city', 'City'],
          ['age', 'Age (optional)'],
        ].map(([key, label]) => (
          <input key={key} value={form[key] || ''} onChange={(event) => setForm({ ...form, [key]: event.target.value })} placeholder={label} className="w-full h-10 rounded-lg border px-3 bg-transparent" />
        ))}
        <textarea value={form.bio} onChange={(event) => setForm({ ...form, bio: event.target.value })} placeholder="Short bio" className="w-full min-h-24 rounded-lg border p-3 bg-transparent" />
      </section>

      <section className="space-y-2">
        <h2 className="font-medium">Career and skills</h2>
        <input value={form.skills} onChange={(event) => setForm({ ...form, skills: event.target.value })} placeholder="Skills, comma separated" className="w-full h-10 rounded-lg border px-3 bg-transparent" />
        <input value={form.interests} onChange={(event) => setForm({ ...form, interests: event.target.value })} placeholder="Interests, comma separated" className="w-full h-10 rounded-lg border px-3 bg-transparent" />
        <div className="flex flex-wrap gap-2">
          {OPEN.map((item) => (
            <button key={item} type="button" onClick={() => toggle(item)} className={`h-8 px-3 rounded-full text-sm ${form.openTo.includes(item) ? 'bg-[#0F766E] text-white' : 'border'}`}>{item}</button>
          ))}
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="font-medium">Proof of work</h2>
        <input value={form.cvUrl} onChange={(event) => setForm({ ...form, cvUrl: event.target.value, cvData: '' })} placeholder="CV link, https://" className="w-full h-10 rounded-lg border px-3 bg-transparent" />
        <input type="file" accept="application/pdf" onChange={(event) => readCv(event.target.files?.[0])} />
        {form.cvData && <p className="text-xs text-[#0F766E]">PDF ready to upload with Save.</p>}
        {form.projects.map((project, index) => (
          <div key={index} className="rounded-xl border p-3 space-y-2">
            <input value={project.title} onChange={(event) => setForm({ ...form, projects: form.projects.map((row, i) => i === index ? { ...row, title: event.target.value } : row) })} placeholder="Project title" className="w-full h-10 rounded-lg border px-3 bg-transparent" />
            <input value={project.description} onChange={(event) => setForm({ ...form, projects: form.projects.map((row, i) => i === index ? { ...row, description: event.target.value } : row) })} placeholder="Short description" className="w-full h-10 rounded-lg border px-3 bg-transparent" />
            <input value={project.url} onChange={(event) => setForm({ ...form, projects: form.projects.map((row, i) => i === index ? { ...row, url: event.target.value } : row) })} placeholder="Live or repo link" className="w-full h-10 rounded-lg border px-3 bg-transparent" />
          </div>
        ))}
        {form.projects.length < 5 && <button type="button" className="text-sm underline" onClick={() => setForm({ ...form, projects: [...form.projects, { ...blankProject }] })}>Add project</button>}
      </section>

      <section className="space-y-2">
        <h2 className="font-medium">Connections</h2>
        {SOCIALS.map((key) => (
          <input key={key} value={form.socials[key] || ''} onChange={(event) => setForm({ ...form, socials: { ...form.socials, [key]: event.target.value } })} placeholder={key} className="w-full h-10 rounded-lg border px-3 bg-transparent" />
        ))}
      </section>

      <section className="space-y-2">
        <h2 className="font-medium">Privacy</h2>
        <label className="flex gap-2 text-sm"><input type="checkbox" checked={form.privacy.isPublicInLeague} onChange={(event) => setForm({ ...form, privacy: { ...form.privacy, isPublicInLeague: event.target.checked } })} /> Show me in League People</label>
        <label className="flex gap-2 text-sm"><input type="checkbox" checked={form.privacy.showEmail} onChange={(event) => setForm({ ...form, privacy: { ...form.privacy, showEmail: event.target.checked } })} /> Show my email on my public profile</label>
        <label className="flex gap-2 text-sm"><input type="checkbox" checked={form.privacy.showAge} onChange={(event) => setForm({ ...form, privacy: { ...form.privacy, showAge: event.target.checked } })} /> Show my age</label>
        <label className="flex gap-2 text-sm"><input type="checkbox" checked={form.privacy.allowSearchIndex !== false} onChange={(event) => setForm({ ...form, privacy: { ...form.privacy, allowSearchIndex: event.target.checked } })} /> Allow search engines like Google to index my public profile</label>
        <input value={form.slug || ''} onChange={(event) => setForm({ ...form, slug: event.target.value })} placeholder="Public handle, e.g. arup-bhowmik-pritom" className="w-full h-10 rounded-lg border px-3 bg-transparent" />
        <p className="text-xs text-[#6B7C77]">Share link: /u/{form.slug || 'your-name'}</p>
        <label className="flex gap-2 text-sm"><input type="checkbox" checked={form.nudgeOptOut} onChange={(event) => setForm({ ...form, nudgeOptOut: event.target.checked })} /> Do not email me profile reminders</label>
        <label className="flex gap-2 text-sm"><input type="checkbox" checked={Boolean(form.eventMailOptOut)} onChange={(event) => setForm({ ...form, eventMailOptOut: event.target.checked })} /> Do not email me workshop or competition reminders</label>
      </section>

      <button className="h-10 px-4 rounded-lg bg-[#0F766E] text-white">Save profile</button>
      {msg && <p className="text-sm">{msg}</p>}
    </form>
  );
}
