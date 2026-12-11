import learnPublic from '../server/routes/learn-public.js';
import learnAuth from '../server/routes/learn-auth.js';
import mailOtp from '../server/routes/mail-otp.js';
import mailSend from '../server/routes/mail-send.js';
import mailDigest from '../server/routes/mail-digest.js';
import resetPassword from '../server/routes/reset-password.js';
import stats from '../server/routes/stats.js';
import notifications from '../server/routes/notifications.js';
import announcements from '../server/routes/announcements.js';
import workshops from '../server/routes/workshops.js';
import mentor from '../server/routes/mentor.js';
import personalize from '../server/routes/personalize.js';
import seo from '../server/routes/seo.js';
import catalog from '../server/routes/catalog.js';
import contact from '../server/routes/contact.js';
import adminBroadcast from '../server/routes/admin-broadcast.js';
import adminMentor from '../server/routes/admin-mentor.js';
import adminPortal from '../server/routes/admin-portal.js';
import adminSecurity from '../server/routes/admin-security.js';
import workshopReminders from '../server/routes/workshop-reminders.js';

const routes = {
  'learn-public': learnPublic,
  'learn-auth': learnAuth,
  'mail-otp': mailOtp,
  'mail-send': mailSend,
  'mail-digest': mailDigest,
  'reset-password': resetPassword,
  stats,
  notifications,
  announcements,
  workshops,
  mentor,
  personalize,
  seo,
  catalog,
  contact,
  'admin-broadcast': adminBroadcast,
  'admin-mentor': adminMentor,
  'admin-portal': adminPortal,
  'admin-security': adminSecurity,
  'cron/workshop-reminders': workshopReminders,
};

function routeKey(req) {
  const keys = [];
  try {
    const pathname = new URL(req.url || '/', 'https://www.catalyst-smart-classroom.me').pathname;
    keys.push(pathname.replace(/^\/api\/?/, '').replace(/^\//, ''));
  } catch {
    keys.push(String(req.url || '').split('?')[0].replace(/^\/api\/?/, '').replace(/^\//, ''));
  }
  const raw = req.query && req.query.path;
  if (Array.isArray(raw)) keys.push(raw.join('/'));
  else if (raw) keys.push(String(raw));
  return keys.find((key) => routes[key]) || '';
}

export default function handler(req, res) {
  const route = routes[routeKey(req)];
  if (!route) {
    res.status(404).json({ error: 'Not found' });
    return;
  }
  return route(req, res);
}
