import { supabase } from './supabase';

export function parseSupabaseError(error) {
  const message = error?.message || String(error || 'Unknown error');
  if (/rate|429/i.test(message)) {
    return { code: 429, message: 'Too many attempts. Please wait and try again.' };
  }
  return { code: 400, message };
}

/** Supports legacy (supabase, email, token, type) and new (email, token, type) call styles */
export async function verifyOtpSafe(a, b, c, d) {
  const hasClient = a && typeof a === 'object' && a.auth;
  const email = hasClient ? b : a;
  const token = hasClient ? c : b;
  const type = (hasClient ? d : c) || 'signup';
  const purpose = type === 'recovery' ? 'recovery' : 'signup';
  const { data, error } = await supabase.auth.verifyOtp({
    email,
    token,
    type: purpose,
  });
  if (error) return { data: null, error, success: false };
  return { data, error: null, success: true };
}

export async function resendOtpSafe(a, b, c) {
  const hasClient = a && typeof a === 'object' && a.auth;
  const email = hasClient ? b : a;
  const type = (hasClient ? c : b) || 'signup';
  const { data, error } = await supabase.auth.resend({
    type: type === 'recovery' ? 'recovery' : 'signup',
    email,
  });
  if (error) {
    return { success: false, parsed: parseSupabaseError(error), error };
  }
  return { success: true, data, parsed: null };
}
