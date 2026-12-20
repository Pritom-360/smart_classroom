import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, taka } from '../portal/client';
import LoadGate from '../components/LoadGate';
import { AdminBars, AdminCard, AdminGauge, AdminPage, AdminSection } from '../components/AdminKit';

const RANGES = [['7d', '7 Days'], ['30d', '30 Days'], ['all', 'All Time']];

export default function AdminHome() {
  const [range, setRange] = useState('30d');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setData(null);
    api(`/api/admin-overview?range=${range}`, { auth: true })
      .then(setData)
      .catch((err) => setError(err.message));
  }, [range]);

  const queue = data?.queue || {};
  const funnel = data?.funnel || {};
  const revenue = data?.revenue || {};
  const health = data?.health || {};

  return (
    <AdminPage
      title="Overview"
      hint="SRLeague health in 10 seconds. Open a queue item to act."
      actions={(
        <div className="flex gap-1 p-1 rounded-xl bg-[#E8F0EE] dark:bg-[#1A2B27]">
          {RANGES.map(([id, label]) => (
            <button key={id} type="button" onClick={() => setRange(id)} className={`h-8 px-3 rounded-lg text-sm ${range === id ? 'bg-[#FFFFFF] dark:bg-[#12201D] shadow-sm' : 'text-[#4A5C58]'}`}>{label}</button>
          ))}
        </div>
      )}
    >
      <LoadGate active={!data && !error} label="Loading command center" />
      {error && <p className="text-sm text-[#DC2626]">{error}</p>}

      <AdminSection title="Needs your attention">
        <div id="queue" className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3">
          <Link to="/admin/revenue" className="rounded-xl border border-[#0F1C1A]/8 dark:border-white/10 p-3 hover:bg-[#E8F0EE] dark:hover:bg-[#1A2B27]"><p className="text-xs text-[#6B7C77]">Pending orders</p><p className="text-2xl font-semibold">{(queue.pendingLearn || 0) + (queue.pendingBilling || 0)}</p></Link>
          <Link to="/admin/users?tab=verify" className="rounded-xl border border-[#0F1C1A]/8 dark:border-white/10 p-3 hover:bg-[#E8F0EE] dark:hover:bg-[#1A2B27]"><p className="text-xs text-[#6B7C77]">Pending verifications</p><p className="text-2xl font-semibold">{queue.pendingVerify || 0}</p></Link>
          <Link to="/admin/community?tab=proposals" className="rounded-xl border border-[#0F1C1A]/8 dark:border-white/10 p-3 hover:bg-[#E8F0EE] dark:hover:bg-[#1A2B27]"><p className="text-xs text-[#6B7C77]">Pending proposals</p><p className="text-2xl font-semibold">{queue.pendingProposals || 0}</p></Link>
          <Link to="/admin/community?tab=reports" className="rounded-xl border border-[#0F1C1A]/8 dark:border-white/10 p-3 hover:bg-[#E8F0EE] dark:hover:bg-[#1A2B27]"><p className="text-xs text-[#6B7C77]">Open reports</p><p className="text-2xl font-semibold">{queue.openReports || 0}</p></Link>
        </div>
        {queue.duplicateTrx > 0 && <p className="text-sm text-[#EA580C]">{queue.duplicateTrx} duplicate TrxID alert{queue.duplicateTrx === 1 ? '' : 's'}.</p>}
      </AdminSection>

      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <AdminCard label="Users" value={data?.users ?? '—'} hint={`${data?.newUsers || 0} new in range`} />
        <AdminCard label="Approved revenue" value={data ? taka(revenue.total || 0) : '—'} />
        <AdminCard label="Pending revenue" value={data ? taka(revenue.pending || 0) : '—'} />
        <AdminCard label="Study plans" value={data?.activity?.plans ?? '—'} />
      </div>

      <div className="grid lg:grid-cols-2 gap-3">
        <AdminSection title="Signup trend"><AdminBars rows={(data?.signupTrend || []).slice(-14)} /></AdminSection>
        <AdminSection title="User and activation funnel">
          <AdminBars rows={[
            { label: 'Registered', count: funnel.registered },
            { label: 'Onboarded', count: funnel.onboarded },
            { label: 'Complete profile', count: funnel.completeProfile },
            { label: 'Verified', count: funnel.verified },
            { label: 'Pro / paying', count: funnel.paying },
          ]} />
        </AdminSection>
        <AdminSection title="Onboarding acquisition"><AdminBars rows={data?.acquisition || []} /></AdminSection>
        <AdminSection title="Revenue breakdown (BDT)">
          <AdminBars rows={[
            { label: 'Learn Courses', count: revenue.bySource?.learn || 0 },
            { label: 'Pro Pass', count: revenue.bySource?.pro || 0 },
            { label: 'Gig Credits', count: revenue.bySource?.credits || 0 },
            { label: 'Urgent Boosts', count: revenue.bySource?.boost || 0 },
          ]} />
        </AdminSection>
      </div>

      <AdminSection title="Marketplace pulse">
        <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3">
          <AdminCard label="Open gigs" value={data?.activity?.openGigs ?? '—'} />
          <AdminCard label="Completed gigs" value={data?.activity?.completedGigs ?? '—'} />
          <AdminCard label="Squads" value={data?.activity?.squads ?? '—'} />
          <AdminCard label="Feed posts" value={data?.activity?.posts ?? '—'} />
        </div>
      </AdminSection>

      <AdminSection title="Live health">
        <AdminGauge label="Resend mail budget" value={health.mail?.totalSent || 0} max={health.mail?.ceiling || 98} note={`OTP reserve left ${health.mail?.otpReserve ?? '—'} · remaining ${health.mail?.remaining ?? '—'}`} />
        <AdminGauge label="Groq AI daily quota" value={health.ai?.calls || 0} max={health.ai?.budget || 85} note={`${health.ai?.tokens || 0} tokens`} />
        <AdminGauge label="Indexed profiles" value={health.seo?.profilesIndexed || 0} max={(health.seo?.profilesIndexed || 0) + (health.seo?.profilesExcluded || 0)} note={`${health.seo?.profilesExcluded || 0} excluded · ${health.seo?.gigsIndexed || 0} open gigs indexed`} />
        <p className="text-sm text-[#4A5C58]">WAF {health.security?.shield ? 'shield on' : 'log only'} · Lockdown {health.security?.lockdown ? 'ON' : 'off'} · Blocked IPs {health.security?.blocked || 0}</p>
      </AdminSection>
    </AdminPage>
  );
}
