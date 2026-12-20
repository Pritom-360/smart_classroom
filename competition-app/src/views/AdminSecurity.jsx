import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../portal/client';

const tone = {
  CRITICAL: 'bg-[#DC2626] text-white',
  HIGH: 'bg-[#B45309] text-white',
  MEDIUM: 'bg-[#A16207] text-white',
  LOW: 'bg-[#57534E] text-white',
};

export default function AdminSecurity() {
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

  if (!data) return <div className="p-10">{msg || 'Loading security console…'}</div>;
  const settings = data.settings || {};

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-5">
      <div className="flex justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-wide text-[#0F766E]">SRLeague security</p>
          <h1 className="font-display text-3xl">Security</h1>
        </div>
        <div className="flex gap-3 items-start">
          <button type="button" onClick={() => load()} className="h-9 px-3 rounded-lg border text-sm">Refresh SOC</button>
          <Link to="/admin" className="text-sm underline">Back</Link>
        </div>
      </div>
      {msg && <p className="text-sm text-[#DC2626]">{msg}</p>}
      <div className="grid sm:grid-cols-4 gap-3">
        <div className="rounded-xl border p-4"><p className="text-xs text-[#6B7C77]">Threats in view</p><p className="text-2xl">{data.today}</p></div>
        <div className="rounded-xl border p-4"><p className="text-xs text-[#6B7C77]">Blocked IPs</p><p className="text-2xl">{settings.blockedIps?.length || 0}</p></div>
        <div className="rounded-xl border p-4"><p className="text-xs text-[#6B7C77]">WAF</p><p className="text-lg">{settings.isDataShieldEnabled ? 'Shield on' : 'Log only'}</p></div>
        <div className="rounded-xl border p-4"><p className="text-xs text-[#6B7C77]">Lockdown</p><p className="text-lg">{settings.isLockdownEnabled ? 'Enabled' : 'Off'}</p></div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="h-10 px-4 rounded-lg bg-[#0F1C1A] text-white" onClick={() => act({ op: 'lockdown', enabled: !settings.isLockdownEnabled })}>
          {settings.isLockdownEnabled ? 'End lockdown' : 'Emergency lockdown'}
        </button>
        <button type="button" className="h-10 px-4 rounded-lg border" onClick={() => act({ op: 'shield', enabled: !settings.isDataShieldEnabled })}>
          {settings.isDataShieldEnabled ? 'Shield: blocking medium+' : 'Shield: log medium'}
        </button>
      </div>
      <div className="overflow-auto border rounded-xl">
        <table className="w-full text-sm">
          <thead className="text-left text-[#6B7C77]"><tr><th className="p-3">When</th><th>Severity</th><th>Type</th><th>IP</th><th>Target</th><th>Action</th><th></th></tr></thead>
          <tbody>
            {(data.logs || []).map((row) => (
              <tr key={row.id} className="border-t border-[#0F1C1A]/10">
                <td className="p-3 whitespace-nowrap">{row.createdAt ? new Date(row.createdAt).toLocaleTimeString() : ''}</td>
                <td><span className={`text-xs px-2 py-1 rounded-full ${tone[row.severity] || tone.LOW}`}>{row.severity}</span></td>
                <td>{row.threatType}</td>
                <td className="font-mono text-xs">{row.ipAddress}</td>
                <td className="max-w-[180px] truncate">{row.targetUrl}</td>
                <td>{row.actionTaken}</td>
                <td className="p-3">
                  {settings.blockedIps?.includes(row.ipAddress) ? (
                    <button type="button" onClick={() => act({ op: 'unblock', ip: row.ipAddress })}>Unblock</button>
                  ) : (
                    <button type="button" onClick={() => act({ op: 'block', ip: row.ipAddress })}>Block IP</button>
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
}
