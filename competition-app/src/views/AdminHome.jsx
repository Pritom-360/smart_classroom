import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../portal/client';
import LoadGate from '../components/LoadGate';

const cards = [
  ['users', 'Users'],
  ['plans', 'Active plans'],
  ['courses', 'Learn courses'],
  ['enrollments', 'Enrollments'],
  ['pendingOrders', 'Pending orders'],
  ['pendingProposals', 'Pending proposals'],
  ['aiCallsToday', 'AI calls today'],
  ['emailsSentToday', 'Emails sent today'],
  ['pendingBilling', 'Pending Pro payments'],
  ['revenueApproved', 'Approved platform revenue'],
];

export default function AdminHome() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/api/admin-overview', { auth: true })
      .then(setData)
      .catch((err) => setError(err.message));
  }, []);

  return (
    <div className="space-y-5">
      <LoadGate active={!data && !error} label="Loading admin overview" />
      <div>
        <h1 className="font-display text-3xl">Admin home</h1>
        <p className="text-sm text-[#4A5C58] mt-1">Live counts from the site. Open a section in the sidebar to edit.</p>
      </div>
      {error && <p className="text-sm text-[#DC2626]">{error}</p>}
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {cards.map(([key, label]) => (
          <div key={key} className="rounded-2xl border border-[#0F1C1A]/10 bg-[#FFFFFF] dark:bg-[#12201D] p-4">
            <p className="text-xs text-[#6B7C77]">{label}</p>
            <p className="text-2xl font-semibold mt-1">{data ? data[key] ?? 0 : '—'}</p>
          </div>
        ))}
      </div>
      {data?.mailBudget && (
        <div className="rounded-2xl border border-[#0F1C1A]/10 bg-[#FFFFFF] dark:bg-[#12201D] p-4 space-y-2">
          <h2 className="font-medium">Today's Resend mail budget</h2>
          <p className="text-sm">Critical {data.mailBudget.criticalSent} · Retention {data.mailBudget.retentionSent} · Broadcast {data.mailBudget.broadcastSent} · Remaining {data.mailBudget.remaining} · OTP reserve left {data.mailBudget.otpReserve}</p>
        </div>
      )}
      <div className="flex flex-wrap gap-2 text-sm">
        <Link className="underline" to="/admin/courses">Notes & subjects</Link>
        <Link className="underline" to="/admin/competitions">Competitions</Link>
        <Link className="underline" to="/admin/broadcasts">Broadcasts</Link>
        <Link className="underline" to="/admin/mail">Legacy mail center</Link>
        <Link className="underline" to="/admin/platform">Revenue, verify, Gigs</Link>
        <Link className="underline" to="/admin/mail-ops">Mail reminders</Link>
      </div>
    </div>
  );
}
