import { fail, requireUser, rateLimit } from '../lib/guard.js';
import { guardRequest } from '../lib/shield.js';
import { billingSettings, getEntitlement, grantOrder, isPro, publicTrust } from '../lib/platform.js';
import { getSettings, notifyOne, upsertDoc } from '../lib/portal-data.js';
import { listAll } from '../lib/league.js';
import { publicError, trxTaken } from '../lib/safe.js';

export default async function handler(req, res) {
  if (!(await guardRequest(req, res))) return;
  try {
    const settings = await billingSettings();
    const site = await getSettings();
    if (req.method === 'GET') {
      const user = await requireUser(req);
      let entitlement = null;
      if (user.ok) {
        const row = await getEntitlement(user.userId);
        entitlement = {
          ...publicTrust(row),
          proUntil: row.proUntil || 0,
          freeUsed: Number(row.freeUsed || 0),
          freeLeft: Math.max(0, settings.freeProposals - Number(row.freeUsed || 0)),
          paidCredits: Number(row.paidCredits || 0),
          proCredits: Number(row.proCredits || 0),
          isPro: isPro(row),
        };
      }
      res.status(200).json({
        prices: settings,
        bkashNumber: site.bkashNumber || '',
        entitlement,
      });
      return;
    }
    if (req.method !== 'POST') {
      fail(res, 405, 'Method not allowed');
      return;
    }
    const user = await requireUser(req);
    if (!user.ok) {
      fail(res, user.status, user.error);
      return;
    }
    if (!rateLimit(`bill:${user.userId}`, 12, 10 * 60 * 1000)) {
      fail(res, 429, 'Too many requests');
      return;
    }
    const kind = String(req.body?.kind || '');
    const prices = {
      pro_month: settings.proMonthPrice,
      pro_semester: settings.proSemesterPrice,
      credits: settings.creditPackPrice,
      boost: settings.boostPrice,
    };
    if (!prices[kind]) {
      fail(res, 400, 'Unknown product');
      return;
    }
    const phone = String(req.body?.phone || '').trim();
    const transactionId = String(req.body?.transactionId || '').trim().toUpperCase();
    if (!phone) {
      fail(res, 400, 'Phone number is required');
      return;
    }
    if (!/^[A-Z0-9]{6,32}$/.test(transactionId)) {
      fail(res, 400, 'Enter the bKash TrxID');
      return;
    }
    if (await trxTaken(transactionId)) {
      fail(res, 409, 'This TrxID was already used');
      return;
    }
    if (kind === 'boost' && !req.body?.gigId) {
      fail(res, 400, 'Choose the gig to boost');
      return;
    }
    const order = await upsertDoc('billing_orders', '', {
      userId: user.userId,
      email: user.email,
      name: String(req.body?.name || user.name || 'Student').slice(0, 120),
      phone,
      kind,
      sku: kind,
      amount: prices[kind],
      transactionId,
      status: 'PENDING',
      gigId: String(req.body?.gigId || ''),
      createdAt: Date.now(),
    });
    await notifyOne(user.email, 'Payment received. Admin will confirm your SRLeague purchase.', '/pro');
    res.status(200).json({ ok: true, orderId: order.$id, status: 'PENDING', amount: prices[kind] });
  } catch (error) {
    const safe = publicError(error, 'Billing failed');
    fail(res, safe.status, safe.error);
  }
}

export async function pendingBillingOrders() {
  return (await listAll('billing_orders').catch(() => [])).filter((row) => row.status === 'PENDING');
}

export { grantOrder };
