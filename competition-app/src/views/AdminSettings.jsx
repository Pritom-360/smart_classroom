import React, { useEffect, useState } from 'react';
import { api } from '../portal/client';
import LoadGate from '../components/LoadGate';

export default function AdminSettings() {
  const [settings, setSettings] = useState(null);
  const [msg, setMsg] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api('/api/admin-portal', { auth: true })
      .then((data) => setSettings(data.settings || {}))
      .catch((error) => setMsg(error.message));
  }, []);

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setMsg('');
    try {
      await api('/api/admin-portal', { auth: true, method: 'POST', body: { op: 'settings', ...settings } });
      setMsg('Settings saved');
    } catch (error) {
      setMsg(error.message);
    } finally {
      setSaving(false);
    }
  };

  if (!settings) return <LoadGate active label="Loading settings" />;

  return (
    <form onSubmit={save} className="max-w-xl space-y-3">
      <h1 className="font-display text-3xl">Site settings</h1>
      {!settings.bkashNumber && <p className="text-sm rounded-lg border border-[#EA580C]/40 bg-[#EA580C]/10 px-3 py-2">bKash number is blank. Paid Learn checkout cannot show a payment number until you add it.</p>}
      {['brandName', 'bkashNumber', 'adminEmail', 'signatoryName', 'signatoryTitle'].map((key) => (
        <label key={key} className="block text-sm">
          {key}
          <input value={settings[key] || ''} onChange={(event) => setSettings({ ...settings, [key]: event.target.value })} className={`mt-1 w-full h-10 rounded-lg border px-3 bg-transparent ${key === 'bkashNumber' && !settings.bkashNumber ? 'border-[#EA580C]' : ''}`} />
        </label>
      ))}
      <button disabled={saving} className="h-10 px-4 rounded-lg bg-[#0F766E] text-white">Save settings</button>
      {msg && <p className="text-sm">{msg}</p>}
    </form>
  );
}
