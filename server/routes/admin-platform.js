import { fail, requireAdmin } from '../lib/guard.js';
import { aw, DB } from '../lib/guard.js';
import { guardRequest } from '../lib/shield.js';
import { billingSettings, getEntitlement, grantOrder } from '../lib/platform.js';
import { listAll } from '../lib/league.js';
import { notifyOne, upsertDoc } from '../lib/portal-data.js';

export default async function handler(req, res) {
  if (!(await guardRequest(req, res))) return;
  const admin = await requireAdmin(req);
  if (!admin.ok) {
    fail(res, admin.status, admin.error);
    return;
  }
  try {
    if (req.method === 'GET') {
      const [orders, verifications, gigs, reports, settings, learnOrders] = await Promise.all([
        listAll('billing_orders').catch(() => []),
        listAll('student_verifications').catch(() => []),
        listAll('gigs').catch(() => []),
        listAll('gig_reports').catch(() => []),
        billingSettings(),
        listAll('learn_orders').catch(() => []),
      ]);
      const approved = orders.filter((row) => row.status === 'APPROVED');
      const trxCount = {};
      [...orders, ...learnOrders].forEach((row) => {
        const id = String(row.transactionId || '').toUpperCase();
        if (!id || id.startsWith('FREE-')) return;
        trxCount[id] = (trxCount[id] || 0) + 1;
      });
      res.status(200).json({
        settings,
        pendingOrders: orders.filter((row) => row.status === 'PENDING'),
        billingOrders: orders,
        learnOrders: learnOrders.map((row) => ({
          $id: row.$id,
          kind: 'learn',
          name: row.userName,
          email: row.userEmail,
          amount: row.totalPaid,
          transactionId: row.transactionId,
          status: row.status,
          courseCodes: row.courseCodes,
        })),
        duplicateTrx: Object.keys(trxCount).filter((id) => trxCount[id] > 1),
        revenueApproved: approved.reduce((sum, row) => sum + Number(row.amount || 0), 0)
          + learnOrders.filter((row) => row.status === 'APPROVED' || row.status === 'approved').reduce((sum, row) => sum + Number(row.totalPaid || 0), 0),
        ordersApproved: approved.length,
        pendingVerifications: verifications.filter((row) => row.status === 'pending'),
        gigs,
        openReports: reports.filter((row) => row.status === 'open'),
      });
      return;
    }
    if (req.method !== 'POST') {
      fail(res, 405, 'Method not allowed');
      return;
    }
    const body = req.body || {};
    if (body.op === 'settings') {
      await aw(`/databases/${DB}/collections/billing_settings/documents/default`, {
        method: 'PATCH',
        body: {
          data: {
            proMonthPrice: Math.max(1, Number(body.proMonthPrice || 99)),
            proSemesterPrice: Math.max(1, Number(body.proSemesterPrice || 249)),
            creditPackPrice: Math.max(1, Number(body.creditPackPrice || 50)),
            creditPackSize: Math.max(1, Number(body.creditPackSize || 10)),
            boostPrice: Math.max(1, Number(body.boostPrice || 49)),
            freeProposals: Math.max(0, Number(body.freeProposals || 3)),
            proProposalCredits: Math.max(0, Number(body.proProposalCredits || 8)),
          },
        },
      });
      res.status(200).json({ ok: true });
      return;
    }
    if (body.op === 'order.approve') {
      const order = await aw(`/databases/${DB}/collections/billing_orders/documents/${body.id}`);
      if (order.status !== 'PENDING') {
        fail(res, 400, 'Order is not pending');
        return;
      }
      await upsertDoc('billing_orders', order.$id, { status: 'APPROVING' });
      const locked = await aw(`/databases/${DB}/collections/billing_orders/documents/${order.$id}`);
      if (locked.status !== 'APPROVING') {
        fail(res, 409, 'Order is already being processed');
        return;
      }
      await grantOrder(order);
      await upsertDoc('billing_orders', order.$id, { status: 'APPROVED' });
      await notifyOne(order.email, 'Your SRLeague purchase is approved.', order.kind === 'boost' ? `/gigs/${order.gigId}` : '/pro');
      res.status(200).json({ ok: true });
      return;
    }
    if (body.op === 'order.reject') {
      await upsertDoc('billing_orders', body.id, { status: 'REJECTED' });
      res.status(200).json({ ok: true });
      return;
    }
    if (body.op === 'verify.approve' || body.op === 'verify.reject') {
      const row = await aw(`/databases/${DB}/collections/student_verifications/documents/${body.id}`);
      const status = body.op === 'verify.approve' ? 'approved' : 'rejected';
      await upsertDoc('student_verifications', row.$id, { status, reviewedAt: Date.now() });
      if (status === 'approved') {
        const entitlement = await getEntitlement(row.userId);
        await upsertDoc('member_entitlements', entitlement.$id, { verifiedStudent: true, verifyMethod: 'student_id', updatedAt: Date.now() });
      }
      res.status(200).json({ ok: true });
      return;
    }
    if (body.op === 'gig.hide' || body.op === 'gig.close' || body.op === 'gig.open' || body.op === 'gig.boost') {
      const patch = {};
      if (body.op === 'gig.hide') patch.status = 'hidden';
      if (body.op === 'gig.close') patch.status = 'completed';
      if (body.op === 'gig.open') patch.status = 'open';
      if (body.op === 'gig.boost') patch.boostedUntil = Date.now() + 3 * 86400000;
      await upsertDoc('gigs', body.id, patch);
      res.status(200).json({ ok: true });
      return;
    }
    if (body.op === 'learn.approve' || body.op === 'learn.reject') {
      const { createEnrollment } = await import('../lib/portal-data.js');
      const order = await aw(`/databases/${DB}/collections/learn_orders/documents/${body.id}`);
      if (body.op === 'learn.reject') {
        await upsertDoc('learn_orders', order.$id, { status: 'REJECTED' });
        res.status(200).json({ ok: true });
        return;
      }
      const codes = String(order.courseCodes || '').split(',').map((item) => item.trim()).filter(Boolean);
      for (const code of codes) {
        await createEnrollment({ userId: order.userEmail, email: order.userEmail }, code);
      }
      await upsertDoc('learn_orders', order.$id, { status: 'APPROVED' });
      res.status(200).json({ ok: true });
      return;
    }
    if (body.op === 'report.close') {
      await upsertDoc('gig_reports', body.id, { status: 'closed' });
      res.status(200).json({ ok: true });
      return;
    }
    if (body.op === 'trust.warn' || body.op === 'trust.suspend') {
      const entitlement = await getEntitlement(body.userId);
      await upsertDoc('member_entitlements', entitlement.$id, {
        warningCount: Number(entitlement.warningCount || 0) + 1,
        trustScore: Math.max(0, Number(entitlement.trustScore || 70) - (body.op === 'trust.suspend' ? 30 : 10)),
        suspended: body.op === 'trust.suspend' ? true : Boolean(entitlement.suspended),
        updatedAt: Date.now(),
      });
      res.status(200).json({ ok: true });
      return;
    }
    fail(res, 400, 'Unknown admin action');
  } catch (error) {
    fail(res, 500, 'Admin platform request failed');
  }
}
