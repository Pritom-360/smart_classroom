import { fail, requireUser, rateLimit } from '../lib/guard.js';
import { aw, DB } from '../lib/guard.js';
import { guardRequest } from '../lib/shield.js';
import { findOne, listAll } from '../lib/league.js';
import {
  GIG_CATEGORIES,
  clip,
  consumeProposal,
  getEntitlement,
  identityFor,
  integrityCheck,
  notifyMatches,
  publicTrust,
  saveGigImage,
  tags,
} from '../lib/platform.js';
import { notifyOne, upsertDoc } from '../lib/portal-data.js';
import { publicError, safeHttpUrl } from '../lib/safe.js';
import { gigSlug } from '../lib/seo-pages.js';

async function trustMap() {
  const rows = await listAll('member_entitlements').catch(() => []);
  return new Map(rows.map((row) => [row.userId, publicTrust(row)]));
}

function publicGig(doc, trust) {
  return {
    id: doc.$id,
    slug: gigSlug(doc),
    posterId: doc.posterId,
    posterName: doc.posterName,
    title: doc.title,
    category: doc.category,
    scope: doc.scope,
    budgetType: doc.budgetType,
    budget: Number(doc.budget || 0),
    deadline: doc.deadline || '',
    urgency: doc.urgency,
    skills: tags(doc.skills),
    referenceUrl: safeHttpUrl(doc.referenceUrl, 500),
    status: doc.status,
    boosted: Number(doc.boostedUntil || 0) > Date.now(),
    applicantCount: Number(doc.applicantCount || 0),
    hiredUserId: doc.hiredUserId || '',
    createdAt: doc.createdAt,
    posterTrust: trust.get(doc.posterId) || publicTrust(null),
  };
}

