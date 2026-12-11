import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../portal/client';

const empty = {
  subject: '',
  title: '',
  subtitle: '',
  message: 'Hello {{name}},\n\n',
  ctaLabel: 'Open NoteLab',
  ctaUrl: 'https://www.catalyst-smart-classroom.me/',
  segment: 'all',
  custom: '',
};

export default function AdminBroadcast() {
  const [form, setForm] = useState(empty);
  const [preview, setPreview] = useState('');
  const [campaigns, setCampaigns] = useState([]);
  const [msg, setMsg] = useState('');
  const [wide, setWide] = useState(true);
  const set = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }));

  const load = async () => {
    const data = await api('/api/admin-broadcast', { auth: true });
    setPreview(data.preview || '');
    setCampaigns(data.campaigns || []);
  };

  useEffect(() => {
    load().catch((error) => setMsg(error.message));
  }, []);

  const send = async (op) => {
    setMsg('');
    try {
      const data = await api('/api/admin-broadcast', { auth: true, method: 'POST', body: { ...form, op } });
      setMsg(op === 'test' ? `Test sent to ${data.to}` : `Sent ${data.sent}/${data.total}. Failed ${data.failed}.`);
      await load();
    } catch (error) {
      setMsg(error.message);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-4">
      <div className="flex justify-between">
        <h1 className="font-display text-3xl">Email broadcasts</h1>
        <Link to="/admin" className="text-sm underline">Back</Link>
      </div>
      <p className="text-sm text-[#7B7266]">Sent through NoteLab’s existing Resend mail, in batches of 10. Use {'{{name}}'} for the student’s name.</p>
      <div className="grid lg:grid-cols-2 gap-6">
        <form className="space-y-2" onSubmit={(event) => { event.preventDefault(); send('send'); }}>
          <input value={form.subject} onChange={set('subject')} placeholder="Subject" className="w-full h-10 rounded-lg border px-3 bg-transparent" />
          <input value={form.title} onChange={set('title')} placeholder="Header title" className="w-full h-10 rounded-lg border px-3 bg-transparent" />
          <input value={form.subtitle} onChange={set('subtitle')} placeholder="Subtitle" className="w-full h-10 rounded-lg border px-3 bg-transparent" />
          <textarea value={form.message} onChange={set('message')} className="w-full min-h-40 rounded-lg border p-3 bg-transparent" />
          <input value={form.ctaLabel} onChange={set('ctaLabel')} placeholder="Button label" className="w-full h-10 rounded-lg border px-3 bg-transparent" />
          <input value={form.ctaUrl} onChange={set('ctaUrl')} placeholder="Button URL" className="w-full h-10 rounded-lg border px-3 bg-transparent" />
          <select value={form.segment} onChange={set('segment')} className="w-full h-10 rounded-lg border px-3 bg-transparent">
            <option value="all">All members</option>
            <option value="verified">Verified emails</option>
            <option value="role-admin">Profile role admin</option>
            <option value="custom">Custom list</option>
          </select>
          {form.segment === 'custom' && (
            <textarea value={form.custom} onChange={set('custom')} placeholder="one email per line" className="w-full min-h-24 rounded-lg border p-3 bg-transparent" />
          )}
          <div className="flex gap-2">
            <button type="button" className="h-10 px-4 rounded-lg border" onClick={() => send('test')}>Send test to me</button>
            <button className="h-10 px-4 rounded-lg bg-[#0F766E] text-white">Send batch</button>
          </div>
          {msg && <p className="text-sm">{msg}</p>}
        </form>
        <div>
          <div className="flex gap-2 mb-2">
            <button type="button" className="text-sm underline" onClick={() => setWide(true)}>Desktop</button>
            <button type="button" className="text-sm underline" onClick={() => setWide(false)}>Mobile</button>
          </div>
          <div className={wide ? 'w-full' : 'w-[320px] mx-auto border rounded-2xl overflow-hidden'}>
            <iframe title="Email preview" sandbox="" className="w-full h-[520px] bg-white" srcDoc={preview || '<p style="font-family:sans-serif;padding:16px">Open this page while signed in as admin to load the live preview.</p>'} />
          </div>
        </div>
      </div>
      <div className="space-y-2">
        <h2 className="font-medium">Recent campaigns</h2>
        {campaigns.map((item) => (
          <p key={item.id} className="text-sm">{item.subject} · {item.segment} · {item.status} · sent {item.sentCount}</p>
        ))}
      </div>
    </div>
  );
}
