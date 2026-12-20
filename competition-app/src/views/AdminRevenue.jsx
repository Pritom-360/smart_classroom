import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, taka } from '../portal/client';
import LoadGate from '../components/LoadGate';
import AdminGigs from './AdminGigs';
import {
  AdminCard,
  AdminDrawer,
  AdminEmpty,
  AdminNotice,
  AdminPage,
  AdminRow,
  AdminSection,
  AdminTabs,
  adminField,
  adminGhost,
  adminPrimary,
} from '../components/AdminKit';

const blankCoupon = { id: '', code: '', discountType: 'percentage', discountValue: 10, minCartValue: 0, usageLimit: 0, status: 'active', courseCode: '' };

export default function AdminRevenue() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'orders';
  const [data, setData] = useState(null);
  const [portal, setPortal] = useState(null);
  const [settings, setSettings] = useState(null);
  const [error, setError] = useState('');
  const [coupon, setCoupon] = useState(null);
  const [grant, setGrant] = useState({ email: '', courseCode: '' });

  const load = async () => {
    try {
      const [payload, learn] = await Promise.all([
        api('/api/admin-platform', { auth: true }),
        api('/api/admin-portal', { auth: true }),
      ]);
      setData(payload);
      setSettings(payload.settings);
      setPortal(learn);
      setError('');
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => { load(); }, []);

  const act = async (body) => {
    await api('/api/admin-platform', { auth: true, method: 'POST', body });
    load();
  };

  const portalAct = async (body) => {
    await api('/api/admin-portal', { auth: true, method: 'POST', body });
    load();
  };

  const setTab = (next) => {
    const copy = new URLSearchParams(params);
    if (next === 'orders') copy.delete('tab');
    else copy.set('tab', next);
    setParams(copy);
  };

  const exportCsv = () => {
    const rows = [
      ...(data.learnOrders || []).map((row) => ['learn', row.name, row.email, row.amount, row.transactionId, row.status]),
      ...(data.billingOrders || []).map((row) => [row.kind, row.name, row.email, row.amount, row.transactionId, row.status]),
    ];
    const csv = [['source', 'name', 'email', 'amount', 'trx', 'status'], ...rows].map((line) => line.map((cell) => `"${String(cell || '').replaceAll('"', '""')}"`).join(',')).join('\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    link.download = 'srleague-orders.csv';
    link.click();
  };

  const pendingLearn = (data?.learnOrders || []).filter((row) => row.status === 'PENDING' || row.status === 'pending');
  const pendingBilling = data?.pendingOrders || [];

  return (
    <AdminPage title="Gigs & Revenue" hint="Orders, coupons, pricing, Learn access, and gig disputes in one place." actions={tab === 'orders' ? <button type="button" className={adminGhost} onClick={exportCsv}>Export CSV</button> : null}>
      <AdminTabs tabs={[['orders', 'Orders'], ['coupons', 'Coupons'], ['access', 'Learn access'], ['pricing', 'Pricing'], ['gigs', 'Gigs']]} value={tab} onChange={setTab} />
      <LoadGate active={!data && !error} label="Loading revenue" />
      {error && <AdminNotice tone="error">{error}</AdminNotice>}

      {data && tab === 'orders' && (
        <>
          <div className="grid sm:grid-cols-3 gap-3">
            <AdminCard label="Approved revenue" value={taka(data.revenueApproved)} />
            <AdminCard label="Pending Learn" value={pendingLearn.length} />
            <AdminCard label="Pending Pro / credits / boost" value={pendingBilling.length} />
          </div>
          {data.duplicateTrx?.length > 0 && <AdminNotice tone="warn">Duplicate TrxID: {data.duplicateTrx.join(', ')}</AdminNotice>}
          <AdminSection title="Pending Learn orders">
            {pendingLearn.map((order) => (
              <AdminRow key={order.$id}>
                <span>{order.name} · {order.courseCodes} · {taka(order.amount)} · {order.transactionId}</span>
                <span className="flex gap-2">
                  <button type="button" className={adminPrimary} onClick={() => act({ op: 'learn.approve', id: order.$id })}>Approve</button>
                  <button type="button" className={adminGhost} onClick={() => act({ op: 'learn.reject', id: order.$id })}>Reject</button>
                </span>
              </AdminRow>
            ))}
            {!pendingLearn.length && <AdminEmpty>No pending Learn orders.</AdminEmpty>}
          </AdminSection>
          <AdminSection title="Pending Pro / credit / boost payments">
            {pendingBilling.map((order) => (
              <AdminRow key={order.$id}>
                <span>{order.kind} · {taka(order.amount)} · {order.transactionId}</span>
                <span className="flex gap-2">
                  <button type="button" className={adminPrimary} onClick={() => act({ op: 'order.approve', id: order.$id })}>Approve</button>
                  <button type="button" className={adminGhost} onClick={() => act({ op: 'order.reject', id: order.$id })}>Reject</button>
                </span>
              </AdminRow>
            ))}
            {!pendingBilling.length && <AdminEmpty>No pending Pro, credit, or boost payments.</AdminEmpty>}
          </AdminSection>
        </>
      )}

      {portal && tab === 'coupons' && (
        <AdminSection title="Coupons" actions={<button type="button" className={adminPrimary} onClick={() => setCoupon({ ...blankCoupon, code: `CP-${Math.random().toString(36).slice(2, 8).toUpperCase()}` })}>+ New coupon</button>}>
          {(portal.coupons || []).map((item) => (
            <AdminRow key={item.id}>
              <span>{item.code} · {item.discountType} {item.discountValue} · used {item.usageCount}/{item.usageLimit || '∞'} · {item.status}</span>
              <span className="flex gap-2">
                <button type="button" className={adminGhost} onClick={() => setCoupon(item)}>Edit</button>
                <button type="button" className={adminGhost} onClick={() => portalAct({ op: 'coupon.delete', id: item.id })}>Delete</button>
              </span>
            </AdminRow>
          ))}
        </AdminSection>
      )}

      {portal && tab === 'access' && (
        <AdminSection title="Grant or revoke Learn access">
          <form className="flex flex-wrap gap-2" onSubmit={(event) => { event.preventDefault(); portalAct({ op: 'access.grant', ...grant }); }}>
            <input className={`${adminField} max-w-xs`} placeholder="Student email" value={grant.email} onChange={(event) => setGrant({ ...grant, email: event.target.value })} />
            <select className={`${adminField} max-w-xs`} value={grant.courseCode} onChange={(event) => setGrant({ ...grant, courseCode: event.target.value })}>
              <option value="">Choose course</option>
              {(portal.courses || []).map((course) => <option key={course.id} value={course.courseCode}>{course.courseCode} · {course.title}</option>)}
            </select>
            <button className={adminPrimary}>Grant</button>
            <button type="button" className={adminGhost} onClick={() => portalAct({ op: 'access.revoke', ...grant })}>Revoke</button>
          </form>
          {(portal.students || []).filter((student) => (student.courses || []).length).map((student) => (
            <AdminRow key={student.email}>
              <span>{student.name} · {student.email}</span>
              <span className="text-xs text-[#6B7C77]">{(student.courses || []).join(', ')}</span>
            </AdminRow>
          ))}
        </AdminSection>
      )}

      {settings && tab === 'pricing' && (
        <form className="rounded-2xl border border-[#0F1C1A]/8 dark:border-white/10 p-4 grid sm:grid-cols-2 gap-3" onSubmit={async (event) => { event.preventDefault(); await act({ op: 'settings', ...settings }); }}>
          <h2 className="sm:col-span-2 font-medium">Pricing and credit rules</h2>
          {[['proMonthPrice', 'Pro month price'], ['proSemesterPrice', 'Pro semester price'], ['creditPackPrice', 'Credit pack price'], ['creditPackSize', 'Credits in a pack'], ['boostPrice', 'Urgent boost price'], ['freeProposals', 'Free proposals'], ['proProposalCredits', 'Pro proposal credits']].map(([key, label]) => (
            <label key={key} className="text-sm">{label}
              <input type="number" value={settings[key]} onChange={(event) => setSettings({ ...settings, [key]: event.target.value })} className={`mt-1 ${adminField}`} />
            </label>
          ))}
          <button className={adminPrimary}>Save prices</button>
        </form>
      )}

      {tab === 'gigs' && <AdminGigs embedded />}

      <AdminDrawer open={Boolean(coupon)} title={coupon?.id ? 'Edit coupon' : 'New coupon'} dirty onClose={() => setCoupon(null)} onSave={() => portalAct({ op: 'coupon.save', ...coupon }).then(() => setCoupon(null))}>
        {coupon && (
          <>
            <input className={adminField} placeholder="CODE" value={coupon.code} onChange={(event) => setCoupon({ ...coupon, code: event.target.value.toUpperCase() })} />
            <select className={adminField} value={coupon.discountType} onChange={(event) => setCoupon({ ...coupon, discountType: event.target.value })}>
              <option value="percentage">percentage</option>
              <option value="fixed">fixed</option>
            </select>
            <input className={adminField} type="number" value={coupon.discountValue} onChange={(event) => setCoupon({ ...coupon, discountValue: Number(event.target.value) })} />
            <input className={adminField} type="number" placeholder="Min cart" value={coupon.minCartValue} onChange={(event) => setCoupon({ ...coupon, minCartValue: Number(event.target.value) })} />
            <input className={adminField} type="number" placeholder="Usage limit, 0 = unlimited" value={coupon.usageLimit} onChange={(event) => setCoupon({ ...coupon, usageLimit: Number(event.target.value) })} />
            <select className={adminField} value={coupon.courseCode || ''} onChange={(event) => setCoupon({ ...coupon, courseCode: event.target.value })}>
              <option value="">Any Learn course</option>
              {(portal.courses || []).map((course) => <option key={course.id} value={course.courseCode}>{course.title} ({course.courseCode})</option>)}
            </select>
          </>
        )}
      </AdminDrawer>
    </AdminPage>
  );
}
