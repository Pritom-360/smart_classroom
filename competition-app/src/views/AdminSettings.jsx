import { useEffect, useState } from 'react';
import { api } from '../portal/client';
import LoadGate from '../components/LoadGate';
import { AdminNotice, AdminPage, adminField, adminPrimary } from '../components/AdminKit';

const labels = {
  brandName: 'Brand name',
  bkashNumber: 'bKash number',
  adminEmail: 'Admin email',
  signatoryName: 'Signatory name',
  signatoryTitle: 'Signatory title',
};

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
    <AdminPage title="Site Settings" hint="Brand, bKash number, signatory, and the core checkout details.">
      <form onSubmit={save} className="max-w-xl space-y-3 rounded-2xl border border-[#0F1C1A]/8 dark:border-white/10 bg-[#FFFFFF] dark:bg-[#12201D] p-4">
        {!settings.bkashNumber && <AdminNotice tone="warn">bKash number is blank. Paid Learn checkout cannot show a payment number until you add it.</AdminNotice>}
        {Object.keys(labels).map((key) => (
          <label key={key} className="block text-sm">
            {labels[key]}
            <input value={settings[key] || ''} onChange={(event) => setSettings({ ...settings, [key]: event.target.value })} className={`mt-1 ${adminField} ${key === 'bkashNumber' && !settings.bkashNumber ? 'border-[#EA580C]' : ''}`} />
          </label>
        ))}
        <button disabled={saving} className={adminPrimary}>Save settings</button>
        {msg && <AdminNotice>{msg}</AdminNotice>}
      </form>
    </AdminPage>
  );
}
