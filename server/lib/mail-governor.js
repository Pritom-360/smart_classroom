import { aw, DB } from './guard.js';

const COL = 'mail_quota_daily';
const RESERVED_CRITICAL = 35;
const EVENT_CAP = 20;
const RETENTION_CAP = 35;
const RETENTION_CEILING = 63;

function dhakaDateKey(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

async function settings() {
  const defaults = {
    ceiling: 98,
    digestEnabled: false,
    profileNudgeEnabled: false,
  };
  try {
    const doc = await aw(`/databases/${DB}/collections/mentor_settings/documents/default`);
    return {
      ceiling: Math.min(98, Math.max(40, Number(doc.mailDailyCeiling || defaults.ceiling))),
      digestEnabled: Boolean(doc.digestEnabled),
      profileNudgeEnabled: Boolean(doc.profileNudgeEnabled),
      workshopReminderEnabled: Boolean(doc.workshopReminderEnabled),
      competitionReminderEnabled: Boolean(doc.competitionReminderEnabled),
    };
  } catch {
    return defaults;
  }
}

function emptyLedger(dateKey) {
  return {
    dateKey,
    criticalSent: 0,
    eventSent: 0,
    retentionSent: 0,
    broadcastSent: 0,
    totalSent: 0,
    updatedAt: Date.now(),
  };
}

export async function readMailBudget() {
  const dateKey = dhakaDateKey();
  const cfg = await settings();
  let ledger = emptyLedger(dateKey);
  try {
    ledger = { ...ledger, ...(await aw(`/databases/${DB}/collections/${COL}/documents/${dateKey}`)) };
  } catch {
    /* first send of the day, or collection not provisioned yet */
  }
  const remaining = Math.max(0, cfg.ceiling - Number(ledger.totalSent || 0));
  const otpReserve = Math.max(0, RESERVED_CRITICAL - Number(ledger.criticalSent || 0));
  return {
    dateKey,
    ceiling: cfg.ceiling,
    criticalSent: Number(ledger.criticalSent || 0),
    eventSent: Number(ledger.eventSent || 0),
    retentionSent: Number(ledger.retentionSent || 0),
    broadcastSent: Number(ledger.broadcastSent || 0),
    totalSent: Number(ledger.totalSent || 0),
    remaining,
    otpReserve,
    digestEnabled: cfg.digestEnabled,
    profileNudgeEnabled: cfg.profileNudgeEnabled,
    workshopReminderEnabled: cfg.workshopReminderEnabled,
    competitionReminderEnabled: cfg.competitionReminderEnabled,
  };
}

function tierField(tier) {
  if (tier === 'EVENT') return 'eventSent';
  if (tier === 'RETENTION') return 'retentionSent';
  if (tier === 'BROADCAST') return 'broadcastSent';
  return 'criticalSent';
}

export function mailGate(budget, tier) {
  return allowed(budget, tier);
}

function allowed(budget, tier) {
  if (budget.totalSent >= budget.ceiling) return { ok: false, reason: 'Daily mail ceiling reached' };
  if (tier === 'CRITICAL') return { ok: true };
  const nonReservedLeft = budget.ceiling - RESERVED_CRITICAL - (budget.totalSent - budget.criticalSent);
  if (nonReservedLeft <= 0 && budget.criticalSent < RESERVED_CRITICAL) {
    return { ok: false, reason: 'Remaining mail is reserved for sign-in codes' };
  }
  if (tier === 'EVENT') {
    if (budget.eventSent >= EVENT_CAP) return { ok: false, reason: 'Event mail cap reached' };
    return { ok: true };
  }
  if (tier === 'RETENTION') {
    if (budget.totalSent >= RETENTION_CEILING) return { ok: false, reason: 'Retention mail paused so sign-in codes stay available' };
    if (budget.retentionSent >= RETENTION_CAP) return { ok: false, reason: 'Retention mail cap reached' };
    return { ok: true };
  }
  if (tier === 'BROADCAST') {
    const room = Math.max(0, budget.ceiling - RESERVED_CRITICAL - budget.broadcastSent - budget.eventSent - budget.retentionSent);
    if (room <= 0) return { ok: false, reason: 'No broadcast capacity left today' };
    return { ok: true, room };
  }
  return { ok: true };
}

async function writeLedger(budget, tier) {
  const field = tierField(tier);
  const data = {
    dateKey: budget.dateKey,
    criticalSent: budget.criticalSent + (field === 'criticalSent' ? 1 : 0),
    eventSent: budget.eventSent + (field === 'eventSent' ? 1 : 0),
    retentionSent: budget.retentionSent + (field === 'retentionSent' ? 1 : 0),
    broadcastSent: budget.broadcastSent + (field === 'broadcastSent' ? 1 : 0),
    totalSent: budget.totalSent + 1,
    updatedAt: Date.now(),
  };
  try {
    await aw(`/databases/${DB}/collections/${COL}/documents/${budget.dateKey}`, {
      method: 'PATCH',
      body: { data },
    });
  } catch {
    try {
      await aw(`/databases/${DB}/collections/${COL}/documents`, {
        method: 'POST',
        body: {
          documentId: budget.dateKey,
          data,
          permissions: ['read("label:admin")', 'update("label:admin")', 'delete("label:admin")'],
        },
      });
    } catch {
      /* ledger is best-effort; the send already happened */
    }
  }
}

export async function sendGovernedMail({ to, subject, html, tier = 'CRITICAL', replyTo, bcc }) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM || 'SRLeague <hello@catalyst-smart-classroom.me>';
  if (!key || !to) return { ok: false, deferred: false, reason: 'Email is not configured' };

  let budget = null;
  try {
    budget = await readMailBudget();
    const gate = allowed(budget, tier);
    if (!gate.ok) {
      if (tier === 'CRITICAL') {
        /* OTP and other critical mail still send; the ceiling is a soft guard for lower tiers */
      } else {
        return { ok: false, deferred: true, reason: gate.reason, budget };
      }
    }
  } catch {
    if (tier !== 'CRITICAL') return { ok: false, deferred: true, reason: 'Mail budget unavailable' };
  }

  const payload = { from, to: Array.isArray(to) ? to : [to], subject, html };
  if (replyTo) payload.reply_to = replyTo;
  if (bcc) payload.bcc = Array.isArray(bcc) ? bcc : [bcc];
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) return { ok: false, deferred: false, reason: 'Could not send email', budget };
  if (budget) await writeLedger(budget, tier);
  return { ok: true, deferred: false, budget };
}

export async function broadcastRoom() {
  const budget = await readMailBudget();
  const gate = allowed(budget, 'BROADCAST');
  return { ...budget, broadcastRoom: gate.ok ? Math.max(0, budget.ceiling - RESERVED_CRITICAL - budget.broadcastSent) : 0, reason: gate.reason || '' };
}
