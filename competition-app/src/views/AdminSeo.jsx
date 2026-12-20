import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../portal/client';

const PAGES = ['home', 'subjects', 'labs', 'compete', 'learn', 'workshops'];
const empty = { pageKey: 'home', title: '', description: '', keywords: '', tags: '', h1: '' };

export default function AdminSeo() {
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

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-4">
      <div className="flex justify-between">
        <h1 className="font-display text-3xl">Search keywords</h1>
        <Link to="/admin" className="text-sm underline">Back</Link>
      </div>
      <p className="text-sm text-[#4A5C58] dark:text-[#A1A1A6]">Google ranks the title, description, and the words people can read on the page. Custom keywords stay in the list. AI (Groq, GPT-OSS 20B) only drafts the rest. You save when it sounds like SRLeague. Public sitemap lives at /sitemap.xml after deploy.</p>
      {health && (
        <section className="rounded-2xl border p-4 space-y-2 text-sm">
          <h2 className="font-medium">SEO health</h2>
          <p>Profiles indexed {health.profilesIndexed} · excluded {health.profilesExcluded}</p>
          <p>Gigs indexed {health.gigsIndexed} · excluded {health.gigsExcluded}</p>
          <p>Courses {health.courses} · Competitions {health.competitions} · Workshops {health.workshops}</p>
          <p>Sitemap URLs {health.sitemapUrls}</p>
          <p className="flex flex-wrap gap-3">
            <a className="underline" href="/sitemap.xml" target="_blank" rel="noreferrer">Open sitemap</a>
            <a className="underline" href="/robots.txt" target="_blank" rel="noreferrer">Open robots.txt</a>
            <a className="underline" href="/s" target="_blank" rel="noreferrer">Open study pages</a>
            <a className="underline" href="/gigs" target="_blank" rel="noreferrer">Open gigs index</a>
          </p>
        </section>
      )}
      <div className="flex flex-wrap gap-2">
        {PAGES.map((page) => (
          <button key={page} type="button" onClick={() => pick(page)} className={`h-9 px-3 rounded-lg text-sm ${form.pageKey === page ? 'bg-[#0F766E] text-white' : 'border'}`}>{page}</button>
        ))}
      </div>
      <form className="space-y-2" onSubmit={(event) => { event.preventDefault(); run('save'); }}>
        <input value={form.pageKey} onChange={set('pageKey')} placeholder="page key, or course:CSE103" className="w-full h-10 rounded-lg border px-3 bg-transparent" />
        <input value={form.keywords} onChange={set('keywords')} placeholder="Custom keywords, comma separated" className="w-full h-10 rounded-lg border px-3 bg-transparent" />
        <input value={form.title} onChange={set('title')} placeholder="Search title" className="w-full h-10 rounded-lg border px-3 bg-transparent" />
        <input value={form.h1} onChange={set('h1')} placeholder="On-page heading" className="w-full h-10 rounded-lg border px-3 bg-transparent" />
        <textarea value={form.description} onChange={set('description')} placeholder="Search description" className="w-full min-h-24 rounded-lg border p-3 bg-transparent" />
        <input value={form.tags} onChange={set('tags')} placeholder="Tags" className="w-full h-10 rounded-lg border px-3 bg-transparent" />
        <div className="flex gap-2">
          <button type="button" className="h-10 px-4 rounded-lg border" onClick={() => run('generate')}>Generate with AI</button>
          <button className="h-10 px-4 rounded-lg bg-[#0F766E] text-white">Save</button>
        </div>
      </form>
      {msg && <p className="text-sm">{msg}</p>}
      <ul className="text-sm space-y-1">
        {entries.map((entry) => (
          <li key={entry.pageKey}><button type="button" className="underline" onClick={() => pick(entry.pageKey)}>{entry.pageKey}</button> — {entry.title}</li>
        ))}
      </ul>
    </div>
  );
}
