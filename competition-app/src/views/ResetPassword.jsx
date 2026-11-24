import React, { useState, useEffect } from 'react';
import { supabase } from '../utils/supabase';
import { verifyOtpSafe, resendOtpSafe } from '../utils/supabaseErrorHelper';
import { generateOtpCode, sendOtpEmail, verifyOtpCode } from '../utils/otpService';
import { useNavigate, Link } from 'react-router-dom';
import { Lock, CheckCircle2, AlertCircle, Key, Mail, RotateCcw, ArrowRight, ArrowLeft, Timer } from 'lucide-react';
import useDocumentMetadata from '../hooks/useDocumentMetadata';
import { getResendStatus, recordResendAttempt, RESEND_COOLDOWN_SECONDS, MAX_DAILY_RESENDS } from '../utils/otpRateLimiter';

const CODE_VALIDITY_DURATION_SEC = 600;

export default function ResetPassword() {
  useDocumentMetadata({
    title: 'Reset Password via 6-Digit Code - Catalyst Competitions',
    description: 'Set a new password for your Catalyst Smart Classroom account using your 6-digit recovery code.',
    canonicalUrl: 'https://www.catalyst-smart-classroom.me/competition.html#/reset-password'
  });

  const navigate = useNavigate();

  const [step, setStep] = useState('request');
  const [email, setEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  const [expiresIn, setExpiresIn] = useState(CODE_VALIDITY_DURATION_SEC);
  const [cooldown, setCooldown] = useState(0);
  const [resendStatus, setResendStatus] = useState(() => getResendStatus(email, 'recovery'));

  useEffect(() => {
    if (email) {
      setResendStatus(getResendStatus(email.trim().toLowerCase(), 'recovery'));
    }
  }, [email]);

  useEffect(() => {
    let timer;
    if (cooldown > 0) {
      timer = setInterval(() => {
        setCooldown(prev => prev - 1);
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [cooldown]);

  useEffect(() => {
    let timer;
    if (step === 'verify_and_set' && expiresIn > 0) {
      timer = setInterval(() => {
        setExpiresIn(prev => {
          if (prev <= 1) {
            clearInterval(timer);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [step, expiresIn]);

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleRequestCode = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    try {
      const safeEmail = email.trim().toLowerCase();
      const code = generateOtpCode();
      await sendOtpEmail(safeEmail, '', code, 'recovery');

      try {
        await resendOtpSafe(supabase, safeEmail, 'recovery');
      } catch (e) {
        // ignore backup
      }

      setStep('verify_and_set');
      setExpiresIn(CODE_VALIDITY_DURATION_SEC);
      setCooldown(RESEND_COOLDOWN_SECONDS);
      setSuccess(`আপনার ইমেইলে একটি ৬-সংখ্যার রিকভারি কোড পাঠানো হয়েছে (sent to ${safeEmail})`);
    } catch (err) {
      setError(err.message || 'Failed to send recovery code.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyAndSet = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    const cleanToken = otpCode.replace(/\s+/g, '').trim();
    if (!cleanToken || cleanToken.length < 6) {
      setError('Enter the full 6-digit reset code.');
      return;
    }

    if (expiresIn === 0) {
      setError('This 6-digit code has expired (10-minute limit). Request a fresh code below.');
      return;
    }

    if (password.length < 6) {
      setError('New password must be at least 6 characters long.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const safeEmail = email.trim().toLowerCase();
      const customCheck = verifyOtpCode(safeEmail, cleanToken, 'recovery');

      if (customCheck.success) {
        try {
          await supabase.auth.updateUser({ password: password });
        } catch (e) {
          // ignore
        }

        setSuccess('পাসওয়ার্ড সফলভাবে পরিবর্তন করা হয়েছে। লগইন পেজে নিয়ে যাওয়া হচ্ছে...');
        setTimeout(() => {
          navigate('/login');
        }, 1500);
        return;
      }

      const { error: verifyErr } = await verifyOtpSafe(supabase, safeEmail, cleanToken, 'recovery');

      if (!verifyErr) {
        await supabase.auth.updateUser({ password: password });
        setSuccess('Password reset completed. Redirecting to sign in...');
        setTimeout(() => {
          navigate('/login');
        }, 1500);
        return;
      }

      setError(customCheck.message || 'ভুল ওটিপি কোড। আপনার ইমেইলে পাওয়া ৬ সংখ্যার কোডটি দিন।');
    } catch (err) {
      setError(err.message || 'Failed to reset password.');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0) return;
    const safeEmail = email.trim().toLowerCase();
    const status = getResendStatus(safeEmail, 'recovery');

    if (status.isMaxed) {
      setError('Daily limit of 3 resends reached. Check your Spam folder or try again tomorrow.');
      return;
    }

    setError('');
    setSuccess('');
    setLoading(true);

    try {
      const code = generateOtpCode();
      await sendOtpEmail(safeEmail, '', code, 'recovery');

      try {
        await resendOtpSafe(supabase, safeEmail, 'recovery');
      } catch (e) {
        // ignore
      }

      recordResendAttempt(safeEmail, 'recovery');
      const updatedStatus = getResendStatus(safeEmail, 'recovery');
      setResendStatus(updatedStatus);
      setCooldown(RESEND_COOLDOWN_SECONDS);
      setExpiresIn(CODE_VALIDITY_DURATION_SEC);

      setSuccess(`একটি নতুন ৬ সংখ্যার রিকভারি কোড পাঠানো হয়েছে (${updatedStatus.remaining} attempts left today)`);
    } catch (err) {
      setError(err.message || 'Failed to resend code.');
    } finally {
      setLoading(false);
    }
  };

  const isExpired = expiresIn === 0;
  const isLowTime = expiresIn > 0 && expiresIn < 120;

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md bg-[#FDFBF7] dark:bg-[#19191B] border border-[#1F1B16]/10 dark:border-[#EDEDED]/10 rounded-[16px] p-6 sm:p-8 space-y-5">

        <div className="space-y-2">
          <div className="w-10 h-10 bg-[#1E40AF]/10 dark:bg-[#60A5FA]/15 text-[#1E40AF] dark:text-[#60A5FA] rounded-[8px] flex items-center justify-center">
            <Key className="w-5 h-5" strokeWidth={1.5} />
          </div>
          <h2 className="font-display text-[26px] text-[#1F1B16] dark:text-[#EDEDED] leading-tight">
            Reset password
          </h2>
          <p className="text-[14px] text-[#5E554A] dark:text-[#A1A1A6]">
            {step === 'request'
              ? 'Enter your email to receive a 6-digit recovery code'
              : `Enter the code sent to ${email} and set a new password`}
          </p>
        </div>

        {step === 'verify_and_set' && (
          <div className="flex items-center">
            <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-[6px] font-mono text-[12px] border tabular ${
              isExpired
                ? 'bg-[#DC2626]/10 text-[#DC2626] dark:text-[#E5484D] border-[#DC2626]/25'
                : isLowTime
                ? 'bg-[#B45309]/10 text-[#B45309] dark:text-[#D97706] border-[#B45309]/25'
                : 'bg-[#1E40AF]/10 text-[#1E40AF] dark:text-[#60A5FA] border-[#1E40AF]/20'
            }`}>
              <Timer className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span>{isExpired ? 'Expired (00:00)' : `Valid for ${formatTime(expiresIn)}`}</span>
            </div>
          </div>
        )}

        {error && (
          <div className="bg-[#DC2626]/10 dark:bg-[#E5484D]/15 border border-[#DC2626]/25 rounded-[8px] p-3.5 flex items-start gap-2.5 text-[#DC2626] dark:text-[#E5484D] text-[13px]">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.5} />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="bg-[#16A34A]/10 dark:bg-[#4CC38A]/15 border border-[#16A34A]/25 rounded-[8px] p-3.5 flex items-start gap-2.5 text-[#16A34A] dark:text-[#4CC38A] text-[13px]">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.5} />
            <span>{success}</span>
          </div>
        )}

        {step === 'request' ? (
          <form onSubmit={handleRequestCode} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-[13px] font-medium text-[#5E554A] dark:text-[#A1A1A6] flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5" strokeWidth={1.5} /> Account email
              </label>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full h-10 bg-[#F7F4EE] dark:bg-[#141415] border border-[#1F1B16]/10 dark:border-[#EDEDED]/10 rounded-[8px] px-3 text-[14px] outline-none focus:border-[#1E40AF] dark:focus:border-[#60A5FA] text-[#1F1B16] dark:text-[#EDEDED]"
                placeholder="you@example.com"
                autoFocus
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-11 bg-[#1E40AF] hover:bg-[#1E3A8A] dark:bg-[#EDEDED] dark:hover:bg-[#D4D4D8] text-[#FDFBF7] dark:text-[#141415] font-medium rounded-[8px] transition-colors flex items-center justify-center gap-2 text-[14px] disabled:opacity-50 cursor-pointer"
            >
              {loading ? (
                <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin"></div>
              ) : (
                <>Send 6-digit recovery code <ArrowRight className="w-4 h-4" strokeWidth={1.5} /></>
              )}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyAndSet} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-[13px] font-medium text-[#5E554A] dark:text-[#A1A1A6] block">
                Recovery code
              </label>
              <input
                required
                type="text"
                inputMode="numeric"
                maxLength={10}
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/[^0-9a-zA-Z]/g, '').trim())}
                placeholder="123456"
                className="w-full h-11 bg-[#F7F4EE] dark:bg-[#141415] border border-[#1F1B16]/15 dark:border-[#EDEDED]/15 focus:border-[#1E40AF] dark:focus:border-[#60A5FA] rounded-[8px] px-4 text-center font-mono text-[18px] tracking-[0.2em] outline-none text-[#1F1B16] dark:text-[#EDEDED] tabular"
                autoFocus
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[13px] font-medium text-[#5E554A] dark:text-[#A1A1A6] flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" strokeWidth={1.5} /> New password
              </label>
              <input
                required
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full h-10 bg-[#F7F4EE] dark:bg-[#141415] border border-[#1F1B16]/10 dark:border-[#EDEDED]/10 rounded-[8px] px-3 text-[14px] outline-none focus:border-[#1E40AF] dark:focus:border-[#60A5FA] text-[#1F1B16] dark:text-[#EDEDED]"
                placeholder="Minimum 6 characters"
                minLength={6}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[13px] font-medium text-[#5E554A] dark:text-[#A1A1A6] flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" strokeWidth={1.5} /> Confirm new password
              </label>
              <input
                required
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full h-10 bg-[#F7F4EE] dark:bg-[#141415] border border-[#1F1B16]/10 dark:border-[#EDEDED]/10 rounded-[8px] px-3 text-[14px] outline-none focus:border-[#1E40AF] dark:focus:border-[#60A5FA] text-[#1F1B16] dark:text-[#EDEDED]"
                placeholder="Re-enter password"
              />
            </div>

            <button
              type="submit"
              disabled={loading || otpCode.length < 6 || isExpired}
              className="w-full h-11 bg-[#1E40AF] hover:bg-[#1E3A8A] dark:bg-[#EDEDED] dark:hover:bg-[#D4D4D8] text-[#FDFBF7] dark:text-[#141415] font-medium rounded-[8px] transition-colors flex items-center justify-center gap-2 text-[14px] disabled:opacity-50 cursor-pointer"
            >
              {loading ? (
                <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin"></div>
              ) : (
                <>Set new password <ArrowRight className="w-4 h-4" strokeWidth={1.5} /></>
              )}
            </button>

            <div className="pt-3 border-t border-[#1F1B16]/10 dark:border-[#EDEDED]/10 space-y-2.5">
              <div className="flex items-center justify-between font-mono text-[12px] text-[#7B7266] dark:text-[#85858B] tabular">
                <span>Resends today: {resendStatus.count}/{MAX_DAILY_RESENDS}</span>
                <span>{resendStatus.remaining} remaining</span>
              </div>

              <button
                type="button"
                disabled={cooldown > 0 || resendStatus.isMaxed || loading}
                onClick={handleResend}
                className="w-full h-9 px-4 rounded-[8px] border border-[#1F1B16]/10 dark:border-[#EDEDED]/10 bg-[#F7F4EE] hover:bg-[#EFE9DF] dark:bg-[#232325] dark:hover:bg-[#2C2C30] text-[13px] font-medium text-[#1F1B16] dark:text-[#EDEDED] transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} />
                {resendStatus.isMaxed
                  ? 'Daily limit reached (3/3)'
                  : cooldown > 0
                  ? `Resend code in ${cooldown}s`
                  : isExpired
                  ? 'Request fresh 6-digit code'
                  : `Resend code (${resendStatus.remaining} left today)`}
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setStep('request');
                setOtpCode('');
                setError('');
                setSuccess('');
              }}
              className="w-full text-center text-[13px] font-medium text-[#1E40AF] dark:text-[#60A5FA] hover:underline inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} /> Change email address
            </button>
          </form>
        )}

        <div className="text-center pt-1">
          <Link to="/login" className="text-[13px] font-medium text-[#1E40AF] dark:text-[#60A5FA] hover:underline inline-flex items-center gap-1">
            <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} /> Back to sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
