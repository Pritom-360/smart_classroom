/**
 * Appwrite Function mirror of /api/mail-otp (deploy optionally).
 * Prefer Vercel /api/mail-otp for this project's hosting.
 */
export default async ({ req, res, log, error }) => {
  log('Use Vercel /api/mail-otp — this stub is reserved for Appwrite deploy.');
  return res.json({ ok: true, hint: 'Configure Vercel serverless mail-otp' });
};
