import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../portal/client';
import { renderEmail } from '../../../lib/email/template.js';
import LoadGate from '../components/LoadGate';

const empty = {
  subject: '',
  title: '',
  subtitle: '',
  message: 'Hello {{name}},\n\n',
  ctaLabel: 'Open SRLeague',
  ctaUrl: 'https://www.catalyst-smart-classroom.me/',
  segment: 'all',
  custom: '',
  rangeFrom: '1',
  rangeTo: '200',
};

const field = 'w-full h-10 rounded-lg border border-[#0F1C1A]/15 dark:border-white/15 px-3 bg-transparent';
const primary = 'h-10 px-4 rounded-lg bg-[#0F766E] text-white cursor-pointer hover:bg-[#0D9488] disabled:opacity-50 disabled:cursor-wait';
const ghost = 'h-10 px-4 rounded-lg border border-[#0F1C1A]/15 cursor-pointer hover:bg-[#E8F0EE] dark:hover:bg-[#1A2B27] disabled:opacity-50 disabled:cursor-wait';

function emailsIn(text) {
  return [...new Set(String(text || '').match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || [])].map((email) => email.toLowerCase());
}

async function emailsFromSheet(file) {
  const XLSX = await import('xlsx');
  const book = XLSX.read(await file.arrayBuffer(), { type: 'array' });
  const found = [];
  for (const name of book.SheetNames) {
    const rows = XLSX.utils.sheet_to_json(book.Sheets[name], { header: 1, raw: false });
    for (const row of rows) {
      for (const cell of row || []) found.push(...emailsIn(cell));
    }
  }
  return [...new Set(found)];
}

