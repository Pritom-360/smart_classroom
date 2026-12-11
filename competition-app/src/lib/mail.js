import { account } from './appwrite';

async function adminHeaders() {
  const { jwt } = await account.createJWT();
  return {
    Authorization: `Bearer ${jwt}`,
    'Content-Type': 'application/json',
  };
}

export async function sendOtpEmail(email, fullName, purpose = 'signup') {
  const res = await fetch('/api/mail-otp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, fullName, purpose, action: 'send' }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Failed to send OTP');
  return data;
}

export async function verifyOtpEmail(email, code, purpose = 'signup') {
  const res = await fetch('/api/mail-otp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, code, purpose, action: 'verify' }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) {
    throw new Error(data.message || data.error || 'Invalid OTP');
  }
  return data;
}

export async function sendAdminMail(payload) {
  const res = await fetch('/api/mail-send', {
    method: 'POST',
    headers: await adminHeaders(),
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Mail send failed');
  return data;
}
