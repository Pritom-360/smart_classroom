import { useEffect, useState } from 'react';
import { api } from '../portal/client';
import { AdminGauge, AdminNotice, AdminPage, AdminSection, AdminToggle, adminGhost, adminPrimary } from '../components/AdminKit';

const KINDS = [
  ['profile', 'Incomplete profile'],
  ['workshop', 'Workshop reminder'],
  ['competition', 'Competition reminder'],
  ['digest', 'Daily digest'],
];

export default function AdminMailOps({ embedded = false }) {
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

  const body = (
    <div className="space-y-4">
      {!embedded && <p className="text-sm text-[#4A5C58]">OTP and payment mail stay first. Workshop and competition reminders go next. Profile reminders and the digest wait in a fair queue.</p>}
      {msg && <AdminNotice>{msg}</AdminNotice>}
      {data && (
        <>
          <AdminSection title="Mail budget">
            <AdminGauge label="Resend today" value={budget.totalSent || 0} max={budget.ceiling || 98} note={`OTP reserve left ${budget.otpReserve ?? '—'} · remaining ${budget.remaining ?? '—'}`} />
            <p className="text-sm text-[#6B7C77]">Critical {budget.criticalSent} · Event {budget.eventSent} · Retention {budget.retentionSent} · Broadcast {budget.broadcastSent}</p>
            <p className="text-sm text-[#6B7C77]">Pending queue: profile {data.pending.profile} · workshop {data.pending.workshop} · competition {data.pending.competition}</p>
          </AdminSection>
          <AdminSection title="Automated reminders">
            {[
              ['profile', 'Incomplete profile reminders'],
              ['workshop', 'Workshop reminders'],
              ['competition', 'Competition reminders'],
              ['digest', 'Daily digest'],
            ].map(([flag, label]) => (
              <div key={flag} className="flex items-center justify-between gap-3 py-1">
                <span className="text-sm">{label}</span>
                <AdminToggle
                  checked={Boolean(flags[flag])}
                  onChange={(checked) => save({
                    profileNudgeEnabled: flag === 'profile' ? checked : flags.profile,
                    workshopReminderEnabled: flag === 'workshop' ? checked : flags.workshop,
                    competitionReminderEnabled: flag === 'competition' ? checked : flags.competition,
                    digestEnabled: flag === 'digest' ? checked : flags.digest,
                  })}
                />
              </div>
            ))}
          </AdminSection>
          <div className="flex flex-wrap gap-2">
            {KINDS.map(([kind, label]) => (
              <div key={kind} className="flex gap-2">
                <button type="button" className={adminGhost} onClick={async () => setPreview(await api('/api/admin-mail', { auth: true, method: 'POST', body: { op: 'preview', kind } }))}>{label} preview</button>
                <button type="button" className={adminPrimary} onClick={async () => {
                  const result = await api('/api/admin-mail', { auth: true, method: 'POST', body: { op: 'test', kind } });
                  setMsg(result.ok ? `Test ${label} sent to your admin email.` : result.reason || 'Test send failed');
                }}>Send test</button>
              </div>
            ))}
          </div>
          {preview && (
            <div className="space-y-2">
              <p className="text-sm font-medium">{preview.subject}</p>
              <iframe title="Email preview" sandbox="" className="w-full h-[480px] bg-white rounded-xl border border-[#0F1C1A]/8" srcDoc={preview.html} />
            </div>
          )}
        </>
      )}
    </div>
  );

  if (embedded) return body;
  return <AdminPage title="Mail reminders">{body}</AdminPage>;
}