export default function AdminBroadcast({ embedded = false }) {
  const [form, setForm] = useState(empty);
  const [campaigns, setCampaigns] = useState([]);
  const [msg, setMsg] = useState('');
  const [sheetNote, setSheetNote] = useState('');
  const [wide, setWide] = useState(true);
  const [busy, setBusy] = useState(false);
  const [total, setTotal] = useState(0);
  const [budget, setBudget] = useState(null);
  const set = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }));

  const preview = useMemo(
    () =>
      renderEmail({
        title: form.title || form.subject || 'SRLeague',
        subtitle: form.subtitle,
        bodyText: form.message,
        ctaLabel: form.ctaLabel || 'Open SRLeague',
        ctaUrl: form.ctaUrl,
        name: 'Student',
      }),
    [form]
  );

  const customCount = emailsIn(form.custom).length;
  const listTotal = form.segment === 'custom' ? customCount : total;
  const from = Math.max(1, Number(form.rangeFrom) || 1);
  const to = Math.max(from, Number(form.rangeTo) || listTotal || from);
  const selected = listTotal ? Math.max(0, Math.min(listTotal, to) - Math.min(listTotal, from) + 1) : 0;

  useEffect(() => {
    api('/api/admin-broadcast', { auth: true })
      .then((data) => {
        setCampaigns(data.campaigns || []);
        setBudget(data.budget || null);
      })
      .catch((error) => setMsg(error.message));
  }, []);

  useEffect(() => {
    if (form.segment === 'custom') return undefined;
    let stop = false;
    api('/api/admin-broadcast', { auth: true, method: 'POST', body: { op: 'count', segment: form.segment } })
      .then((data) => {
        if (stop) return;
        setTotal(data.total || 0);
        setForm((prev) => ({
          ...prev,
          rangeTo: String(Math.min(data.total || 1, Math.max(1, Number(prev.rangeTo) || data.total || 1))),
        }));
      })
      .catch(() => {
        if (!stop) setTotal(0);
      });
    return () => {
      stop = true;
    };
  }, [form.segment]);

  const uploadSheet = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setSheetNote('');
    setBusy(true);
    try {
      const found = await emailsFromSheet(file);
      if (!found.length) {
        setSheetNote('No email addresses were found in that sheet.');
        return;
      }
      setForm((prev) => {
        const merged = [...new Set([...emailsIn(prev.custom), ...found])];
        return { ...prev, segment: 'custom', custom: merged.join('\n'), rangeFrom: '1', rangeTo: String(merged.length) };
      });
      setSheetNote(`${found.length} emails read from ${file.name}.`);
    } catch {
      setSheetNote('That file could not be read. Use .xlsx, .xls, or .csv.');
    } finally {
      setBusy(false);
    }
  };

  const send = async (op) => {
    setMsg('');
    setBusy(true);
    try {
      const data = await api('/api/admin-broadcast', { auth: true, method: 'POST', body: { ...form, op } });
      setMsg(
        op === 'test'
          ? `Test sent to ${data.to}`
          : `Sent ${data.sent} of ${data.total} (addresses ${data.from}–${data.to} of ${data.listTotal}). Failed ${data.failed}.`
      );
      const fresh = await api('/api/admin-broadcast', { auth: true });
      setCampaigns(fresh.campaigns || []);
    } catch (error) {
      setMsg(error.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <LoadGate active={busy} label="Working on the mailing list" />
      {!embedded && (
        <div className="flex justify-between gap-3">
          <h1 className="font-display text-3xl">Email broadcasts</h1>
          <Link to="/admin" className="text-sm text-[#0F766E]">Back</Link>
        </div>
      )}
      <p className="text-sm text-[#6B7C77]">Use {'{{name}}'} for the student’s name. One send can include 200 addresses. Use the range to send the next group.</p>
      {budget && <p className="text-sm rounded-xl border px-3 py-2">Today’s mail budget: {budget.totalSent}/{budget.ceiling} sent. Broadcast room {budget.broadcastRoom}. OTP reserve left {budget.otpReserve}. {budget.reason}</p>}
      <div className="rounded-2xl border border-[#0F1C1A]/10 p-4 space-y-2">
        <h2 className="font-medium">Daily study digest</h2>
        <p className="text-sm text-[#6B7C77]">Preview the digest, send a test to yourself, or run today’s capped send. Turn the daily digest on from Communications → Reminders.</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={ghost} onClick={async () => { const data = await api('/api/daily-digest', { auth: true, method: 'POST', body: { op: 'preview' } }); setMsg(data.body || data.subject); }}>Preview my digest</button>
          <button type="button" className={ghost} onClick={async () => { const data = await api('/api/daily-digest', { auth: true, method: 'POST', body: { op: 'test' } }); setMsg(data.ok ? 'Test digest sent to you.' : 'Test digest failed.'); }}>Send test digest to me</button>
          <button type="button" className={ghost} onClick={async () => { const data = await api('/api/daily-digest', { auth: true, method: 'POST', body: { op: 'run' } }); setMsg(`Digest sent ${data.sent}, skipped ${data.skipped}, failed ${data.failed}.`); }}>Run digest now</button>
        </div>
      </div>
      <div className="grid lg:grid-cols-2 gap-6 items-start">
        <form className="space-y-2" onSubmit={(event) => { event.preventDefault(); send('send'); }}>
          <input value={form.subject} onChange={set('subject')} placeholder="Subject" className={field} />
          <input value={form.title} onChange={set('title')} placeholder="Header title" className={field} />
          <input value={form.subtitle} onChange={set('subtitle')} placeholder="Subtitle" className={field} />
          <textarea value={form.message} onChange={set('message')} className="w-full min-h-40 rounded-lg border border-[#0F1C1A]/15 px-3 py-2 bg-transparent" />
          <input value={form.ctaLabel} onChange={set('ctaLabel')} placeholder="Button label" className={field} />
          <input value={form.ctaUrl} onChange={set('ctaUrl')} placeholder="Button URL" className={field} />
          <select value={form.segment} onChange={set('segment')} className={field}>
            <option value="all">All members</option>
            <option value="verified">Verified emails</option>
            <option value="learners">Active learners</option>
            <option value="admin">Admin</option>
            <option value="custom">Custom list</option>
          </select>
          {form.segment === 'custom' && (
            <div className="space-y-2">
              <label className={`${ghost} inline-flex items-center`}>
                Upload Excel or CSV
                <input type="file" accept=".xlsx,.xls,.csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv" className="hidden" onChange={uploadSheet} />
              </label>
              <textarea value={form.custom} onChange={set('custom')} placeholder="one email per line, or upload a sheet" className="w-full min-h-28 rounded-lg border border-[#0F1C1A]/15 p-3 bg-transparent" />
              {sheetNote && <p className="text-sm">{sheetNote}</p>}
            </div>
          )}
          <div className="grid grid-cols-2 gap-2">
            <label className="text-sm">From address #
              <input type="number" min="1" value={form.rangeFrom} onChange={set('rangeFrom')} className={`mt-1 ${field}`} />
            </label>
            <label className="text-sm">To address #
              <input type="number" min="1" value={form.rangeTo} onChange={set('rangeTo')} className={`mt-1 ${field}`} />
            </label>
          </div>
          <p className="text-sm text-[#4A5C58]">
            {listTotal
              ? `This list has ${listTotal} addresses. This send uses ${Math.min(listTotal, from)}–${Math.min(listTotal, to)} (${selected}).`
              : 'This list has no addresses yet.'}
          </p>
          <div className="flex gap-2">
            <button type="button" className={ghost} disabled={busy} onClick={() => send('test')}>Send test to me</button>
            <button className={primary} disabled={busy || !selected}>Send this range</button>
          </div>
          {msg && <p className="text-sm">{msg}</p>}
        </form>
        <div>
          <div className="flex gap-2 mb-2">
            <button type="button" className={`h-8 px-3 rounded-lg text-sm cursor-pointer ${wide ? 'bg-[#0F766E] text-white' : 'border border-[#0F1C1A]/15'}`} onClick={() => setWide(true)}>Desktop</button>
            <button type="button" className={`h-8 px-3 rounded-lg text-sm cursor-pointer ${!wide ? 'bg-[#0F766E] text-white' : 'border border-[#0F1C1A]/15'}`} onClick={() => setWide(false)}>Mobile</button>
          </div>
          <div className={wide ? 'w-full border border-[#0F1C1A]/10 rounded-2xl overflow-hidden' : 'w-[360px] max-w-full mx-auto border border-[#0F1C1A]/10 rounded-2xl overflow-hidden'}>
            <iframe title="Email preview" sandbox="" className="w-full h-[560px] bg-white" srcDoc={preview} />
          </div>
          <p className="text-xs text-[#6B7C77] mt-2">Preview updates as you type. {'{{name}}'} is shown as Student.</p>
        </div>
      </div>
      <div className="space-y-2">
        <h2 className="font-medium">Recent campaigns</h2>
        <div className="max-h-48 overflow-y-auto space-y-1">
          {campaigns.map((item) => (
            <p key={item.id} className="text-sm">{item.subject} · {item.segment} · {item.status} · sent {item.sentCount}</p>
          ))}
          {!campaigns.length && <p className="text-sm text-[#6B7C77]">No campaigns yet.</p>}
        </div>
      </div>
    </div>
  );
}
