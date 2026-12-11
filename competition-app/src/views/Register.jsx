import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate, Link } from 'react-router-dom';
import {
  Mail,
  Lock,
  UserPlus,
  AlertCircle,
  CheckCircle2,
  ShieldCheck,
  ArrowRight,
  RotateCcw,
  ArrowLeft,
  Timer
} from 'lucide-react';
import { supabase } from '../utils/supabase';
import { consumeReturn } from '../portal/returnTo';
import { verifyOtpSafe, resendOtpSafe, parseSupabaseError } from '../utils/supabaseErrorHelper';
import useDocumentMetadata from '../hooks/useDocumentMetadata';
import {
  getResendStatus,
  recordResendAttempt,
  RESEND_COOLDOWN_SECONDS,
  MAX_DAILY_RESENDS
} from '../utils/otpRateLimiter';

const CODE_VALIDITY_DURATION_SEC = 600;

export default function Register() {
  useDocumentMetadata({
    title: 'Join SRLeague',
    description: 'Join SRLeague (SRL, Student Rise League) free to save study materials, contribute resources, register for competitions, and download participant badges.',
    canonicalUrl: 'https://www.catalyst-smart-classroom.me/app/#/register'
  });

  const { signUp } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState(() => sessionStorage.getItem('catalyst_pending_verify_email') || '');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [userCount, setUserCount] = useState(null);

  useEffect(() => {
    let alive = true;
    fetch('/api/stats')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (alive && data && typeof data.users === 'number') setUserCount(data.users);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const [isVerifying, setIsVerifying] = useState(() => Boolean(sessionStorage.getItem('catalyst_pending_verify_email')));
  const [otpCode, setOtpCode] = useState('');
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpError, setOtpError] = useState('');
  const [otpSuccess, setOtpSuccess] = useState('');

  const [expiresIn, setExpiresIn] = useState(() => {
    const savedExpire = sessionStorage.getItem('catalyst_otp_expires_at');
    if (savedExpire) {
      const diff = Math.floor((parseInt(savedExpire, 10) - Date.now()) / 1000);
      return diff > 0 ? diff : 0;
    }
    return CODE_VALIDITY_DURATION_SEC;
  });

  const [cooldown, setCooldown] = useState(0);
  const [resendStatus, setResendStatus] = useState(() => getResendStatus(email, 'signup'));

  useEffect(() => {
    if (email) {
      setResendStatus(getResendStatus(email, 'signup'));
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
    if (isVerifying && expiresIn > 0) {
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
  }, [isVerifying, expiresIn]);

  useEffect(() => {
    let pollInterval;
    if (isVerifying && email && password) {
      pollInterval = setInterval(async () => {
        try {
          const safeEmail = email.toLowerCase().trim();
          const { data, error } = await supabase.auth.signInWithPassword({
            email: safeEmail,
            password: password,
          });
          if (!error && data?.session) {
            clearInterval(pollInterval);
            setOtpSuccess('ইমেইল নিশ্চিতকরণ সফল হয়েছে। Dashboard-এ নিয়ে যাওয়া হচ্ছে...');
            sessionStorage.removeItem('catalyst_pending_verify_email');
            sessionStorage.removeItem('catalyst_pending_verify_name');
            sessionStorage.removeItem('catalyst_otp_expires_at');
            setTimeout(() => {
              navigate(consumeReturn('/welcome'));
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
  }, [isVerifying, email, password, navigate]);

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      setLoading(false);
      return;
    }

    const safeEmail = email.toLowerCase().trim();
    const safeName = fullName.trim();

    try {
      const data = await signUp(safeEmail, password, safeName);

      if (data?.session) {
        navigate(consumeReturn('/welcome'));
        return;
      }

      const expireTime = Date.now() + CODE_VALIDITY_DURATION_SEC * 1000;
      sessionStorage.setItem('catalyst_pending_verify_email', safeEmail);
      sessionStorage.setItem('catalyst_pending_verify_name', safeName);
      sessionStorage.setItem('catalyst_otp_expires_at', String(expireTime));

      setIsVerifying(true);
      setExpiresIn(CODE_VALIDITY_DURATION_SEC);
      setCooldown(RESEND_COOLDOWN_SECONDS);
      setOtpSuccess(`আপনার ইমেইলে একটি ৬-সংখ্যার ওটিপি কোড পাঠানো হয়েছে (sent to ${safeEmail})`);
    } catch (err) {
      const message = err?.message || '';
      if (/already exists|same email|user_already_exists/i.test(message)) {
        setError('This email already has an account. Please sign in.');
      } else {
        setError(message || 'Failed to register account.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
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
      const safeEmail = email.toLowerCase().trim();
      const { error: verifyErr } = await verifyOtpSafe(supabase, safeEmail, cleanToken, 'signup');

      if (!verifyErr) {
        setOtpSuccess('একাউন্ট সফলভাবে ভেরিফাই হয়েছে। Dashboard-এ পাঠানো হচ্ছে...');
        sessionStorage.removeItem('catalyst_pending_verify_email');
        sessionStorage.removeItem('catalyst_pending_verify_name');
        sessionStorage.removeItem('catalyst_otp_expires_at');
        setTimeout(() => {
          navigate(consumeReturn('/welcome'));
        }, 1000);
        return;
      }

      if (password) {
        try {
          const { data: signInData, error: signInErr } = await supabase.auth.signInWithPassword({
            email: safeEmail,
            password: password,
          });
          if (!signInErr && signInData?.session) {
            setOtpSuccess('অ্যাকাউন্টটি ইতিমধ্যেই ভেরিফাইড হয়েছে। Dashboard-এ পাঠানো হচ্ছে...');
            sessionStorage.removeItem('catalyst_pending_verify_email');
            sessionStorage.removeItem('catalyst_pending_verify_name');
            sessionStorage.removeItem('catalyst_otp_expires_at');
            setTimeout(() => {
              navigate(consumeReturn('/welcome'));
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
        sessionStorage.removeItem('catalyst_pending_verify_email');
        sessionStorage.removeItem('catalyst_pending_verify_name');
        sessionStorage.removeItem('catalyst_otp_expires_at');
        setTimeout(() => navigate(consumeReturn('/welcome')), 1000);
        return;
      }

      const safeEmail = email.toLowerCase().trim();
      if (password) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: safeEmail,
          password: password,
        });
        if (!error && data?.session) {
          setOtpSuccess('অ্যাকাউন্টটি সফলভাবে ভেরিফাই হয়েছে। Dashboard-এ পাঠানো হচ্ছে...');
          sessionStorage.removeItem('catalyst_pending_verify_email');
          sessionStorage.removeItem('catalyst_pending_verify_name');
          sessionStorage.removeItem('catalyst_otp_expires_at');
          setTimeout(() => navigate(consumeReturn('/welcome')), 1000);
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

  const handleResendCode = async () => {
    if (cooldown > 0) return;
    const safeEmail = email.toLowerCase().trim();
    const status = getResendStatus(safeEmail, 'signup');

    if (status.isMaxed) {
      setOtpError('Daily limit of 3 resends reached. Check your Spam folder or try again tomorrow.');
      return;
    }

    setOtpError('');
    setOtpSuccess('');
    setOtpLoading(true);

    try {
      const { success, parsed } = await resendOtpSafe(supabase, safeEmail, 'signup');

      if (!success) {
        setOtpError(parsed?.message || 'Failed to resend confirmation code.');
        if (parsed?.isRateLimit) setCooldown(120);
        return;
      }

      recordResendAttempt(safeEmail, 'signup');
      const updatedStatus = getResendStatus(safeEmail, 'signup');
      setResendStatus(updatedStatus);
      setCooldown(RESEND_COOLDOWN_SECONDS);

      const expireTime = Date.now() + CODE_VALIDITY_DURATION_SEC * 1000;
      sessionStorage.setItem('catalyst_otp_expires_at', String(expireTime));
      setExpiresIn(CODE_VALIDITY_DURATION_SEC);

      setOtpSuccess(`একটি নতুন ৬ সংখ্যার ওটিপি কোড পাঠানো হয়েছে (${updatedStatus.remaining} attempts left today)`);
    } catch (err) {
      setOtpError(err.message || 'Failed to resend confirmation code.');
    } finally {
      setOtpLoading(false);
    }
  };

  const handleSwitchAccount = () => {
    sessionStorage.removeItem('catalyst_pending_verify_email');
    sessionStorage.removeItem('catalyst_pending_verify_name');
    sessionStorage.removeItem('catalyst_otp_expires_at');
    setIsVerifying(false);
    setOtpCode('');
    setOtpError('');
    setOtpSuccess('');
  };

  if (isVerifying) {
    const isExpired = expiresIn === 0;
    const isLowTime = expiresIn > 0 && expiresIn < 120;

    return (
      <div className="min-h-[80vh] flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md bg-[#FFFFFF] dark:bg-[#12201D] border border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 rounded-[16px] p-6 sm:p-8 space-y-5">

          <div className="space-y-2">
            <div className="w-10 h-10 bg-[#1E40AF]/10 dark:bg-[#60A5FA]/15 text-[#1E40AF] dark:text-[#60A5FA] rounded-[8px] flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" strokeWidth={1.5} />
            </div>
            <h2 className="font-display text-[26px] text-[#0F1C1A] dark:text-[#EDEDED] leading-tight">
              Confirm your email
            </h2>
            <p className="text-[14px] text-[#4A5C58] dark:text-[#A1A1A6]">
              Enter the 6-digit code sent to <strong className="text-[#0F1C1A] dark:text-[#EDEDED] font-medium">{email}</strong>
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

          <form onSubmit={handleVerifyOtp} className="space-y-4">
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
                <>Confirm and activate account <ArrowRight className="w-4 h-4" strokeWidth={1.5} /></>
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
              onClick={handleResendCode}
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
            <p>Enter the 6-digit code or click "Confirm My Email" inside your email.</p>
            <p>If missing from Inbox, check Spam, Junk, or Promotions. Valid for 10 minutes.</p>
          </div>

          <div className="text-center">
            <button
              type="button"
              onClick={handleSwitchAccount}
              className="text-[13px] font-medium text-[#1E40AF] dark:text-[#60A5FA] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} /> Change email address
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md bg-[#FFFFFF] dark:bg-[#12201D] border border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 rounded-[16px] p-6 sm:p-8 space-y-5">

        <div className="space-y-2">
          <div className="w-10 h-10 bg-[#1E40AF]/10 dark:bg-[#60A5FA]/15 text-[#1E40AF] dark:text-[#60A5FA] rounded-[8px] flex items-center justify-center">
            <UserPlus className="w-5 h-5" strokeWidth={1.5} />
          </div>
          <h2 className="font-display text-[28px] text-[#0F1C1A] dark:text-[#EDEDED] leading-tight">
            Join SRLeague
          </h2>
          {userCount != null && userCount > 0 && (
            <p className="font-mono text-[12px] text-[#6B7C77] dark:text-[#85858B] tabular">
              {userCount} learners already in SRLeague
            </p>
          )}
          <p className="text-[14px] text-[#4A5C58] dark:text-[#A1A1A6]">
            Save materials, contribute resources, and join competitions. Courses stay free to browse without an account.
          </p>
          <ul className="text-[13px] text-[#4A5C58] dark:text-[#A1A1A6] space-y-1 list-disc pl-4">
            <li>Study library &amp; sandbox viewer</li>
            <li>Contribute notes for admin review</li>
            <li>Competition badges &amp; certificates</li>
            <li>Optional weekly digests of new courses</li>
          </ul>
        </div>

        {error && (
          <div className="bg-[#DC2626]/10 dark:bg-[#E5484D]/15 border border-[#DC2626]/25 rounded-[8px] p-3.5 flex items-start gap-2.5 text-[#DC2626] dark:text-[#E5484D] text-[13px]">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.5} />
            <span>
              {error}{' '}
              {/please sign in/i.test(error) && (
                <Link to="/login" className="underline font-medium">Sign in</Link>
              )}
            </span>
          </div>
        )}

        <form onSubmit={handleRegisterSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-[13px] font-medium text-[#4A5C58] dark:text-[#A1A1A6] block">
              Full name
            </label>
            <input
              required
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full h-10 bg-[#F3F7F6] dark:bg-[#0B1614] border border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 rounded-[8px] px-3 text-[14px] outline-none focus:border-[#1E40AF] dark:focus:border-[#60A5FA] text-[#0F1C1A] dark:text-[#EDEDED]"
              placeholder="Arup Bhowmik Pritom"
            />
          </div>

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
            <label className="text-[13px] font-medium text-[#4A5C58] dark:text-[#A1A1A6] flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" strokeWidth={1.5} /> Password
            </label>
            <input
              required
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full h-10 bg-[#F3F7F6] dark:bg-[#0B1614] border border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 rounded-[8px] px-3 text-[14px] outline-none focus:border-[#1E40AF] dark:focus:border-[#60A5FA] text-[#0F1C1A] dark:text-[#EDEDED]"
              placeholder="Minimum 6 characters"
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
              <>Register and get code <ArrowRight className="w-4 h-4" strokeWidth={1.5} /></>
            )}
          </button>
        </form>

        <div className="text-center text-[13px] text-[#4A5C58] dark:text-[#A1A1A6]">
          Already registered?{' '}
          <Link to="/login" className="text-[#1E40AF] dark:text-[#60A5FA] font-medium hover:underline">
            Sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
