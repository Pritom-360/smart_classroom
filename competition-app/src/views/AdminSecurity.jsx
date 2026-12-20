import { useEffect, useState } from 'react';
import { api } from '../portal/client';
import { AdminCard, AdminNotice, AdminPage, adminGhost, adminPrimary } from '../components/AdminKit';

const tone = {
  CRITICAL: 'bg-[#DC2626] text-white',
  HIGH: 'bg-[#B45309] text-white',
  MEDIUM: 'bg-[#A16207] text-white',
  LOW: 'bg-[#57534E] text-white',
};

export default function AdminSecurity({ embedded = false }) {
  const [data, setData] = useState(null);
  const [msg, setMsg] = useState('');

  const load = async () => {
    const next = await api('/api/admin-security', { auth: true });
    setData(next);
  };

  useEffect(() => {
    load().catch((error) => setMsg(error.message));
    const timer = setInterval(() => load().catch(() => {}), 15000);
    return () => clearInterval(timer);
  }, []);

  const act = async (body) => {
    setMsg('');
    try {
      await api('/api/admin-security', { auth: true, method: 'POST', body });
      await load();
    } catch (error) {
      setMsg(error.message);
    }
  };

  if (!data) return <div className="p-4 text-sm">{msg || 'Loading security console…'}</div>;
  const settings = data.settings || {};

  const body = (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button type="button" onClick={() => load()} className={adminGhost}>Refresh</button>
      </div>
      {msg && <AdminNotice tone="error">{msg}</AdminNotice>}
      <div className="grid sm:grid-cols-4 gap-3">
        <AdminCard label="Threats in view" value={data.today} />
        <AdminCard label="Blocked IPs" value={settings.blockedIps?.length || 0} />
        <AdminCard label="WAF" value={settings.isDataShieldEnabled ? 'Shield on' : 'Log only'} />
        <AdminCard label="Lockdown" value={settings.isLockdownEnabled ? 'Enabled' : 'Off'} />
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={adminPrimary} onClick={() => act({ op: 'lockdown', enabled: !settings.isLockdownEnabled })}>
          {settings.isLockdownEnabled ? 'End lockdown' : 'Emergency lockdown'}
        </button>
        <button type="button" className={adminGhost} onClick={() => act({ op: 'shield', enabled: !settings.isDataShieldEnabled })}>
          {settings.isDataShieldEnabled ? 'Shield: blocking medium+' : 'Shield: log medium'}
        </button>
      </div>
      <div className="overflow-auto rounded-xl border border-[#0F1C1A]/8 dark:border-white/10">
        <table className="w-full text-sm">
          <thead className="text-left text-[#6B7C77]"><tr><th className="p-3">When</th><th>Severity</th><th>Type</th><th>IP</th><th>Target</th><th>Action</th><th></th></tr></thead>
          <tbody>
            {(data.logs || []).map((row) => (
              <tr key={row.id} className="border-t border-[#0F1C1A]/8 dark:border-white/10">
                <td className="p-3 whitespace-nowrap">{row.createdAt ? new Date(row.createdAt).toLocaleTimeString() : ''}</td>
                <td><span className={`text-xs px-2 py-1 rounded-full ${tone[row.severity] || tone.LOW}`}>{row.severity}</span></td>
                <td>{row.threatType}</td>
                <td className="font-mono text-xs">{row.ipAddress}</td>
                <td className="max-w-[180px] truncate">{row.targetUrl}</td>
                <td>{row.actionTaken}</td>
                <td className="p-3">
                  {settings.blockedIps?.includes(row.ipAddress) ? (
                    <button type="button" className={adminGhost} onClick={() => act({ op: 'unblock', ip: row.ipAddress })}>Unblock</button>
                  ) : (
                    <button type="button" className={adminGhost} onClick={() => act({ op: 'block', ip: row.ipAddress })}>Block IP</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!data.logs?.length && <p className="p-4 text-sm text-[#6B7C77]">No threats recorded yet.</p>}
      </div>
    </div>
  );

  if (embedded) return body;
  return <AdminPage title="Security & WAF">{body}</AdminPage>;
}
