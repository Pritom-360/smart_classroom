import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api, taka } from '../portal/client';

export default function ProPass() {
  const { user, profile } = useAuth();
  const [params] = useSearchParams();
  const [data, setData] = useState(null);
  const [kind, setKind] = useState(params.get('boost') ? 'boost' : 'pro_month');
  const [phone, setPhone] = useState('');
  const [trx, setTrx] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    api('/api/billing', { auth: Boolean(user) }).then(setData).catch((err) => setMsg(err.message));
  }, [user]);

  if (!data) return <p className="p-10">Loading Pro Pass…</p>;
  const prices = data.prices || {};

  return (
    <div className="max-w-2xl mx-auto px-4 py-8 space-y-5">
      <h1 className="font-display text-4xl">SRLeague Pro Pass</h1>
      <p className="text-sm text-[#4A5C58]">Free notes, labs, and 3 gig proposals a month stay free. Pro adds higher AI limits, priority placement, and extra proposal credits.</p>
      {data.entitlement && (
        <p className="text-sm">Free proposals left: {data.entitlement.freeLeft} · Paid credits: {data.entitlement.paidCredits} · {data.entitlement.isPro ? 'Pro is active' : 'Free plan'}</p>
      )}
      <div className="grid sm:grid-cols-2 gap-3">
        {[
          ['pro_month', `Pro month ${taka(prices.proMonthPrice)}`],
          ['pro_semester', `Pro semester ${taka(prices.proSemesterPrice)}`],
          ['credits', `${prices.creditPackSize} proposal credits ${taka(prices.creditPackPrice)}`],
          ['boost', `Urgent gig boost ${taka(prices.boostPrice)}`],
        ].map(([id, label]) => (
          <button key={id} type="button" onClick={() => setKind(id)} className={`srl-card rounded-2xl border p-4 text-left ${kind === id ? 'border-[#0F766E]' : ''}`}>{label}</button>
        ))}
      </div>
      {!user ? <p className="text-sm">Sign in to buy.</p> : (
        <form className="rounded-2xl border p-4 space-y-2" onSubmit={async (event) => {
          event.preventDefault();
          try {
            const order = await api('/api/billing', {
              auth: true,
              method: 'POST',
              body: { kind, phone, transactionId: trx, name: profile?.fullName || user.name, gigId: params.get('boost') || '' },
            });
            setMsg(`Order ${order.orderId} received. Admin will confirm the bKash payment.`);
          } catch (err) {
            setMsg(err.message);
          }
        }}>
          <p className="text-sm">Send bKash to {data.bkashNumber || 'the number in admin settings'}, then paste the TrxID.</p>
          <input required value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="bKash phone" className="w-full h-10 rounded-lg border px-3 bg-transparent" />
          <input required value={trx} onChange={(event) => setTrx(event.target.value)} placeholder="TrxID" className="w-full h-10 rounded-lg border px-3 bg-transparent" />
          <button className="h-10 px-4 rounded-lg bg-[#0F766E] text-white">Submit payment</button>
        </form>
      )}
      {msg && <p className="text-sm">{msg}</p>}
    </div>
  );
}
