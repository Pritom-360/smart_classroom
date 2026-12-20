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
import studyPlan from '../server/routes/study-plan.js';
import dailyDigest from '../server/routes/daily-digest.js';
import adminOverview from '../server/routes/admin-overview.js';
import adminResources from '../server/routes/admin-resources.js';
import adminUsers from '../server/routes/admin-users.js';
import league from '../server/routes/league.js';
import leagueMatch from '../server/routes/league-match.js';
import onboarding from '../server/routes/onboarding.js';
import adminLeague from '../server/routes/admin-league.js';
import leaderboard from '../server/routes/leaderboard.js';
import search from '../server/routes/search.js';
import quickRegister from '../server/routes/quick-register.js';
import gigs from '../server/routes/gigs.js';
import billing from '../server/routes/billing.js';
import verify from '../server/routes/verify.js';
import adminPlatform from '../server/routes/admin-platform.js';
import reminders from '../server/routes/reminders.js';
import adminMail from '../server/routes/admin-mail.js';
import adminSearch from '../server/routes/admin-search.js';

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
  'study-plan': studyPlan,
  'daily-digest': dailyDigest,
  'cron/daily-digest': dailyDigest,
  'cron/reminders': reminders,
  reminders,
  'admin-mail': adminMail,
  'admin-overview': adminOverview,
  'admin-search': adminSearch,
  'admin-resources': adminResources,
  'admin-users': adminUsers,
  league,
  'league-match': leagueMatch,
  onboarding,
  'admin-league': adminLeague,
  leaderboard,
  search,
  'quick-register': quickRegister,
  gigs,
  billing,
  verify,
  'admin-platform': adminPlatform,
};

function pathnameOf(req) {
  const candidates = [req.url, req.headers?.['x-forwarded-uri'], req.headers?.['x-invoke-path'], req.headers?.['x-matched-path']];
  for (const raw of candidates) {
    if (!raw) continue;
    try {
      return new URL(String(raw), 'https://www.catalyst-smart-classroom.me').pathname;
    } catch {
      const path = String(raw).split('?')[0];
      if (path.startsWith('/')) return path;
    }
  }
  return '/';
}

function routeKey(req) {
  const pathname = pathnameOf(req);
  if (
    pathname === '/sitemap.xml' ||
    pathname === '/robots.txt' ||
    pathname === '/s' ||
    pathname === '/s/' ||
    pathname.startsWith('/s/') ||
    pathname === '/gigs' ||
    pathname.startsWith('/gigs/') ||
    pathname === '/microjobs' ||
    pathname.startsWith('/microjobs/') ||
    pathname.startsWith('/u/')
  ) {
    return 'catalog';
  }
  const keys = [];
  keys.push(pathname.replace(/^\/api\/?/, '').replace(/^\//, ''));
  const raw = req.query && req.query.path;
  if (Array.isArray(raw)) keys.push(raw.join('/'));
  else if (raw) keys.push(String(raw));
  if (req.query?.view || req.query?.kind || pathname === '/api/catalog') keys.push('catalog');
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
