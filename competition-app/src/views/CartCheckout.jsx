import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../portal/CartContext';
import { api, taka } from '../portal/client';
import { rememberReturn } from '../portal/returnTo';

export default function CartCheckout() {
  const { user, profile } = useAuth();
  const cart = useCart();
  const navigate = useNavigate();
  const [settings, setSettings] = useState(null);
  const [name, setName] = useState(profile?.fullName || user?.name || '');
  const [phone, setPhone] = useState('');
  const [promo, setPromo] = useState('');
  const [trx, setTrx] = useState('');
  const [quote, setQuote] = useState(null);
  const [done, setDone] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/api/learn-public?settings=1').then(setSettings).catch(() => {});
  }, []);

  const subtotal = cart.items.reduce((sum, item) => sum + Number(item.price || 0), 0);
  const total = quote?.total ?? subtotal;

  const applyPromo = async () => {
    setError('');
    try {
      const data = await api('/api/learn-auth', {
        auth: true,
        method: 'POST',
        body: { op: 'coupon', code: promo, courseCodes: cart.items.map((item) => item.courseCode) },
      });
      setQuote(data);
    } catch (err) {
      setQuote(null);
      setError(err.message);
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    if (!user) {
      rememberReturn('/cart');
      navigate('/login');
      return;
    }
    try {
      const data = await api('/api/learn-auth', {
        auth: true,
        method: 'POST',
        body: {
          op: 'order',
          courseCodes: cart.items.map((item) => item.courseCode),
          promoCode: promo,
          name,
          phone,
          transactionId: trx,
        },
      });
      cart.clear();
      setDone(data);
    } catch (err) {
      setError(err.message);
    }
  };

  if (done) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 space-y-3">
        <h1 className="font-display text-3xl">Order {done.status === 'APPROVED' ? 'confirmed' : 'received'}</h1>
        <p>Order ID {done.orderId}. Amount {taka(done.total)}.</p>
        <Link to="/my-courses" className="underline">Go to my courses</Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="max-w-xl mx-auto px-4 py-10 space-y-4">
      <h1 className="font-display text-4xl">Checkout</h1>
      {cart.items.map((item) => (
        <p key={item.courseCode} className="flex justify-between text-sm"><span>{item.title}</span><span>{taka(item.price)}</span></p>
      ))}
      <p className="font-medium">Total {taka(total)}{quote ? ` (saved ${taka(quote.discount)})` : ''}</p>
      <input required value={name} onChange={(event) => setName(event.target.value)} placeholder="Full name" className="w-full h-11 rounded-lg border border-[#1F1B16]/15 px-3 bg-transparent" />
      <input value={user?.email || ''} readOnly placeholder="Email" className="w-full h-11 rounded-lg border border-[#1F1B16]/15 px-3 bg-transparent" />
      <input required={total > 0} value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="Phone" className="w-full h-11 rounded-lg border border-[#1F1B16]/15 px-3 bg-transparent" />
      <div className="flex gap-2">
        <input value={promo} onChange={(event) => setPromo(event.target.value.toUpperCase())} placeholder="Promo code" className="flex-1 h-11 rounded-lg border border-[#1F1B16]/15 px-3 bg-transparent" />
        <button type="button" onClick={applyPromo} className="h-11 px-4 rounded-lg border">Apply</button>
      </div>
      {total === 0 ? (
        <p className="text-sm text-[#0F766E]">Free enrollment. No payment needed.</p>
      ) : (
        <div className="rounded-xl border border-[#1F1B16]/10 p-4 text-sm space-y-2">
          <p>Send {taka(total)} by bKash Personal{settings?.bkashNumber ? ` to ${settings.bkashNumber}` : ''}. Then enter the TrxID.</p>
          {!settings?.bkashNumber && <p>The bKash number is not set yet. An admin can add it under Course portal settings.</p>}
          <input required value={trx} onChange={(event) => setTrx(event.target.value.toUpperCase())} placeholder="TrxID" className="w-full h-11 rounded-lg border px-3 bg-transparent" />
        </div>
      )}
      {error && <p className="text-sm text-[#DC2626]">{error}</p>}
      <button className="h-11 px-5 rounded-lg bg-[#0F766E] text-white dark:bg-[#EDEDED] dark:text-[#141415]" disabled={!cart.items.length}>
        {total === 0 ? 'Enroll free' : 'Submit payment'}
      </button>
    </form>
  );
}
