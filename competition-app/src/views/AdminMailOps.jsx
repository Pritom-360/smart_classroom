import { useEffect, useState } from 'react';
import { api } from '../portal/client';

const KINDS = [
  ['profile', 'Incomplete profile'],
  ['workshop', 'Workshop reminder'],
  ['competition', 'Competition reminder'],
  ['digest', 'Daily digest'],
];

export default function AdminMailOps() {
  const [data, setData] = useState(null);
  const [preview, setPreview] = useState(null);
  const [msg, setMsg] = useState('');

  const load = () => api('/api/admin-mail', { auth: true }).then(setData).catch((err) => setMsg(err.message));
  useEffect(() => { load(); }, []);

  const flags = data?.flags || {};
  const budget = data?.budget || {};

  const save = async (next) => {
    await api('/api/admin-mail', { auth: true, method: 'POST', body: { op: 'settings', ...next } });
    load();
  };

  return (
    <div className="space-y-5">
      <h1 className="font-display text-3xl">Mail reminders</h1>
      <p className="text-sm text-[#4A5C58]">OTP and payment mail stay first. Workshop and competition reminders go next. Profile reminders and the digest wait in a fair queue.</p>
      {msg && <p className="text-sm">{msg}</p>}
      {data && (
        <>
          <div className="rounded-2xl border p-4 text-sm space-y-1">
            <p>Today: {budget.totalSent}/{budget.ceiling} sent · remaining {budget.remaining} · OTP reserve left {budget.otpReserve}</p>
            <p>Critical {budget.criticalSent} · Event {budget.eventSent} · Retention {budget.retentionSent} · Broadcast {budget.broadcastSent}</p>
            <p>Pending queue: profile {data.pending.profile} · workshop {data.pending.workshop} · competition {data.pending.competition}</p>
          </div>
          <div className="space-y-2">
            {[
              ['profileNudgeEnabled', 'profile', 'Incomplete profile reminders'],
              ['workshopReminderEnabled', 'workshop', 'Workshop reminders'],
              ['competitionReminderEnabled', 'competition', 'Competition reminders'],
              ['digestEnabled', 'digest', 'Daily digest'],
            ].map(([key, flag, label]) => (
              <label key={key} className="flex gap-2 text-sm">
                <input type="checkbox" checked={Boolean(flags[flag])} onChange={(event) => save({
                  profileNudgeEnabled: flag === 'profile' ? event.target.checked : flags.profile,
                  workshopReminderEnabled: flag === 'workshop' ? event.target.checked : flags.workshop,
                  competitionReminderEnabled: flag === 'competition' ? event.target.checked : flags.competition,
                  digestEnabled: flag === 'digest' ? event.target.checked : flags.digest,
                })} />
                {label}
              </label>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {KINDS.map(([kind, label]) => (
              <div key={kind} className="flex gap-2">
                <button type="button" className="h-9 px-3 rounded-lg border text-sm" onClick={async () => setPreview(await api('/api/admin-mail', { auth: true, method: 'POST', body: { op: 'preview', kind } }))}>{label} preview</button>
                <button type="button" className="h-9 px-3 rounded-lg bg-[#0F766E] text-white text-sm" onClick={async () => {
                  const result = await api('/api/admin-mail', { auth: true, method: 'POST', body: { op: 'test', kind } });
                  setMsg(result.ok ? `Test ${label} sent to your admin email.` : result.reason || 'Test send failed');
                }}>Send test</button>
              </div>
            ))}
          </div>
          {preview && (
            <div className="space-y-2">
              <p className="text-sm font-medium">{preview.subject}</p>
              <iframe title="Email preview" sandbox="" className="w-full h-[480px] bg-white rounded-xl border" srcDoc={preview.html} />
            </div>
          )}
        </>
      )}
    </div>
  );
}
