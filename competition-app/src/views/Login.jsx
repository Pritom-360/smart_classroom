import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate, Link } from 'react-router-dom';
import {
  Mail,
  Lock,
  LogIn,
  AlertCircle,
  CheckCircle2,
  ArrowLeft,
  Key,
  ShieldCheck,
  RotateCcw,
  ArrowRight,
  Timer
} from 'lucide-react';
import { supabase } from '../utils/supabase';
import { consumeReturn } from '../portal/returnTo';
import { verifyOtpSafe, resendOtpSafe, parseSupabaseError } from '../utils/supabaseErrorHelper';
import useDocumentMetadata from '../hooks/useDocumentMetadata';
import { getResendStatus, recordResendAttempt, RESEND_COOLDOWN_SECONDS, MAX_DAILY_RESENDS } from '../utils/otpRateLimiter';

const CODE_VALIDITY_DURATION_SEC = 600;

export default function Login() {
  useDocumentMetadata({
    title: 'Sign in to SRLeague',
    description: 'Sign in to SRLeague (SRL) for saved materials, contributions, competition badges, and certificates.',
    canonicalUrl: 'https://www.catalyst-smart-classroom.me/app/#/login'
  });

  const { signIn } = useAuth();
  const navigate = useNavigate();

  const [viewMode, setViewMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const [otpCode, setOtpCode] = useState('');
  const [otpEmail, setOtpEmail] = useState('');
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpError, setOtpError] = useState('');
  const [otpSuccess, setOtpSuccess] = useState('');

  const [expiresIn, setExpiresIn] = useState(CODE_VALIDITY_DURATION_SEC);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [cooldown, setCooldown] = useState(0);
  const [resendStatus, setResendStatus] = useState(() => getResendStatus(otpEmail || email, 'signup'));

  useEffect(() => {
    const targetEmail = otpEmail || email;
    if (targetEmail) {
      const type = viewMode.startsWith('forgot') ? 'recovery' : 'signup';
      setResendStatus(getResendStatus(targetEmail, type));
    }
  }, [otpEmail, email, viewMode]);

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
    if ((viewMode === 'unconfirmed_verify' || viewMode === 'forgot_verify') && expiresIn > 0) {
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
  }, [viewMode, expiresIn]);

  useEffect(() => {
    let pollInterval;
    const targetEmail = (otpEmail || email).toLowerCase().trim();
    if (viewMode === 'unconfirmed_verify' && targetEmail && password) {
      pollInterval = setInterval(async () => {
        try {
          const { data, error } = await supabase.auth.signInWithPassword({
            email: targetEmail,
            password: password,
          });
          if (!error && data?.session) {
            clearInterval(pollInterval);
            setOtpSuccess('ইমেইল নিশ্চিতকরণ সফল হয়েছে। Dashboard-এ নিয়ে যাওয়া হচ্ছে...');
            setTimeout(() => {
              navigate(consumeReturn());
            }, 800);
          }
        } catch (e) {
          // silently wait
        }
      }, 3000);
    }
    return () => {
      if (pollInterval) clearInterval(pollInterval);
    };
  }, [viewMode, otpEmail, email, password, navigate]);

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await signIn(email.trim().toLowerCase(), password);
      navigate(consumeReturn());
    } catch (err) {
      const msg = err.message || '';
      if (msg.toLowerCase().includes('confirm') || msg.toLowerCase().includes('verified') || msg.toLowerCase().includes('not confirmed')) {
        const safeEmail = email.trim().toLowerCase();
        setOtpEmail(safeEmail);
        setOtpCode('');
        setOtpError('');
        setOtpSuccess(`আপনার ইমেইলে পাঠানো ৬-সংখ্যার ওটিপি কোডটি লিখুন: ${safeEmail}`);
        setViewMode('unconfirmed_verify');
        setExpiresIn(CODE_VALIDITY_DURATION_SEC);
        setCooldown(0);
      } else {
        setError(msg || 'Invalid login credentials.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyUnconfirmedOtp = async (e) => {
    e.preventDefault();
    setOtpError('');
    setOtpSuccess('');

    const cleanToken = otpCode.replace(/\s+/g, '').trim();
    if (!cleanToken || cleanToken.length < 6) {
      setOtpError('Enter the full 6-digit confirmation code.');
      return;
    }

    if (expiresIn === 0) {
      setOtpError('This 6-digit code has expired (10-minute limit). Request a fresh code below.');
      return;
    }

    setOtpLoading(true);
    try {
      const targetEmail = (otpEmail || email).toLowerCase().trim();
      const { error: verifyErr } = await verifyOtpSafe(supabase, targetEmail, cleanToken, 'signup');

      if (!verifyErr) {
        setOtpSuccess('Email verified. Redirecting to your dashboard...');
        setTimeout(() => {
          navigate(consumeReturn());
        }, 1000);
        return;
      }

      if (password) {
        try {
          const { data: signInData, error: signInErr } = await supabase.auth.signInWithPassword({
            email: targetEmail,
            password: password,
          });
          if (!signInErr && signInData?.session) {
            setOtpSuccess('অ্যাকাউন্টটি ইতিমধ্যেই ভেরিফাইড হয়েছে। Dashboard-এ পাঠানো হচ্ছে...');
            setTimeout(() => {
              navigate(consumeReturn());
            }, 1000);
            return;
          }
        } catch (e) {
          // ignore
        }
      }

      const parsed = parseSupabaseError(verifyErr);
      setOtpError(parsed.message || 'ভুল ওটিপি কোড। আপনার ইমেইলে পাওয়া ৬ সংখ্যার কোডটি দিন।');
    } catch (err) {
      setOtpError(err.message || 'Failed to verify code.');
    } finally {
      setOtpLoading(false);
    }
  };

  const handleCheckEmailLink = async () => {
    setOtpError('');
    setOtpSuccess('');
    setOtpLoading(true);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        setOtpSuccess('অ্যাকাউন্টটি সফলভাবে ভেরিফাই হয়েছে। Dashboard-এ পাঠানো হচ্ছে...');
        setTimeout(() => navigate(consumeReturn()), 1000);
        return;
      }

      const targetEmail = (otpEmail || email).toLowerCase().trim();
      if (password) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: targetEmail,
          password: password,
        });
        if (!error && data?.session) {
          setOtpSuccess('অ্যাকাউন্টটি সফলভাবে ভেরিফাই হয়েছে। Dashboard-এ পাঠানো হচ্ছে...');
          setTimeout(() => navigate(consumeReturn()), 1000);
          return;
        }
      }

      setOtpError('ইমেইলটি এখনো ভেরিফাই হয়নি। আপনার ইনবক্সে পাঠানো "Confirm My Email" লিঙ্কে ক্লিক করুন অথবা ৬ সংখ্যার কোডটি দিন।');
    } catch (err) {
      setOtpError(err.message || 'Verification check failed.');
    } finally {
      setOtpLoading(false);
    }
  };

  const handleForgotRequestSubmit = async (e) => {
    e.preventDefault();
    setOtpError('');
    setOtpSuccess('');
    setOtpLoading(true);

    try {
      const targetEmail = otpEmail.toLowerCase().trim();
      const { success, parsed } = await resendOtpSafe(supabase, targetEmail, 'recovery');

      if (!success) {
        setOtpError(parsed?.message || 'Failed to send recovery code.');
        if (parsed?.isRateLimit) setCooldown(120);
        setOtpLoading(false);
        return;
      }

      setViewMode('forgot_verify');
      setExpiresIn(CODE_VALIDITY_DURATION_SEC);
      setCooldown(RESEND_COOLDOWN_SECONDS);
      setOtpSuccess(`আপনার ইমেইলে একটি ৬-সংখ্যার পাসওয়ার্ড রিসেট কোড পাঠানো হয়েছে (sent to ${targetEmail})`);
    } catch (err) {
      setOtpError(err.message || 'Failed to send reset code.');
    } finally {
      setOtpLoading(false);
    }
  };

  const handleForgotVerifySubmit = async (e) => {
    e.preventDefault();
    setOtpError('');
    setOtpSuccess('');

    const cleanToken = otpCode.replace(/\s+/g, '').trim();
    if (!cleanToken || cleanToken.length < 6) {
      setOtpError('Enter the full 6-digit reset code.');
      return;
    }

    if (expiresIn === 0) {
      setOtpError('This 6-digit code has expired (10-minute limit). Request a fresh code below.');
      return;
    }

    if (newPassword.length < 6) {
      setOtpError('New password must be at least 6 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setOtpError('Passwords do not match.');
      return;
    }

    setOtpLoading(true);
    try {
      const targetEmail = otpEmail.toLowerCase().trim();
      const resetRes = await fetch('/api/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: targetEmail, code: cleanToken, password: newPassword }),
      });
      const resetData = await resetRes.json().catch(() => ({}));
      if (!resetRes.ok) {
        throw new Error(resetData.error || 'Could not reset password.');
      }

      await signIn(targetEmail, newPassword);
      setOtpSuccess('Password updated. Redirecting to dashboard...');
      setTimeout(() => {
        navigate(consumeReturn());
      }, 1200);
    } catch (err) {
      setOtpError(err.message || 'Failed to reset password.');
    } finally {
      setOtpLoading(false);
    }
  };

  const handleResendOtp = async (type = 'signup') => {
    if (cooldown > 0) return;
    const targetEmail = (otpEmail || email).trim().toLowerCase();
    const status = getResendStatus(targetEmail, type);

    if (status.isMaxed) {
      setOtpError('Daily limit of 3 resends reached. Check your Spam folder or try again tomorrow.');
      return;
    }

    setOtpError('');
    setOtpSuccess('');
    setOtpLoading(true);

    try {
      const purpose = type === 'recovery' ? 'recovery' : 'signup';
      const { success, parsed } = await resendOtpSafe(supabase, targetEmail, purpose);

      if (!success) {
        setOtpError(parsed?.message || 'Failed to resend code.');
        if (parsed?.isRateLimit) setCooldown(120);
        return;
      }

      recordResendAttempt(targetEmail, type);
      const updatedStatus = getResendStatus(targetEmail, type);
      setResendStatus(updatedStatus);
      setCooldown(RESEND_COOLDOWN_SECONDS);
      setExpiresIn(CODE_VALIDITY_DURATION_SEC);

      setOtpSuccess(`একটি নতুন ৬ সংখ্যার ওটিপি কোড পাঠানো হয়েছে (${updatedStatus.remaining} attempts remaining today)`);
    } catch (err) {
      setOtpError(err.message || 'Failed to resend code.');
    } finally {
      setOtpLoading(false);
    }
  };

  const isExpired = expiresIn === 0;
  const isLowTime = expiresIn > 0 && expiresIn < 120;

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md bg-[#FFFFFF] dark:bg-[#12201D] border border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 rounded-[16px] p-6 sm:p-8 space-y-6">

        {/* VIEW 1: UNCONFIRMED EMAIL OTP VERIFICATION */}
        {viewMode === 'unconfirmed_verify' && (
          <div className="space-y-5">
            <div className="space-y-2">
              <div className="w-10 h-10 bg-[#B45309]/10 dark:bg-[#D97706]/15 text-[#B45309] dark:text-[#D97706] rounded-[8px] flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" strokeWidth={1.5} />
              </div>
              <h2 className="font-display text-[26px] text-[#0F1C1A] dark:text-[#EDEDED] leading-tight">
                Confirm your email
              </h2>
              <p className="text-[14px] text-[#4A5C58] dark:text-[#A1A1A6]">
                Enter the 6-digit code sent to <strong className="text-[#0F1C1A] dark:text-[#EDEDED] font-medium">{otpEmail}</strong>
              </p>
            </div>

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

            {otpError && (
              <div className="bg-[#DC2626]/10 dark:bg-[#E5484D]/15 border border-[#DC2626]/25 rounded-[8px] p-3.5 flex items-start gap-2.5 text-[#DC2626] dark:text-[#E5484D] text-[13px]">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.5} />
                <div className="space-y-1">
                  <p>{otpError}</p>
                  {(otpError.includes('expired') || otpError.includes('invalid')) && (
                    <p className="text-[12px] opacity-90">
                      Only the latest code from your newest email is valid.
                    </p>
                  )}
                </div>
              </div>
            )}

            {otpSuccess && (
              <div className="bg-[#16A34A]/10 dark:bg-[#4CC38A]/15 border border-[#16A34A]/25 rounded-[8px] p-3.5 flex items-start gap-2.5 text-[#16A34A] dark:text-[#4CC38A] text-[13px]">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.5} />
                <span>{otpSuccess}</span>
              </div>
            )}

            <form onSubmit={handleVerifyUnconfirmedOtp} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[13px] font-medium text-[#4A5C58] dark:text-[#A1A1A6] flex items-center justify-between">
                  <span>Confirmation code</span>
                  <span className="font-mono text-[12px] text-[#6B7C77] dark:text-[#85858B]">from email</span>
                </label>
                <input
                  required
                  type="text"
                  inputMode="numeric"
                  maxLength={10}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/[^0-9a-zA-Z]/g, '').trim())}
                  placeholder="123456"
                  className="w-full h-12 bg-[#F3F7F6] dark:bg-[#0B1614] border border-[#0F1C1A]/15 dark:border-[#EDEDED]/15 focus:border-[#1E40AF] dark:focus:border-[#60A5FA] rounded-[8px] px-4 text-center font-mono text-[20px] tracking-[0.2em] outline-none text-[#0F1C1A] dark:text-[#EDEDED] tabular"
                  autoFocus
                />
              </div>

              <button
                type="submit"
                disabled={otpLoading || otpCode.trim().length < 6 || isExpired}
                className="w-full h-11 bg-[#1E40AF] hover:bg-[#1E3A8A] dark:bg-[#EDEDED] dark:hover:bg-[#D4D4D8] text-[#FFFFFF] dark:text-[#0B1614] font-medium rounded-[8px] transition-colors flex items-center justify-center gap-2 text-[14px] disabled:opacity-50 cursor-pointer"
              >
                {otpLoading ? (
                  <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin"></div>
                ) : (
                  <>Verify and sign in <ArrowRight className="w-4 h-4" strokeWidth={1.5} /></>
                )}
              </button>
            </form>

            <div className="pt-3 border-t border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 space-y-2.5">
              <div className="flex items-center justify-between font-mono text-[12px] text-[#6B7C77] dark:text-[#85858B] tabular">
                <span>Resends today: {resendStatus.count}/{MAX_DAILY_RESENDS}</span>
                <span>{resendStatus.remaining} remaining</span>
              </div>

              <button
                type="button"
                disabled={cooldown > 0 || resendStatus.isMaxed || otpLoading}
                onClick={() => handleResendOtp('signup')}
                className="w-full h-9 px-4 rounded-[8px] border border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 bg-[#F3F7F6] hover:bg-[#E8F0EE] dark:bg-[#1A2B27] dark:hover:bg-[#2C2C30] text-[13px] font-medium text-[#0F1C1A] dark:text-[#EDEDED] transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} />
                {resendStatus.isMaxed
                  ? 'Daily resend limit reached (3/3)'
                  : cooldown > 0
                  ? `Resend code in ${cooldown}s`
                  : isExpired
                  ? 'Request fresh 6-digit code'
                  : `Resend code (${resendStatus.remaining} left today)`}
              </button>

              <button
                type="button"
                disabled={otpLoading}
                onClick={handleCheckEmailLink}
                className="w-full h-9 px-4 rounded-[8px] border border-[#1E40AF]/25 dark:border-[#60A5FA]/25 bg-[#1E40AF]/5 dark:bg-[#60A5FA]/10 text-[#1E40AF] dark:text-[#60A5FA] text-[13px] font-medium transition-colors flex items-center justify-center cursor-pointer"
              >
                Clicked the email link? Continue
              </button>
            </div>

            <div className="bg-[#F3F7F6] dark:bg-[#0B1614] border border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 rounded-[8px] p-3.5 text-[12px] text-[#4A5C58] dark:text-[#A1A1A6] space-y-1 leading-relaxed">
              <p>You can enter the 6-digit code or open the confirmation link in your email.</p>
              <p>If it is missing from Inbox, check Spam or Promotions.</p>
            </div>

            <button
              type="button"
              onClick={() => {
                setViewMode('login');
                setOtpCode('');
                setOtpError('');
                setOtpSuccess('');
              }}
              className="w-full text-center text-[13px] font-medium text-[#1E40AF] dark:text-[#60A5FA] hover:underline inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} /> Back to sign in
            </button>
          </div>
        )}

        {/* VIEW 2: FORGOT PASSWORD (STEP 1: REQUEST OTP) */}
        {viewMode === 'forgot_request' && (
          <div className="space-y-5">
            <div className="space-y-2">
              <div className="w-10 h-10 bg-[#1E40AF]/10 dark:bg-[#60A5FA]/15 text-[#1E40AF] dark:text-[#60A5FA] rounded-[8px] flex items-center justify-center">
                <Key className="w-5 h-5" strokeWidth={1.5} />
              </div>
              <h2 className="font-display text-[26px] text-[#0F1C1A] dark:text-[#EDEDED] leading-tight">
                Reset password
              </h2>
              <p className="text-[14px] text-[#4A5C58] dark:text-[#A1A1A6]">
                Enter your account email to receive a 6-digit recovery code.
              </p>
            </div>

            {otpError && (
              <div className="bg-[#DC2626]/10 dark:bg-[#E5484D]/15 border border-[#DC2626]/25 rounded-[8px] p-3.5 flex items-start gap-2.5 text-[#DC2626] dark:text-[#E5484D] text-[13px]">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.5} />
                <span>
                  {otpError}{' '}
                  {/create an account/i.test(otpError) && (
                    <Link to="/register" className="underline font-medium">Create account</Link>
                  )}
                  {/please sign in/i.test(otpError) && (
                    <Link to="/login" className="underline font-medium">Sign in</Link>
                  )}
                </span>
              </div>
            )}

            <form onSubmit={handleForgotRequestSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[13px] font-medium text-[#4A5C58] dark:text-[#A1A1A6] flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5" strokeWidth={1.5} /> Account email
                </label>
                <input
                  required
                  type="email"
                  value={otpEmail}
                  onChange={(e) => setOtpEmail(e.target.value)}
                  className="w-full h-10 bg-[#F3F7F6] dark:bg-[#0B1614] border border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 rounded-[8px] px-3 text-[14px] outline-none focus:border-[#1E40AF] dark:focus:border-[#60A5FA] text-[#0F1C1A] dark:text-[#EDEDED]"
                  placeholder="you@example.com"
                  autoFocus
                />
              </div>

              <button
                type="submit"
                disabled={otpLoading}
                className="w-full h-11 bg-[#1E40AF] hover:bg-[#1E3A8A] dark:bg-[#EDEDED] dark:hover:bg-[#D4D4D8] text-[#FFFFFF] dark:text-[#0B1614] font-medium rounded-[8px] transition-colors flex items-center justify-center gap-2 text-[14px] disabled:opacity-50 cursor-pointer"
              >
                {otpLoading ? (
                  <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin"></div>
                ) : (
                  <>Send recovery code <ArrowRight className="w-4 h-4" strokeWidth={1.5} /></>
                )}
              </button>
            </form>

            <button
              type="button"
              onClick={() => {
                setViewMode('login');
                setOtpError('');
                setOtpSuccess('');
              }}
              className="w-full text-center text-[13px] font-medium text-[#1E40AF] dark:text-[#60A5FA] hover:underline inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} /> Back to sign in
            </button>
          </div>
        )}

        {/* VIEW 3: FORGOT PASSWORD (STEP 2: OTP + NEW PASSWORD) */}
        {viewMode === 'forgot_verify' && (
          <div className="space-y-5">
            <div className="space-y-2">
              <div className="w-10 h-10 bg-[#1E40AF]/10 dark:bg-[#60A5FA]/15 text-[#1E40AF] dark:text-[#60A5FA] rounded-[8px] flex items-center justify-center">
                <Lock className="w-5 h-5" strokeWidth={1.5} />
              </div>
              <h2 className="font-display text-[26px] text-[#0F1C1A] dark:text-[#EDEDED] leading-tight">
                Set new password
              </h2>
              <p className="text-[14px] text-[#4A5C58] dark:text-[#A1A1A6]">
                Enter the 6-digit code sent to <strong className="text-[#0F1C1A] dark:text-[#EDEDED] font-medium">{otpEmail}</strong>
              </p>
            </div>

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

            {otpError && (
              <div className="bg-[#DC2626]/10 dark:bg-[#E5484D]/15 border border-[#DC2626]/25 rounded-[8px] p-3.5 flex items-start gap-2.5 text-[#DC2626] dark:text-[#E5484D] text-[13px]">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.5} />
                <span>
                  {otpError}{' '}
                  {/create an account/i.test(otpError) && (
                    <Link to="/register" className="underline font-medium">Create account</Link>
                  )}
                  {/please sign in/i.test(otpError) && (
                    <Link to="/login" className="underline font-medium">Sign in</Link>
                  )}
                </span>
              </div>
            )}

            {otpSuccess && (
              <div className="bg-[#16A34A]/10 dark:bg-[#4CC38A]/15 border border-[#16A34A]/25 rounded-[8px] p-3.5 flex items-start gap-2.5 text-[#16A34A] dark:text-[#4CC38A] text-[13px]">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.5} />
                <span>{otpSuccess}</span>
              </div>
            )}

            <form onSubmit={handleForgotVerifySubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[13px] font-medium text-[#4A5C58] dark:text-[#A1A1A6] block">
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
                  className="w-full h-11 bg-[#F3F7F6] dark:bg-[#0B1614] border border-[#0F1C1A]/15 dark:border-[#EDEDED]/15 focus:border-[#1E40AF] dark:focus:border-[#60A5FA] rounded-[8px] px-4 text-center font-mono text-[18px] tracking-[0.2em] outline-none text-[#0F1C1A] dark:text-[#EDEDED] tabular"
                  autoFocus
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[13px] font-medium text-[#4A5C58] dark:text-[#A1A1A6] block">
                  New password
                </label>
                <input
                  required
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full h-10 bg-[#F3F7F6] dark:bg-[#0B1614] border border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 rounded-[8px] px-3 text-[14px] outline-none focus:border-[#1E40AF] dark:focus:border-[#60A5FA] text-[#0F1C1A] dark:text-[#EDEDED]"
                  placeholder="Minimum 6 characters"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[13px] font-medium text-[#4A5C58] dark:text-[#A1A1A6] block">
                  Confirm new password
                </label>
                <input
                  required
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full h-10 bg-[#F3F7F6] dark:bg-[#0B1614] border border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 rounded-[8px] px-3 text-[14px] outline-none focus:border-[#1E40AF] dark:focus:border-[#60A5FA] text-[#0F1C1A] dark:text-[#EDEDED]"
                  placeholder="Re-enter password"
                />
              </div>

              <button
                type="submit"
                disabled={otpLoading || otpCode.length < 6 || isExpired}
                className="w-full h-11 bg-[#1E40AF] hover:bg-[#1E3A8A] dark:bg-[#EDEDED] dark:hover:bg-[#D4D4D8] text-[#FFFFFF] dark:text-[#0B1614] font-medium rounded-[8px] transition-colors flex items-center justify-center gap-2 text-[14px] disabled:opacity-50 cursor-pointer"
              >
                {otpLoading ? (
                  <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin"></div>
                ) : (
                  <>Set new password and sign in <ArrowRight className="w-4 h-4" strokeWidth={1.5} /></>
                )}
              </button>
            </form>

            <div className="pt-3 border-t border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 space-y-2.5">
              <div className="flex items-center justify-between font-mono text-[12px] text-[#6B7C77] dark:text-[#85858B] tabular">
                <span>Resends today: {resendStatus.count}/{MAX_DAILY_RESENDS}</span>
                <span>{resendStatus.remaining} remaining</span>
              </div>

              <button
                type="button"
                disabled={cooldown > 0 || resendStatus.isMaxed || otpLoading}
                onClick={() => handleResendOtp('recovery')}
                className="w-full h-9 px-4 rounded-[8px] border border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 bg-[#F3F7F6] hover:bg-[#E8F0EE] dark:bg-[#1A2B27] dark:hover:bg-[#2C2C30] text-[13px] font-medium text-[#0F1C1A] dark:text-[#EDEDED] transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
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
                setViewMode('login');
                setOtpCode('');
                setOtpError('');
                setOtpSuccess('');
              }}
              className="w-full text-center text-[13px] font-medium text-[#1E40AF] dark:text-[#60A5FA] hover:underline inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} /> Back to sign in
            </button>
          </div>
        )}

        {/* VIEW 4: REGULAR SIGN IN FORM */}
        {viewMode === 'login' && (
          <div className="space-y-5">
            <div className="space-y-2">
              <div className="w-10 h-10 bg-[#1E40AF]/10 dark:bg-[#60A5FA]/15 text-[#1E40AF] dark:text-[#60A5FA] rounded-[8px] flex items-center justify-center">
                <LogIn className="w-5 h-5" strokeWidth={1.5} />
              </div>
              <h2 className="font-display text-[28px] text-[#0F1C1A] dark:text-[#EDEDED] leading-tight">
                Sign in
              </h2>
              <p className="text-[14px] text-[#4A5C58] dark:text-[#A1A1A6]">
                Open your study library, contributions, and competition badges
              </p>
            </div>

            {error && (
              <div className="bg-[#DC2626]/10 dark:bg-[#E5484D]/15 border border-[#DC2626]/25 rounded-[8px] p-3.5 flex items-start gap-2.5 text-[#DC2626] dark:text-[#E5484D] text-[13px]">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.5} />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[13px] font-medium text-[#4A5C58] dark:text-[#A1A1A6] flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5" strokeWidth={1.5} /> Email address
                </label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full h-10 bg-[#F3F7F6] dark:bg-[#0B1614] border border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 rounded-[8px] px-3 text-[14px] outline-none focus:border-[#1E40AF] dark:focus:border-[#60A5FA] text-[#0F1C1A] dark:text-[#EDEDED]"
                  placeholder="you@example.com"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-[13px] font-medium text-[#4A5C58] dark:text-[#A1A1A6] flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5" strokeWidth={1.5} /> Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setOtpEmail(email);
                      setViewMode('forgot_request');
                      setError('');
                    }}
                    className="text-[12px] font-medium text-[#1E40AF] dark:text-[#60A5FA] hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
                <input
                  required
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full h-10 bg-[#F3F7F6] dark:bg-[#0B1614] border border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 rounded-[8px] px-3 text-[14px] outline-none focus:border-[#1E40AF] dark:focus:border-[#60A5FA] text-[#0F1C1A] dark:text-[#EDEDED]"
                  placeholder="Password"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-11 bg-[#1E40AF] hover:bg-[#1E3A8A] dark:bg-[#EDEDED] dark:hover:bg-[#D4D4D8] text-[#FFFFFF] dark:text-[#0B1614] font-medium rounded-[8px] transition-colors flex justify-center items-center gap-2 text-[14px] disabled:opacity-60 cursor-pointer"
              >
                {loading ? (
                  <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin"></div>
                ) : (
                  <>Sign in <ArrowRight className="w-4 h-4" strokeWidth={1.5} /></>
                )}
              </button>
            </form>

            <div className="text-center text-[13px] text-[#4A5C58] dark:text-[#A1A1A6]">
              No account yet?{' '}
              <Link to="/register" className="text-[#1E40AF] dark:text-[#60A5FA] font-medium hover:underline">
                Register
              </Link>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
