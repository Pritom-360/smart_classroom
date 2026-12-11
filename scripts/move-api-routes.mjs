import fs from 'fs';

const files = [
  ['api/learn-public.js', 'server/routes/learn-public.js'],
  ['api/learn-auth.js', 'server/routes/learn-auth.js'],
  ['api/mail-otp.js', 'server/routes/mail-otp.js'],
  ['api/mail-send.js', 'server/routes/mail-send.js'],
  ['api/mail-digest.js', 'server/routes/mail-digest.js'],
  ['api/reset-password.js', 'server/routes/reset-password.js'],
  ['api/stats.js', 'server/routes/stats.js'],
  ['api/notifications.js', 'server/routes/notifications.js'],
  ['api/announcements.js', 'server/routes/announcements.js'],
  ['api/workshops.js', 'server/routes/workshops.js'],
  ['api/mentor.js', 'server/routes/mentor.js'],
  ['api/personalize.js', 'server/routes/personalize.js'],
  ['api/seo.js', 'server/routes/seo.js'],
  ['api/admin-broadcast.js', 'server/routes/admin-broadcast.js'],
  ['api/admin-mentor.js', 'server/routes/admin-mentor.js'],
  ['api/admin-portal.js', 'server/routes/admin-portal.js'],
  ['api/admin-security.js', 'server/routes/admin-security.js'],
  ['api/cron/workshop-reminders.js', 'server/routes/workshop-reminders.js'],
];

fs.mkdirSync('server/routes', { recursive: true });
for (const [from, to] of files) {
  let text = fs.readFileSync(from, 'utf8');
  text = text.replaceAll("from './_lib/", "from '../../api/_lib/");
  text = text.replaceAll("import('./_lib/", "import('../../api/_lib/");
  text = text.replaceAll("from '../_lib/", "from '../../api/_lib/");
  text = text.replaceAll("from '../lib/", "from '../../lib/");
  fs.writeFileSync(to, text);
  fs.unlinkSync(from);
}
fs.rmSync('api/cron', { recursive: true, force: true });
console.log('moved', files.length);
