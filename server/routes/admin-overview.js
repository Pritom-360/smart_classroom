import { fail, requireAdmin, q } from '../lib/guard.js';
import { aw, DB } from '../lib/guard.js';
import { guardRequest } from '../lib/shield.js';
import { usageToday } from '../lib/ai-budget.js';
import { readMailBudget } from '../lib/mail-governor.js';

async function count(collection, queries = []) {
  try {
    const page = await aw(
      `/databases/${DB}/collections/${collection}/documents?` +
        [`queries[]=${q({ method: 'limit', values: [1] })}`, ...queries.map((query) => `queries[]=${q(query)}`)].join('&')
    );
    return Number(page.total || 0);
  } catch {
    return 0;
  }
}

async function mailToday() {
  try {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const page = await aw(
      `/databases/${DB}/collections/mail_logs/documents?queries[]=${q({ method: 'limit', values: [100] })}&queries[]=${q({ method: 'orderDesc', attribute: '$createdAt' })}`
    );
    return (page.documents || []).filter((doc) => Date.parse(doc.$createdAt) >= start.getTime() && doc.status === 'sent').length;
  } catch {
    return 0;
  }
}

export default async function handler(req, res) {
  if (!(await guardRequest(req, res))) return;
  const admin = await requireAdmin(req);
  if (!admin.ok) {
    fail(res, admin.status, admin.error);
    return;
  }
  if (req.method !== 'GET') {
    fail(res, 405, 'Method not allowed');
    return;
  }
  const [users, plans, courses, enrollments, orders, proposals, ai] = await Promise.all([
    count('profiles'),
    count('study_plans'),
    count('learn_courses'),
    count('learn_enrollments'),
    count('learn_orders', [{ method: 'equal', attribute: 'status', values: ['PENDING'] }]),
    count('contribution_requests', [{ method: 'equal', attribute: 'status', values: ['pending'] }]),
    usageToday('global'),
  ]);
  const billingOrders = await count('billing_orders', [{ method: 'equal', attribute: 'status', values: ['PENDING'] }]);
  const approvedBilling = await aw(
    `/databases/${DB}/collections/billing_orders/documents?queries[]=${q({ method: 'equal', attribute: 'status', values: ['APPROVED'] })}&queries[]=${q({ method: 'limit', values: [100] })}`
  ).catch(() => ({ documents: [] }));
  const revenueApproved = (approvedBilling.documents || []).reduce((sum, row) => sum + Number(row.amount || 0), 0);
  res.status(200).json({
    users,
    plans,
    courses,
    enrollments,
    pendingOrders: orders,
    pendingProposals: proposals,
    pendingBilling: billingOrders,
    revenueApproved,
    aiCallsToday: ai.calls,
    emailsSentToday: await mailToday(),
    mailBudget: await readMailBudget(),
  });
}