export default async function handler(req, res) {
  if (!(await guardRequest(req, res))) return;
  try {
    const view = String(req.query?.view || req.body?.view || '');
    const trusts = await trustMap();

    if (req.method === 'GET' && (!view || view === 'list')) {
      const category = String(req.query?.category || '');
      const urgency = String(req.query?.urgency || '');
      const skill = String(req.query?.skill || '').toLowerCase();
      const sort = String(req.query?.sort || 'new');
      let gigs = (await listAll('gigs').catch(() => [])).filter((doc) => doc.status === 'open' || doc.status === 'hired');
      if (category) gigs = gigs.filter((doc) => doc.category === category);
      if (urgency) gigs = gigs.filter((doc) => doc.urgency === urgency);
      if (skill) gigs = gigs.filter((doc) => String(doc.skills || '').toLowerCase().includes(skill));
      gigs.sort((a, b) => {
        const boost = Number(b.boostedUntil || 0) - Number(a.boostedUntil || 0);
        if (boost) return boost > 0 ? 1 : -1;
        if (sort === 'budget') return Number(b.budget || 0) - Number(a.budget || 0);
        if (sort === 'deadline') return String(a.deadline || '').localeCompare(String(b.deadline || ''));
        return Number(b.createdAt || 0) - Number(a.createdAt || 0);
      });
      res.status(200).json({ categories: GIG_CATEGORIES, gigs: gigs.map((doc) => publicGig(doc, trusts)) });
      return;
    }

    if (req.method === 'GET' && view === 'detail') {
      const gig = await aw(`/databases/${DB}/collections/gigs/documents/${req.query.id}`).catch(() => null);
      if (!gig) {
        fail(res, 404, 'Gig not found');
        return;
      }
      const viewer = await requireUser(req);
      const rows = (await listAll('gig_applications').catch(() => [])).filter((row) => row.gigId === gig.$id);
      const applications = rows
        .filter((row) => viewer.ok && (gig.posterId === viewer.userId || row.userId === viewer.userId))
        .map((row) => ({
          id: row.$id,
          userId: row.userId,
          displayName: row.displayName,
          pitch: row.pitch,
          turnaround: row.turnaround,
          portfolioUrl: safeHttpUrl(row.portfolioUrl, 500),
          status: row.status,
          trust: trusts.get(row.userId) || publicTrust(null),
        }))
        .sort((a, b) => Number(b.trust.pro) - Number(a.trust.pro) || Number(b.trust.verifiedStudent) - Number(a.trust.verifiedStudent) || b.trust.trustScore - a.trust.trustScore);
      res.status(200).json({ gig: publicGig(gig, trusts), applications, applicantCount: rows.length });
      return;
    }

    const user = await requireUser(req);
    if (!user.ok) {
      fail(res, user.status, user.error);
      return;
    }
    if (!rateLimit(`gigs:${user.userId}`, 40, 10 * 60 * 1000)) {
      fail(res, 429, 'Too many requests');
      return;
    }
    const body = req.body || {};
    const entitlement = await getEntitlement(user.userId);
    if (entitlement.suspended && body.op !== 'report') {
      fail(res, 403, 'This account is paused from Gigs.');
      return;
    }

    if (req.method === 'GET' && view === 'mine') {
      const gigs = (await listAll('gigs').catch(() => [])).filter((doc) => doc.posterId === user.userId);
      const applications = (await listAll('gig_applications').catch(() => [])).filter((row) => row.userId === user.userId);
      res.status(200).json({
        posted: gigs.map((doc) => publicGig(doc, trusts)),
        applications,
        entitlement: {
          ...publicTrust(entitlement),
          freeUsed: entitlement.freeUsed,
          paidCredits: entitlement.paidCredits,
          proCredits: entitlement.proCredits,
        },
      });
      return;
    }

    if (req.method === 'GET' && view === 'thread') {
      const gig = await aw(`/databases/${DB}/collections/gigs/documents/${req.query.id}`).catch(() => null);
      if (!gig) {
        fail(res, 404, 'Gig not found');
        return;
      }
      const apps = (await listAll('gig_applications').catch(() => [])).filter((row) => row.gigId === gig.$id);
      const allowed = gig.posterId === user.userId || apps.some((row) => row.userId === user.userId);
      if (!allowed) {
        fail(res, 403, 'Join this gig workspace after applying or posting.');
        return;
      }
      const messages = (await listAll('gig_messages').catch(() => []))
        .filter((row) => row.gigId === gig.$id)
        .filter((row) => gig.posterId === user.userId || gig.hiredUserId === user.userId || row.userId === user.userId || row.userId === gig.posterId || (gig.hiredUserId && row.userId === gig.hiredUserId))
        .sort((a, b) => Number(a.createdAt || 0) - Number(b.createdAt || 0))
        .map((row) => ({ ...row, linkUrl: safeHttpUrl(row.linkUrl, 500), imageUrl: safeHttpUrl(row.imageUrl, 1000) }));
      res.status(200).json({ messages });
      return;
    }

    if (req.method !== 'POST') {
      fail(res, 405, 'Method not allowed');
      return;
    }

    if (body.op === 'create') {
      const title = clip(body.title, 140);
      const scope = clip(body.scope, 2000);
      const category = GIG_CATEGORIES.includes(body.category) ? body.category : '';
      if (!title || !scope || !category) {
        fail(res, 400, 'Title, category, and scope are required');
        return;
      }
      const check = integrityCheck(`${title} ${scope} ${body.skills || ''}`);
      if (!check.ok) {
        fail(res, 400, check.error);
        return;
      }
      const identity = await identityFor(user);
      const created = await upsertDoc('gigs', '', {
        posterId: user.userId,
        posterName: identity.name || 'Student',
        title,
        category,
        scope,
        budgetType: body.budgetType === 'hourly' ? 'hourly' : 'fixed',
        budget: Math.max(0, Number(body.budget || 0)),
        deadline: clip(body.deadline, 40),
        urgency: ['normal', 'soon', 'urgent'].includes(body.urgency) ? body.urgency : 'normal',
        skills: tags(body.skills).join(', '),
        referenceUrl: safeHttpUrl(body.referenceUrl, 500),
        status: 'open',
        boostedUntil: 0,
        applicantCount: 0,
        hiredUserId: '',
        createdAt: Date.now(),
      });
      const matched = await notifyMatches(created);
      res.status(200).json({ ok: true, id: created.$id, warning: check.warning, matched });
      return;
    }

    if (body.op === 'apply') {
      const gig = await aw(`/databases/${DB}/collections/gigs/documents/${body.gigId}`).catch(() => null);
      if (!gig || gig.status !== 'open') {
        fail(res, 404, 'This gig is not open');
        return;
      }
      if (gig.posterId === user.userId) {
        fail(res, 400, 'You cannot apply to your own gig');
        return;
      }
      const existing = (await listAll('gig_applications').catch(() => [])).find((row) => row.gigId === gig.$id && row.userId === user.userId);
      if (existing) {
        res.status(200).json({ ok: true, already: true });
        return;
      }
      await consumeProposal(user.userId);
      const identity = await identityFor(user);
      await upsertDoc('gig_applications', '', {
        gigId: gig.$id,
        userId: user.userId,
        displayName: identity.name || 'Student',
        pitch: clip(body.pitch, 600) || `I can help with ${gig.title}.`,
        turnaround: clip(body.turnaround, 80) || '3 days',
        portfolioUrl: safeHttpUrl(body.portfolioUrl || identity.cvUrl, 500),
        status: 'pending',
        createdAt: Date.now(),
      });
      await upsertDoc('gigs', gig.$id, { applicantCount: Number(gig.applicantCount || 0) + 1 });
      const poster = await findOne('profiles', 'userId', gig.posterId).catch(() => null);
      if (poster?.email) await notifyOne(poster.email, `${identity.name || 'A student'} applied to ${gig.title}`, `/gigs/${gig.$id}`);
      res.status(200).json({ ok: true });
      return;
    }

    if (body.op === 'hire') {
      const gig = await aw(`/databases/${DB}/collections/gigs/documents/${body.gigId}`).catch(() => null);
      if (!gig || gig.posterId !== user.userId) {
        fail(res, 403, 'Only the gig poster can hire');
        return;
      }
      const application = (await listAll('gig_applications').catch(() => [])).find((row) => row.$id === body.applicationId && row.gigId === gig.$id);
      if (!application) {
        fail(res, 404, 'Application not found');
        return;
      }
      await upsertDoc('gigs', gig.$id, { status: 'hired', hiredUserId: application.userId });
      await upsertDoc('gig_applications', application.$id, { status: 'hired' });
      const hired = await findOne('profiles', 'userId', application.userId).catch(() => null);
      if (hired?.email) await notifyOne(hired.email, `You were hired for ${gig.title}`, `/gigs/${gig.$id}`);
      res.status(200).json({ ok: true });
      return;
    }

    if (body.op === 'message') {
      const gig = await aw(`/databases/${DB}/collections/gigs/documents/${body.gigId}`).catch(() => null);
      if (!gig) {
        fail(res, 404, 'Gig not found');
        return;
      }
      const apps = (await listAll('gig_applications').catch(() => [])).filter((row) => row.gigId === gig.$id);
      if (gig.posterId !== user.userId && !apps.some((row) => row.userId === user.userId)) {
        fail(res, 403, 'Join this workspace first');
        return;
      }
      const imageUrl = body.image ? await saveGigImage(body.image) : '';
      const identity = await identityFor(user);
      await upsertDoc('gig_messages', '', {
        gigId: gig.$id,
        userId: user.userId,
        displayName: identity.name || 'Student',
        body: clip(body.body, 800),
        linkUrl: safeHttpUrl(body.linkUrl, 500),
        imageUrl,
        createdAt: Date.now(),
      });
      res.status(200).json({ ok: true });
      return;
    }

    if (body.op === 'complete') {
      const gig = await aw(`/databases/${DB}/collections/gigs/documents/${body.gigId}`).catch(() => null);
      if (!gig || (gig.posterId !== user.userId && gig.hiredUserId !== user.userId)) {
        fail(res, 403, 'Only the client or hired student can complete this gig');
        return;
      }
      if (gig.status !== 'hired') {
        fail(res, 400, 'Only a hired gig can be completed');
        return;
      }
      await upsertDoc('gigs', gig.$id, { status: 'completed' });
      if (gig.hiredUserId) {
        const worker = await getEntitlement(gig.hiredUserId);
        const onTime = !gig.deadline || Date.now() <= Date.parse(gig.deadline) + 86400000;
        await upsertDoc('member_entitlements', worker.$id, {
          gigsCompleted: Number(worker.gigsCompleted || 0) + 1,
          gigsOnTime: Number(worker.gigsOnTime || 0) + (onTime ? 1 : 0),
          trustScore: Math.min(100, Number(worker.trustScore || 70) + 2),
          updatedAt: Date.now(),
        });
      }
      res.status(200).json({ ok: true });
      return;
    }

    if (body.op === 'review') {
      const gig = await aw(`/databases/${DB}/collections/gigs/documents/${body.gigId}`).catch(() => null);
      if (!gig || gig.status !== 'completed') {
        fail(res, 400, 'Reviews open after the gig is completed');
        return;
      }
      const toUserId = user.userId === gig.posterId ? gig.hiredUserId : gig.posterId;
      if (!toUserId || (user.userId !== gig.posterId && user.userId !== gig.hiredUserId)) {
        fail(res, 403, 'Only the client and hired student can review');
        return;
      }
      const stars = Math.min(5, Math.max(1, Number(body.stars || 0)));
      const existing = (await listAll('gig_reviews').catch(() => [])).find((row) => row.gigId === gig.$id && row.fromUserId === user.userId);
      if (existing) {
        fail(res, 400, 'You already reviewed this gig');
        return;
      }
      await upsertDoc('gig_reviews', '', {
        gigId: gig.$id,
        fromUserId: user.userId,
        toUserId,
        stars,
        body: clip(body.body, 400),
        createdAt: Date.now(),
      });
      const target = await getEntitlement(toUserId);
      await upsertDoc('member_entitlements', target.$id, {
        ratingSum: Number(target.ratingSum || 0) + stars,
        ratingCount: Number(target.ratingCount || 0) + 1,
        updatedAt: Date.now(),
      });
      res.status(200).json({ ok: true });
      return;
    }

    if (body.op === 'report') {
      await upsertDoc('gig_reports', '', {
        reporterId: user.userId,
        targetType: clip(body.targetType, 24) || 'gig',
        targetId: clip(body.targetId, 64),
        reason: clip(body.reason, 300),
        status: 'open',
        createdAt: Date.now(),
      });
      res.status(200).json({ ok: true });
      return;
    }

    fail(res, 400, 'Unknown gig action');
  } catch (error) {
    const safe = publicError(error, 'Gig request failed');
    fail(res, safe.status, safe.error);
  }
}
