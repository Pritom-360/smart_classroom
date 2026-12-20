import { useEffect, useState } from 'react';
import { api } from '../portal/client';
import { AdminNotice, AdminPage, AdminSection, adminArea, adminField, adminGhost, adminPrimary } from '../components/AdminKit';

const PAGES = ['home', 'subjects', 'labs', 'compete', 'learn', 'workshops'];
const empty = { pageKey: 'home', title: '', description: '', keywords: '', tags: '', h1: '' };

export default function AdminSeo({ embedded = false }) {
  const [form, setForm] = useState(empty);
  const [entries, setEntries] = useState([]);
  const [health, setHealth] = useState(null);
  const [msg, setMsg] = useState('');
  const set = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }));

  const load = async () => {
    const data = await api('/api/seo', { auth: true });
    setEntries(data.entries || []);
    const overview = await fetch('/api/catalog?view=health').then((res) => res.json()).catch(() => null);
    setHealth(overview);
  };

  useEffect(() => {
    load().catch((error) => setMsg(error.message));
  }, []);

  const pick = (pageKey) => {
    const found = entries.find((entry) => entry.pageKey === pageKey);
    setForm(found ? { ...empty, ...found } : { ...empty, pageKey });
  };

  const run = async (op) => {
    setMsg('');
    try {
      const data = await api('/api/seo', { auth: true, method: 'POST', body: { ...form, op } });
      if (data.entry) setForm({ ...empty, ...data.entry });
      setMsg(op === 'generate' ? 'AI draft is ready. Save it if the wording is right.' : 'Saved. Google will see this after the next visit.');
      await load();
    } catch (error) {
      setMsg(error.message);
    }
  };

  const body = (
    <div className="space-y-4">
      <p className="text-sm text-[#4A5C58] dark:text-[#A1A1A6]">Google ranks the title, description, and the words people can read on the page. AI only drafts. You save when it sounds like SRLeague.</p>
      {health && (
        <AdminSection title="SEO health">
          <p className="text-sm">Profiles indexed {health.profilesIndexed} · excluded {health.profilesExcluded}</p>
          <p className="text-sm">Gigs indexed {health.gigsIndexed} · excluded {health.gigsExcluded}</p>
          <p className="text-sm">Courses {health.courses} · Competitions {health.competitions} · Workshops {health.workshops}</p>
          <p className="text-sm">Sitemap URLs {health.sitemapUrls}</p>
          <p className="flex flex-wrap gap-2">
            <a className={adminGhost} href="/sitemap.xml" target="_blank" rel="noreferrer">Open sitemap</a>
            <a className={adminGhost} href="/robots.txt" target="_blank" rel="noreferrer">Open robots.txt</a>
            <a className={adminGhost} href="/s" target="_blank" rel="noreferrer">Open study pages</a>
          </p>
        </AdminSection>
      )}
      <div className="flex flex-wrap gap-2">
        {PAGES.map((page) => (
          <button key={page} type="button" onClick={() => pick(page)} className={`h-9 px-3 rounded-lg text-sm ${form.pageKey === page ? 'bg-[#0F766E] text-white' : 'border border-[#0F1C1A]/8 dark:border-white/10'}`}>{page}</button>
        ))}
      </div>
      <form className="space-y-2" onSubmit={(event) => { event.preventDefault(); run('save'); }}>
        <input value={form.pageKey} onChange={set('pageKey')} placeholder="page key, or course:CSE103" className={adminField} />
        <input value={form.keywords} onChange={set('keywords')} placeholder="Custom keywords, comma separated" className={adminField} />
        <input value={form.title} onChange={set('title')} placeholder="Search title" className={adminField} />
        <input value={form.h1} onChange={set('h1')} placeholder="On-page heading" className={adminField} />
        <textarea value={form.description} onChange={set('description')} placeholder="Search description" className={adminArea} />
        <input value={form.tags} onChange={set('tags')} placeholder="Tags" className={adminField} />
        <div className="flex gap-2">
          <button type="button" className={adminGhost} onClick={() => run('generate')}>Generate with AI</button>
          <button className={adminPrimary}>Save</button>
        </div>
      </form>
      {msg && <AdminNotice>{msg}</AdminNotice>}
      <ul className="text-sm space-y-1">
        {entries.map((entry) => (
          <li key={entry.pageKey}><button type="button" className="text-[#0F766E]" onClick={() => pick(entry.pageKey)}>{entry.pageKey}</button> — {entry.title}</li>
        ))}
      </ul>
    </div>
  );

  if (embedded) return body;
  return <AdminPage title="SEO & Sitemap">{body}</AdminPage>;
}
