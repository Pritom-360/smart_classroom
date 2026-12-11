import { sendOtpEmail, verifyOtpEmail } from '../lib/mail';

export const generateOtpCode = () =>
  Math.floor(100000 + Math.random() * 900000).toString();

/** @deprecated local storage OTP — kept for UI compatibility */
export const storeOtp = () => {};

export const verifyOtpCode = async (email, enteredCode, purpose = 'signup') => {
  try {
    await verifyOtpEmail(email, enteredCode, purpose);
    return { success: true };
  } catch (e) {
    return { success: false, message: e.message || 'Invalid OTP' };
  }
};

export const sendOtpEmailCompat = async (email, fullName, _code, purpose = 'signup') => {
  // Code is generated server-side now
  return sendOtpEmail(email, fullName || 'Student', purpose);
};

export { sendOtpEmailCompat as sendOtpEmail };
