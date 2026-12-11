export default async ({ req, res, log }) => {
  log('Use Vercel /api/mail-send — this stub is reserved for Appwrite deploy.');
  return res.json({ ok: true, hint: 'Configure Vercel serverless mail-send' });
};
