import { fail, requireAdmin } from '../lib/guard.js';
import { guardRequest } from '../lib/shield.js';
import { listAll } from '../lib/league.js';

export default async function handler(req, res) {
  if (!(await guardRequest(req, res))) return;
  const admin = await requireAdmin(req);
  if (!admin.ok) {
    fail(res, admin.status, admin.error);
    return;
  }
  const q = String(req.query?.q || '').trim().toLowerCase();
  if (q.length < 2) {
    res.status(200).json({ results: [] });
    return;
  }
  const [profiles, members, learnOrders, billingOrders, courses, gigs] = await Promise.all([
    listAll('profiles').catch(() => []),
    listAll('member_profiles').catch(() => []),
    listAll('learn_orders').catch(() => []),
    listAll('billing_orders').catch(() => []),
    listAll('courses').catch(() => []),
    listAll('gigs').catch(() => []),
  ]);
  const results = [];
  profiles.forEach((row) => {
    if (`${row.fullName} ${row.email}`.toLowerCase().includes(q)) {
      results.push({ type: 'user', label: `${row.fullName || 'Student'} · ${row.email}`, href: `/admin/users?q=${encodeURIComponent(row.email || row.fullName || '')}` });
    }
  });
  members.forEach((row) => {
    if (`${row.displayName} ${row.university} ${row.slug}`.toLowerCase().includes(q) && !results.some((item) => item.href.includes(row.userId))) {
      results.push({ type: 'profile', label: row.displayName || row.userId, href: `/admin/users?q=${encodeURIComponent(row.displayName || '')}` });
    }
  });
  [...learnOrders, ...billingOrders].forEach((row) => {
    if (String(row.transactionId || '').toLowerCase().includes(q)) {
      results.push({ type: 'order', label: `TrxID ${row.transactionId}`, href: '/admin/revenue' });
    }
  });
  courses.forEach((row) => {
    if (`${row.courseCode} ${row.title}`.toLowerCase().includes(q)) {
      results.push({ type: 'course', label: `${row.courseCode} ${row.title}`, href: '/admin/courses' });
    }
  });
  gigs.forEach((row) => {
    if (String(row.title || '').toLowerCase().includes(q)) {
      results.push({ type: 'gig', label: row.title, href: '/admin/revenue?tab=gigs' });
    }
  });
  const sections = [
    ['command center', '/admin'],
    ['users', '/admin/users'],
    ['revenue', '/admin/revenue'],
    ['gigs', '/admin/revenue?tab=gigs'],
    ['notes', '/admin/courses'],
    ['learn', '/admin/portal'],
    ['competitions', '/admin/competitions'],
    ['communications', '/admin/comms'],
    ['seo', '/admin/ops?tab=seo'],
    ['security', '/admin/ops?tab=security'],
    ['settings', '/admin/settings'],
  ];
  sections.forEach(([label, href]) => {
    if (label.includes(q)) results.push({ type: 'section', label, href });
  });
  res.status(200).json({ results: results.slice(0, 12) });
}
