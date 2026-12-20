import React, { useEffect, useState, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../utils/supabase';
import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import {
  Trophy,
  Award,
  FileText,
  Download,
  Copy,
  ExternalLink,
  Upload,
  AlertCircle,
  FileCheck,
  CheckCircle2,
  FileImage,
  CheckCircle,
  Mail,
  Lock
} from 'lucide-react';
import useDocumentMetadata from '../hooks/useDocumentMetadata';
import { compressImage } from '../utils/imageCompressor';
import { Link } from 'react-router-dom';
import ProfileProgress from '../components/ProfileProgress';

export default function UserDashboard() {
  useDocumentMetadata({
    title: 'Dashboard',
    description: 'Access your registered segments, download your participant credential card and certificate, and submit PDF project reports.',
    canonicalUrl: 'https://www.catalyst-smart-classroom.me/competition.html#/dashboard'
  });

  const { user, profile } = useAuth();
  const [registrations, setRegistrations] = useState([]);
  const [stats, setStats] = useState({ participated: 0, wins: 0 });
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState(null); // active registration ID or 'settings'

  // Settings tab states
  const [fullName, setFullName] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [settingsError, setSettingsError] = useState('');
  const [settingsSuccess, setSettingsSuccess] = useState('');

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name || '');
    }
  }, [profile]);

  const [currentTime, setCurrentTime] = useState(new Date());

  // Upload states
  const [uploading, setUploading] = useState({});
  const [progress, setProgress] = useState({});
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploadError, setUploadError] = useState('');
  const [showSuccessOverlay, setShowSuccessOverlay] = useState(false);

  // Download & feedback states
  const [downloading, setDownloading] = useState(false);
  const [toastMsg, setToastMsg] = useState('');

  const badgeRefs = useRef({});

  // Certificate states
  const [certificateName, setCertificateName] = useState('');
  const [certificateApplied, setCertificateApplied] = useState(false);
  const [generatingCert, setGeneratingCert] = useState(false);
  const [showCertConfirm, setShowCertConfirm] = useState(false);
  const certificateRef = useRef(null);

  // Re-submission state tracking per registration ID
  const [reSubmitting, setReSubmitting] = useState({});

  const [segmentRegistrations, setSegmentRegistrations] = useState([]);
  const [loadingLeaderboard, setLoadingLeaderboard] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    setCertificateApplied(false);
    setCertificateName('');
  }, [activeTab]);

  useEffect(() => {
    const active = registrations.find(r => r.id === activeTab);
    if (!active?.competition_id) {
      setSegmentRegistrations([]);
      return;
    }

    async function fetchSegmentLeaderboard() {
      try {
        setLoadingLeaderboard(true);
        const { data: regsData, error: regsErr } = await supabase
          .from('registrations')
          .select(`
            id,
            status,
            placement,
            team_name,
            profiles (
              id,
              full_name,
              avatar_url,
              email
            ),
            team_members (
              member_name,
              member_email
            )
          `)
          .eq('competition_id', active.competition_id);

        if (regsErr) throw regsErr;

        const sortedRegs = (regsData || []).sort((a, b) => {
          if (a.placement !== null && b.placement === null) return -1;
          if (a.placement === null && b.placement !== null) return 1;
          if (a.placement !== null && b.placement !== null) {
            return a.placement - b.placement;
          }
          const statusOrder = { submitted: 1, registered: 2 };
          const aOrder = statusOrder[a.status] || 99;
          const bOrder = statusOrder[b.status] || 99;
          return aOrder - bOrder;
        });

        setSegmentRegistrations(sortedRegs);
      } catch (err) {
        console.error('Error fetching segment leaderboard:', err);
      } finally {
        setLoadingLeaderboard(false);
      }
    }

    fetchSegmentLeaderboard();
  }, [activeTab, registrations]);

  useEffect(() => {
    if (!user) return;

    async function fetchDashboardData() {
      try {
        setLoading(true);
        const [leaderRegsRes, memberRegsRes] = await Promise.all([
          supabase
            .from('registrations')
            .select(`
              *,
              profiles (
                id,
                full_name,
                avatar_url,
                email
              ),
              competitions (
                id,
                title,
                type,
                status,
                deadline,
                submission_start,
                submission_end,
                sponsors,
                signature_url,
                description
              )
            `)
            .eq('user_id', user.id),
          supabase
            .from('registrations')
            .select(`
              *,
              profiles (
                id,
                full_name,
                avatar_url,
                email
              ),
              competitions (
                id,
                title,
                type,
                status,
                deadline,
                submission_start,
                submission_end,
                sponsors,
                signature_url,
                description
              ),
              team_members!inner(
                member_email
              )
            `)
            .ilike('team_members.member_email', (user.email || '').trim())
        ]);

        if (leaderRegsRes.error) throw leaderRegsRes.error;
        if (memberRegsRes.error) throw memberRegsRes.error;

        const leaderRegs = leaderRegsRes.data || [];
        const memberRegs = memberRegsRes.data || [];

        const combinedMap = new Map();
        leaderRegs.forEach(r => combinedMap.set(r.id, r));
        memberRegs.forEach(r => combinedMap.set(r.id, r));
        const regs = Array.from(combinedMap.values());

        setRegistrations(regs);
        if (regs.length > 0) {
          setActiveTab(regs[0].id);
        } else {
          setActiveTab('settings');
        }

        const participatedCount = regs.length;
        const winsCount = regs.filter(r => r.status === 'winner' || r.status === 'runner_up').length;
        setStats({ participated: participatedCount, wins: winsCount });
      } catch (err) {
        console.error('Error fetching dashboard:', err.message);
      } finally {
        setLoading(false);
      }
    }

    fetchDashboardData();
  }, [user]);

  const activeReg = registrations.find(r => r.id === activeTab);
  const isLeader = activeReg ? activeReg.user_id === user?.id : true;

  const getSubmissionTimeline = () => {
    if (!activeReg || !activeReg.competitions) return null;
    const comp = activeReg.competitions;
    const now = currentTime.getTime();

    const subStart = comp.submission_start ? new Date(comp.submission_start).getTime() : new Date(comp.created_at || Date.now()).getTime();
    const subEnd = comp.submission_end ? new Date(comp.submission_end).getTime() : new Date(comp.deadline || Date.now()).getTime();

    if (now < subStart) {
      return {
        status: 'pending',
        label: 'Submission window opens in',
        timeLeft: subStart - now,
        disabled: true
      };
    } else if (now >= subStart && now <= subEnd) {
      return {
        status: 'open',
        label: 'Submission window closes in',
        timeLeft: subEnd - now,
        disabled: false
      };
    } else {
      return {
        status: 'closed',
        label: 'Submission window closed',
        timeLeft: 0,
        disabled: true
      };
    }
  };

  const timeline = getSubmissionTimeline();

  const formatTimeLeft = (ms) => {
    if (ms <= 0) return '00h 00m 00s';
    const totalSecs = Math.floor(ms / 1000);
    const days = Math.floor(totalSecs / 86400);
    const hours = Math.floor((totalSecs % 86400) / 3600);
    const mins = Math.floor((totalSecs % 3600) / 60);
    const secs = totalSecs % 60;

    const parts = [];
    if (days > 0) parts.push(`${days}d`);
    parts.push(`${String(hours).padStart(2, '0')}h`);
    parts.push(`${String(mins).padStart(2, '0')}m`);
    parts.push(`${String(secs).padStart(2, '0')}s`);
    return parts.join(' ');
  };

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3000);
  };

  const handleDownloadBadge = async (regId, compTitle) => {
    const node = badgeRefs.current[regId];
    if (!node) return;
    setDownloading(true);
    try {
      const dataUrl = await toPng(node, { quality: 1, pixelRatio: 3 });
      const link = document.createElement('a');
      link.download = `Participant_Credential_${(compTitle || 'Catalyst').replace(/\s+/g, '_')}.png`;
      link.href = dataUrl;
      link.click();
      showToast('Credential card downloaded');
    } catch (err) {
      console.error('Download failed:', err);
      showToast('Could not download credential card');
    } finally {
      setDownloading(false);
    }
  };

  const handleApplyCertificate = () => {
    if (!certificateName.trim()) return;
    setShowCertConfirm(true);
  };

  const confirmAndGenerateCertificate = () => {
    setShowCertConfirm(false);
    setCertificateApplied(true);
    showToast('Name confirmed. Ready to download.');
  };

  const handleDownloadCertificate = async (format) => {
    const node = certificateRef.current;
    if (!node) {
      showToast('Certificate layout node not found');
      return;
    }
    const nameToUse = activeReg.certificate_issued ? activeReg.certificate_name : certificateName;
    setGeneratingCert(true);
    try {
      const dataUrl = await toPng(node, {
        quality: 1.0,
        pixelRatio: 2,
        width: 842,
        height: 595
      });

      if (format === 'png') {
        const link = document.createElement('a');
        link.download = `Certificate_${activeReg.competitions?.title.replace(/\s+/g, '_')}_${nameToUse.replace(/\s+/g, '_')}.png`;
        link.href = dataUrl;
        link.click();
        showToast('Certificate downloaded as PNG');
      } else if (format === 'pdf') {
        const pdf = new jsPDF('landscape', 'pt', 'a4');
        pdf.addImage(dataUrl, 'PNG', 0, 0, 842, 595);
        pdf.save(`Certificate_${activeReg.competitions?.title.replace(/\s+/g, '_')}_${nameToUse.replace(/\s+/g, '_')}.pdf`);
        showToast('Certificate downloaded as PDF');
      }

      if (!activeReg.certificate_issued) {
        const { error: updateErr } = await supabase
          .from('registrations')
          .update({
            certificate_issued: true,
            certificate_name: certificateName
          })
          .eq('id', activeReg.id);

        if (updateErr) throw updateErr;

        setRegistrations(prev =>
          prev.map(r => r.id === activeReg.id ? { ...r, certificate_issued: true, certificate_name: certificateName } : r)
        );

        setCertificateApplied(false);
      }
    } catch (err) {
      console.error('Certificate generation failed:', err);
      showToast('Failed to generate certificate');
    } finally {
      setGeneratingCert(false);
    }
  };

  const handleCopyCaption = (compTitle) => {
    const caption = `Registered for ${compTitle} on Smart Classroom — Catalyst.

Join the challenge:
https://www.catalyst-smart-classroom.me/competition.html

#CatalystChallenges #SmartClassroom #Academic`;

    navigator.clipboard.writeText(caption)
      .then(() => showToast('Caption copied'))
      .catch(() => showToast('Failed to copy caption'));
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.type !== 'application/pdf') {
      setUploadError('Only PDF files are supported');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setUploadError('Maximum file size is 10MB');
      return;
    }
    setUploadError('');
    setSelectedFile(file);
  };

  const handleUploadSubmission = async (regId) => {
    if (!selectedFile || timeline?.disabled) return;
    setUploading(prev => ({ ...prev, [regId]: true }));
    setUploadError('');
    setProgress(prev => ({ ...prev, [regId]: 10 }));

    try {
      if (activeReg.submission_url) {
        try {
          const fileUrl = activeReg.submission_url;
          const storagePrefix = '/challenge-submissions/';
          const idx = fileUrl.indexOf(storagePrefix);
          if (idx !== -1) {
            const oldPath = decodeURIComponent(fileUrl.substring(idx + storagePrefix.length));
            const { error: delErr } = await supabase.storage
              .from('challenge-submissions')
              .remove([oldPath]);
            if (delErr) {
              console.warn('Could not delete old submission file:', delErr);
            }
          }
        } catch (delEx) {
          console.warn('Exception deleting old submission file:', delEx);
        }
      }

      const compressedSubmissionFile = await compressImage(selectedFile, { maxWidth: 1200, maxHeight: 1200 });
      const originalExt = selectedFile.name.split('.').pop() || 'pdf';
      const fileExt = compressedSubmissionFile.type.startsWith('image/')
        ? (compressedSubmissionFile.type === 'image/png' ? 'png' : 'jpg')
        : originalExt;
      const path = `submissions/${activeReg.competition_id}/${user.id}_${Date.now()}.${fileExt}`;

      const { error: upErr } = await supabase.storage
        .from('challenge-submissions')
        .upload(path, compressedSubmissionFile, { cacheControl: '3600', upsert: true });

      if (upErr) throw upErr;
      setProgress(prev => ({ ...prev, [regId]: 70 }));

      const { data: urlData } = supabase.storage
        .from('challenge-submissions')
        .getPublicUrl(path);

      const { error: dbErr } = await supabase
        .from('registrations')
        .update({
          submission_url: urlData.publicUrl,
          status: 'submitted'
        })
        .eq('id', regId);

      if (dbErr) throw dbErr;

      setProgress(prev => ({ ...prev, [regId]: 100 }));

      setRegistrations(prev => prev.map(r => r.id === regId ? { ...r, submission_url: urlData.publicUrl, status: 'submitted' } : r));
      setSelectedFile(null);
      setReSubmitting(prev => ({ ...prev, [regId]: false }));
      setShowSuccessOverlay(true);
    } catch (err) {
      setUploadError(err.message || 'File upload failed.');
    } finally {
      setUploading(prev => ({ ...prev, [regId]: false }));
    }
  };

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setSettingsError('');
    setSettingsSuccess('');
    setSettingsLoading(true);

    try {
      const { error: profileErr } = await supabase
        .from('profiles')
        .upsert({
          id: user.id,
          full_name: fullName,
          role: profile?.role || 'user'
        });

      if (profileErr) throw profileErr;
      setSettingsSuccess('Profile name updated.');
    } catch (err) {
      setSettingsError(err.message || 'Failed to update profile.');
    } finally {
      setSettingsLoading(false);
    }
  };

  const handleUpdatePassword = async (e) => {
    e.preventDefault();
    setSettingsError('');
    setSettingsSuccess('');

    if (newPassword.length < 6) {
      setSettingsError('New password must be at least 6 characters.');
      return;
    }

    if (newPassword !== confirmNewPassword) {
      setSettingsError('Passwords do not match.');
      return;
    }

    setSettingsLoading(true);
    try {
      const { error: reauthErr } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: currentPassword
      });

      if (reauthErr) {
        throw new Error('Current password verification failed. Please try again.');
      }

      const { error: updateErr } = await supabase.auth.updateUser({
        password: newPassword
      });

      if (updateErr) throw updateErr;

      setSettingsSuccess('Password updated.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
    } catch (err) {
      setSettingsError(err.message || 'Failed to update password.');
    } finally {
      setSettingsLoading(false);
    }
  };

  const handleRequestPasswordReset = async () => {
    setSettingsLoading(true);
    setSettingsError('');
    setSettingsSuccess('');
    try {
      const resetUrl = `${window.location.origin}${import.meta.env.DEV ? '' : '/competition'}/reset-password`;
      const { error } = await supabase.auth.resetPasswordForEmail(user.email, {
        redirectTo: resetUrl
      });
      if (error) throw error;
      setSettingsSuccess('A password reset email has been sent. Check your inbox and spam folder.');
    } catch (err) {
      setSettingsError(err.message || 'Failed to send reset email.');
    } finally {
      setSettingsLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#0F766E] dark:border-[#2DD4BF] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <ProfileProgress />
      {/* Page header + Stats strip */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[#0F1C1A]/12 dark:border-white/10 pb-6">
        <div>
          <span className="font-mono text-xs text-[#6B7C77] dark:text-[#85858B]">Participant workspace</span>
          <Link to="/league?tab=proposals" className="ml-3 text-sm underline">League proposals</Link>
          <h1 className="font-display text-3xl sm:text-4xl font-medium tracking-tight text-[#0F1C1A] dark:text-[#EDEDED] mt-1">
            {profile?.full_name || user?.email?.split('@')[0] || 'Participant'}
          </h1>
        </div>

        <div className="flex items-center gap-4">
          <div className="bg-[#FFFFFF] dark:bg-[#12201D] border border-[#0F1C1A]/12 dark:border-white/10 rounded-xl px-4 py-3 flex items-center gap-3">
            <div className="w-9 h-9 bg-[#E8F0EE] dark:bg-[#1A2B27] rounded-lg flex items-center justify-center text-[#0F766E] dark:text-[#2DD4BF]">
              <Trophy className="w-4 h-4" strokeWidth={1.5} />
            </div>
            <div>
              <p className="text-xs text-[#6B7C77] dark:text-[#85858B] font-medium">Participated</p>
              <p className="text-xl font-semibold tabular text-[#0F1C1A] dark:text-[#EDEDED]">{stats.participated}</p>
            </div>
          </div>

          <div className="bg-[#FFFFFF] dark:bg-[#12201D] border border-[#0F1C1A]/12 dark:border-white/10 rounded-xl px-4 py-3 flex items-center gap-3">
            <div className="w-9 h-9 bg-[#E8F0EE] dark:bg-[#1A2B27] rounded-lg flex items-center justify-center text-[#B45309] dark:text-[#D97706]">
              <Award className="w-4 h-4" strokeWidth={1.5} />
            </div>
            <div>
              <p className="text-xs text-[#6B7C77] dark:text-[#85858B] font-medium">Wins</p>
              <p className="text-xl font-semibold tabular text-[#0F1C1A] dark:text-[#EDEDED]">{stats.wins}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        {/* Side menu: Competitions list & Settings */}
        <aside className="lg:col-span-1 space-y-6">
          <div>
            <h2 className="text-xs font-medium text-[#6B7C77] dark:text-[#85858B] mb-3 px-1">My segments</h2>
            {registrations.length === 0 ? (
              <p className="text-xs text-[#6B7C77] dark:text-[#85858B] px-1 mb-4">No active enrollments yet</p>
            ) : (
              <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1 custom-scrollbar">
                {registrations.map(reg => {
                  const isActive = activeTab === reg.id;
                  return (
                    <button
                      key={reg.id}
                      type="button"
                      onClick={() => setActiveTab(reg.id)}
                      className={`w-full text-left px-3.5 py-2.5 rounded-lg border transition-colors text-sm font-medium flex items-center justify-between cursor-pointer ${
                        isActive
                          ? 'bg-[#FFFFFF] dark:bg-[#12201D] border-[#0F1C1A]/15 dark:border-white/15 border-l-2 border-l-[#0F766E] dark:border-l-[#2DD4BF] text-[#0F766E] dark:text-[#2DD4BF]'
                          : 'bg-transparent border-transparent text-[#4A5C58] dark:text-[#A1A1A6] hover:bg-[#E8F0EE]/70 dark:hover:bg-[#1A2B27]'
                      }`}
                    >
                      <span className="truncate">{reg.competitions?.title}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <hr className="border-[#0F1C1A]/12 dark:border-white/10" />

          <div>
            <h2 className="text-xs font-medium text-[#6B7C77] dark:text-[#85858B] mb-3 px-1">Security & profile</h2>
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className={`w-full text-left px-3.5 py-2.5 rounded-lg border transition-colors text-sm font-medium flex items-center gap-2.5 cursor-pointer ${
                activeTab === 'settings'
                  ? 'bg-[#FFFFFF] dark:bg-[#12201D] border-[#0F1C1A]/15 dark:border-white/15 border-l-2 border-l-[#0F766E] dark:border-l-[#2DD4BF] text-[#0F766E] dark:text-[#2DD4BF]'
                  : 'bg-transparent border-transparent text-[#4A5C58] dark:text-[#A1A1A6] hover:bg-[#E8F0EE]/70 dark:hover:bg-[#1A2B27]'
              }`}
            >
              <Lock className="w-4 h-4 shrink-0" strokeWidth={1.5} />
              <span>Account settings</span>
            </button>
          </div>
        </aside>

        {/* Tab content */}
        <div className="lg:col-span-3">
          {activeTab === 'settings' ? (
            <div className="bg-[#FFFFFF] dark:bg-[#12201D] border border-[#0F1C1A]/12 dark:border-white/10 rounded-xl p-6 sm:p-8 space-y-8">
              <div className="border-b border-[#0F1C1A]/10 dark:border-white/10 pb-4">
                <h2 className="font-display text-2xl font-medium text-[#0F1C1A] dark:text-[#EDEDED]">Account settings & security</h2>
                <p className="text-xs text-[#4A5C58] dark:text-[#A1A1A6] mt-1">Manage your profile name and update your password</p>
              </div>

              {settingsError && (
                <div className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 rounded-lg p-3.5 flex items-start gap-2.5 text-red-700 dark:text-red-400 text-sm">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.5} />
                  <span>{settingsError}</span>
                </div>
              )}

              {settingsSuccess && (
                <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 rounded-lg p-3.5 flex items-start gap-2.5 text-emerald-700 dark:text-emerald-400 text-sm">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.5} />
                  <span>{settingsSuccess}</span>
                </div>
              )}

              {/* Profile form */}
              <form onSubmit={handleUpdateProfile} className="space-y-4">
                <h3 className="text-sm font-semibold text-[#0F1C1A] dark:text-[#EDEDED] border-l-2 border-[#0F766E] dark:border-[#2DD4BF] pl-2.5">
                  Profile information
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-[#4A5C58] dark:text-[#A1A1A6] block">Email address</label>
                    <input
                      disabled
                      type="email"
                      value={user?.email || ''}
                      className="w-full bg-[#E8F0EE]/70 dark:bg-[#1A2B27] border border-[#0F1C1A]/12 dark:border-white/10 rounded-lg px-3 py-2 outline-none text-[#6B7C77] dark:text-[#85858B] cursor-not-allowed text-sm"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-[#4A5C58] dark:text-[#A1A1A6] block">Full name</label>
                    <input
                      required
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full bg-[#F3F7F6] dark:bg-[#0B1614] border border-[#0F1C1A]/15 dark:border-white/12 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#0F766E] dark:focus:ring-[#2DD4BF] text-[#0F1C1A] dark:text-[#EDEDED] text-sm"
                      placeholder="Your full name"
                    />
                  </div>
                </div>
                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={settingsLoading}
                    className="bg-[#0F766E] hover:bg-[#0D5F59] text-[#FFFFFF] dark:bg-[#EDEDED] dark:hover:bg-[#E0DDD5] dark:text-[#0B1614] font-medium px-4 py-2 rounded-lg text-xs transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    {settingsLoading ? 'Saving...' : 'Save profile name'}
                  </button>
                </div>
              </form>

              <hr className="border-[#0F1C1A]/10 dark:border-white/10" />

              {/* Password form */}
              <form onSubmit={handleUpdatePassword} className="space-y-4">
                <h3 className="text-sm font-semibold text-[#0F1C1A] dark:text-[#EDEDED] border-l-2 border-[#0F766E] dark:border-[#2DD4BF] pl-2.5">
                  Change password
                </h3>
                <p className="text-xs text-[#4A5C58] dark:text-[#A1A1A6]">
                  Verify your current password before setting a new one.
                </p>

                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <div className="flex justify-between items-center max-w-md">
                      <label className="text-xs font-medium text-[#4A5C58] dark:text-[#A1A1A6]">Current password</label>
                      <button
                        type="button"
                        onClick={handleRequestPasswordReset}
                        className="text-xs text-[#0F766E] dark:text-[#2DD4BF] hover:underline font-medium focus:outline-none cursor-pointer"
                      >
                        Reset via email
                      </button>
                    </div>
                    <input
                      required
                      type="password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      className="w-full max-w-md bg-[#F3F7F6] dark:bg-[#0B1614] border border-[#0F1C1A]/15 dark:border-white/12 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#0F766E] dark:focus:ring-[#2DD4BF] text-[#0F1C1A] dark:text-[#EDEDED] text-sm"
                      placeholder="Current password"
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-[#4A5C58] dark:text-[#A1A1A6] block">New password</label>
                      <input
                        required
                        type="password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="w-full bg-[#F3F7F6] dark:bg-[#0B1614] border border-[#0F1C1A]/15 dark:border-white/12 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#0F766E] dark:focus:ring-[#2DD4BF] text-[#0F1C1A] dark:text-[#EDEDED] text-sm"
                        placeholder="Minimum 6 characters"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-[#4A5C58] dark:text-[#A1A1A6] block">Confirm new password</label>
                      <input
                        required
                        type="password"
                        value={confirmNewPassword}
                        onChange={(e) => setConfirmNewPassword(e.target.value)}
                        className="w-full bg-[#F3F7F6] dark:bg-[#0B1614] border border-[#0F1C1A]/15 dark:border-white/12 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#0F766E] dark:focus:ring-[#2DD4BF] text-[#0F1C1A] dark:text-[#EDEDED] text-sm"
                        placeholder="Repeat new password"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={settingsLoading}
                    className="bg-[#0F766E] hover:bg-[#0D5F59] text-[#FFFFFF] dark:bg-[#EDEDED] dark:hover:bg-[#E0DDD5] dark:text-[#0B1614] font-medium px-4 py-2 rounded-lg text-xs transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    {settingsLoading ? 'Updating...' : 'Update password'}
                  </button>
                </div>
              </form>
            </div>
          ) : activeReg ? (
            <div className="space-y-8">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
                {/* Credential Card & Certificate Column */}
                <div className="space-y-5">
                  <h2 className="text-sm font-semibold text-[#0F1C1A] dark:text-[#EDEDED]">Participant credential card</h2>

                  {/* Archival Credential Card (rendered for PNG download) */}
                  <div className="flex justify-center items-center py-5 bg-[#E8F0EE]/60 dark:bg-[#0B1614] rounded-xl border border-[#0F1C1A]/12 dark:border-white/10">
                    <div
                      ref={el => { badgeRefs.current[activeReg.id] = el; }}
                      style={{
                        width: '320px',
                        height: '440px',
                        backgroundColor: '#FFFFFF',
                        color: '#0F1C1A',
                        position: 'relative',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        padding: '26px',
                        boxSizing: 'border-box',
                        borderRadius: '14px',
                        border: '1px solid rgba(31, 27, 22, 0.16)',
                        boxShadow: '0 10px 24px -12px rgba(31, 27, 22, 0.16)',
                        overflow: 'hidden',
                        fontFamily: '"Instrument Sans", sans-serif'
                      }}
                    >
                      {/* Top Oxford Bookmark Strip */}
                      <div style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        right: 0,
                        height: '3px',
                        backgroundColor: '#0F766E'
                      }} />

                      {/* Header: Brass chip & Verified state */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '4px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <div style={{
                            width: '32px',
                            height: '22px',
                            backgroundColor: '#D97706',
                            borderRadius: '4px',
                            position: 'relative',
                            border: '1px solid #92400E'
                          }}>
                            <div style={{ position: 'absolute', top: 0, bottom: 0, left: '50%', width: '1px', backgroundColor: '#78350F', opacity: 0.35 }} />
                            <div style={{ position: 'absolute', left: 0, right: 0, top: '50%', height: '1px', backgroundColor: '#78350F', opacity: 0.35 }} />
                          </div>
                          <span style={{ fontSize: '11px', fontWeight: 600, letterSpacing: '0.08em', color: '#0F1C1A', fontFamily: '"JetBrains Mono", monospace' }}>
                            CATALYST
                          </span>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                          <div style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#0F766E' }} />
                          <span style={{ fontSize: '9px', fontWeight: 600, color: '#0F766E', letterSpacing: '0.06em', fontFamily: '"JetBrains Mono", monospace' }}>
                            VERIFIED
                          </span>
                        </div>
                      </div>

                      {/* Identity Body */}
                      <div style={{ textAlign: 'center', margin: '18px 0' }}>
                        <div style={{
                          display: 'inline-flex',
                          padding: '3px 9px',
                          backgroundColor: '#E8F0EE',
                          border: '1px solid rgba(31, 27, 22, 0.14)',
                          borderRadius: '4px',
                          marginBottom: '14px'
                        }}>
                          <span style={{ fontSize: '9px', fontWeight: 600, color: '#4A5C58', letterSpacing: '0.06em', fontFamily: '"JetBrains Mono", monospace' }}>
                            OFFICIAL PARTICIPANT
                          </span>
                        </div>

                        <h3 style={{
                          fontFamily: '"Newsreader", Georgia, serif',
                          fontSize: '25px',
                          fontWeight: 500,
                          letterSpacing: '-0.02em',
                          color: '#0F1C1A',
                          margin: '0 0 8px 0',
                          lineHeight: 1.18
                        }}>
                          {profile?.full_name || user?.email?.split('@')[0]}
                        </h3>

                        {activeReg.team_name && (
                          <p style={{
                            fontSize: '11px',
                            fontWeight: 600,
                            color: '#0F766E',
                            margin: '0 0 10px 0'
                          }}>
                            Team {activeReg.team_name}
                          </p>
                        )}

                        <div style={{
                          fontSize: '11px',
                          fontWeight: 500,
                          color: '#0F1C1A',
                          backgroundColor: '#F3F7F6',
                          border: '1px solid rgba(31, 27, 22, 0.14)',
                          borderRadius: '6px',
                          padding: '7px 12px',
                          display: 'inline-block',
                          maxWidth: '248px',
                          wordWrap: 'break-word'
                        }}>
                          {activeReg.competitions?.title}
                        </div>

                        {activeReg.competitions?.sponsors && activeReg.competitions.sponsors.length > 0 && (
                          <div style={{
                            marginTop: '14px',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            gap: '5px'
                          }}>
                            <span style={{
                              fontSize: '8px',
                              fontWeight: 600,
                              color: '#6B7C77',
                              fontFamily: '"JetBrains Mono", monospace'
                            }}>
                              Supported by
                            </span>
                            <div style={{
                              display: 'flex',
                              gap: '6px',
                              justifyContent: 'center',
                              alignItems: 'center',
                              flexWrap: 'wrap'
                            }}>
                              {activeReg.competitions.sponsors.slice(0, 3).map((sp, idx) => (
                                <div key={idx} style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '4px',
                                  backgroundColor: '#F3F7F6',
                                  border: '1px solid rgba(31, 27, 22, 0.12)',
                                  borderRadius: '4px',
                                  padding: '3px 6px'
                                }}>
                                  {sp.logo_url && (
                                    <img
                                      src={sp.logo_url}
                                      alt=""
                                      style={{ height: '14px', maxWidth: '34px', objectFit: 'contain' }}
                                      crossOrigin="anonymous"
                                    />
                                  )}
                                  <span style={{ fontSize: '8px', fontWeight: 600, color: '#4A5C58' }}>
                                    {sp.name}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Footer Barcode & Index ID */}
                      <div style={{ borderTop: '1px solid rgba(31, 27, 22, 0.12)', paddingTop: '14px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                          <span style={{ fontSize: '10px', color: '#4A5C58', fontWeight: 500 }}>
                            {activeReg.form_data?.university || 'Academic Core'}
                          </span>
                          <span style={{ fontSize: '10px', color: '#6B7C77', fontFamily: '"JetBrains Mono", monospace' }}>
                            ID: C-{String(activeReg.id).padStart(4, '0')}
                          </span>
                        </div>

                        <div style={{ display: 'flex', gap: '2px', height: '24px', alignItems: 'center', opacity: 0.85 }}>
                          <div style={{ width: '2px', height: '100%', backgroundColor: '#0F1C1A' }} />
                          <div style={{ width: '1px', height: '100%', backgroundColor: '#0F1C1A' }} />
                          <div style={{ width: '3px', height: '100%', backgroundColor: '#0F1C1A' }} />
                          <div style={{ width: '1px', height: '100%', backgroundColor: '#0F1C1A' }} />
                          <div style={{ width: '4px', height: '100%', backgroundColor: '#0F1C1A' }} />
                          <div style={{ width: '1px', height: '100%', backgroundColor: '#0F1C1A' }} />
                          <div style={{ width: '2px', height: '100%', backgroundColor: '#0F1C1A' }} />
                          <div style={{ width: '3px', height: '100%', backgroundColor: '#0F1C1A' }} />
                          <div style={{ width: '1px', height: '100%', backgroundColor: '#0F1C1A' }} />
                          <div style={{ width: '2px', height: '100%', backgroundColor: '#0F1C1A' }} />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Credential Actions */}
                  <div className="flex gap-2.5 justify-center max-w-[320px] mx-auto">
                    <button
                      type="button"
                      onClick={() => handleDownloadBadge(activeReg.id, activeReg.competitions?.title)}
                      disabled={downloading}
                      className="flex-1 bg-[#0F766E] hover:bg-[#0D5F59] text-[#FFFFFF] dark:bg-[#EDEDED] dark:hover:bg-[#E0DDD5] dark:text-[#0B1614] font-medium py-2.5 px-4 rounded-lg flex items-center justify-center gap-2 text-xs transition-colors disabled:opacity-60 cursor-pointer"
                    >
                      <Download className="w-4 h-4" strokeWidth={1.5} />
                      <span>{downloading ? 'Preparing...' : 'Download card'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopyCaption(activeReg.competitions?.title)}
                      className="px-3 py-2.5 bg-[#E8F0EE] hover:bg-[#E5DEC9] dark:bg-[#1A2B27] dark:hover:bg-[#2E2E32] text-[#0F1C1A] dark:text-[#EDEDED] rounded-lg transition-colors cursor-pointer"
                      title="Copy social caption"
                    >
                      <Copy className="w-4 h-4" strokeWidth={1.5} />
                    </button>
                  </div>

                  <div className="flex gap-2 justify-center max-w-[320px] mx-auto">
                    <a
                      href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent('https://www.catalyst-smart-classroom.me/competition.html')}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 bg-[#E8F0EE]/70 hover:bg-[#E8F0EE] dark:bg-[#1A2B27] dark:hover:bg-[#2E2E32] text-[#1877F2] rounded-lg transition-colors"
                      title="Share on Facebook"
                    >
                      <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                        <path d="M9 8h-3v4h3v12h5v-12h3.642l.358-4h-4v-1.667c0-.955.192-1.333 1.115-1.333h2.885v-5h-3.808c-3.596 0-5.192 1.583-5.192 4.615v3.385z" />
                      </svg>
                    </a>
                    <a
                      href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent('https://www.catalyst-smart-classroom.me/competition.html')}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 bg-[#E8F0EE]/70 hover:bg-[#E8F0EE] dark:bg-[#1A2B27] dark:hover:bg-[#2E2E32] text-[#0A66C2] rounded-lg transition-colors"
                      title="Share on LinkedIn"
                    >
                      <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                        <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z" />
                      </svg>
                    </a>
                    <a
                      href={`https://wa.me/?text=${encodeURIComponent('Participating in Catalyst ' + activeReg.competitions?.title + ': https://www.catalyst-smart-classroom.me/competition.html')}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 bg-[#E8F0EE]/70 hover:bg-[#E8F0EE] dark:bg-[#1A2B27] dark:hover:bg-[#2E2E32] text-[#15803D] dark:text-[#4ADE80] rounded-lg transition-colors"
                      title="Share on WhatsApp"
                    >
                      <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                        <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946C.06 5.348 5.397.01 12.008.01c3.202.001 6.212 1.246 8.477 3.514 2.266 2.268 3.507 5.28 3.505 8.484-.004 6.657-5.34 11.997-11.953 11.997-2.005-.001-3.973-.502-5.724-1.457L0 24zm6.59-4.846c1.6.95 3.188 1.449 4.825 1.451 5.436 0 9.859-4.407 9.862-9.83.001-2.628-1.02-5.1-2.875-6.958C16.604 1.97 14.148 1.95 11.53 1.95c-5.438 0-9.863 4.41-9.866 9.833-.001 2.028.528 4.017 1.53 5.781l-.992 3.624 3.73-.978L6.647 19.15z" />
                      </svg>
                    </a>
                  </div>

                  {/* Certificate Section */}
                  <div className="bg-[#FFFFFF] dark:bg-[#12201D] border border-[#0F1C1A]/12 dark:border-white/10 rounded-xl p-6 space-y-4">
                    <div className="flex items-center gap-2">
                      <Trophy className="w-4 h-4 text-[#0F766E] dark:text-[#2DD4BF]" strokeWidth={1.5} />
                      <h3 className="text-sm font-semibold text-[#0F1C1A] dark:text-[#EDEDED]">Official certificate</h3>
                    </div>
                    <p className="text-xs text-[#4A5C58] dark:text-[#A1A1A6] leading-relaxed">
                      Generate and download your verified competition certificate containing organizer signatures and collaborators.
                    </p>

                    {activeReg.certificate_issued ? (
                      <div className="space-y-3">
                        <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/50 rounded-lg p-3.5 text-xs flex items-start gap-2.5">
                          <AlertCircle className="w-4 h-4 shrink-0 text-[#B45309] dark:text-[#D97706] mt-0.5" strokeWidth={1.5} />
                          <div className="space-y-1">
                            <p className="font-semibold text-[#0F1C1A] dark:text-[#EDEDED]">Certificate issued</p>
                            <p className="text-xs text-[#4A5C58] dark:text-[#A1A1A6] leading-relaxed">
                              Issued under <strong className="text-[#0F766E] dark:text-[#2DD4BF]">"{activeReg.certificate_name}"</strong>. The name is permanent, and you may re-download anytime.
                            </p>
                          </div>
                        </div>

                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleDownloadCertificate('png')}
                            disabled={generatingCert}
                            className="flex-1 bg-[#E8F0EE] hover:bg-[#E5DEC9] dark:bg-[#1A2B27] dark:hover:bg-[#2E2E32] text-[#0F1C1A] dark:text-[#EDEDED] font-medium py-2.5 rounded-lg text-xs transition-colors flex justify-center items-center gap-1.5 cursor-pointer"
                          >
                            {generatingCert ? (
                              <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                            ) : (
                              <>
                                <FileImage className="w-4 h-4" strokeWidth={1.5} /> Download PNG
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownloadCertificate('pdf')}
                            disabled={generatingCert}
                            className="flex-1 bg-[#0F766E] hover:bg-[#0D5F59] text-[#FFFFFF] dark:bg-[#EDEDED] dark:hover:bg-[#E0DDD5] dark:text-[#0B1614] font-medium py-2.5 rounded-lg text-xs transition-colors flex justify-center items-center gap-1.5 cursor-pointer"
                          >
                            {generatingCert ? (
                              <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                            ) : (
                              <>
                                <FileText className="w-4 h-4" strokeWidth={1.5} /> Download PDF
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    ) : !certificateApplied ? (
                      <div className="space-y-3">
                        <div className="space-y-1.5">
                          <label className="text-xs font-medium text-[#4A5C58] dark:text-[#A1A1A6] block">
                            Full name for certificate
                          </label>
                          <input
                            type="text"
                            placeholder="e.g. Pritom Bhowmik"
                            value={certificateName}
                            onChange={(e) => setCertificateName(e.target.value)}
                            className="w-full bg-[#F3F7F6] dark:bg-[#0B1614] border border-[#0F1C1A]/15 dark:border-white/12 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[#0F766E] dark:focus:ring-[#2DD4BF] text-xs text-[#0F1C1A] dark:text-[#EDEDED]"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={handleApplyCertificate}
                          disabled={!certificateName.trim()}
                          className="w-full bg-[#0F766E] hover:bg-[#0D5F59] disabled:opacity-50 text-[#FFFFFF] dark:bg-[#EDEDED] dark:hover:bg-[#E0DDD5] dark:text-[#0B1614] font-medium py-2.5 rounded-lg transition-colors text-xs flex justify-center items-center gap-1.5 cursor-pointer"
                        >
                          <CheckCircle className="w-4 h-4" strokeWidth={1.5} /> Apply for certificate
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 text-emerald-800 dark:text-emerald-400 rounded-lg p-3 text-xs font-medium flex items-center gap-2">
                          <CheckCircle className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                          <span>Certificate ready for download</span>
                        </div>

                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleDownloadCertificate('png')}
                            disabled={generatingCert}
                            className="flex-1 bg-[#E8F0EE] hover:bg-[#E5DEC9] dark:bg-[#1A2B27] dark:hover:bg-[#2E2E32] text-[#0F1C1A] dark:text-[#EDEDED] font-medium py-2.5 rounded-lg text-xs transition-colors flex justify-center items-center gap-1.5 cursor-pointer"
                          >
                            {generatingCert ? (
                              <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                            ) : (
                              <>
                                <FileImage className="w-4 h-4" strokeWidth={1.5} /> Download PNG
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownloadCertificate('pdf')}
                            disabled={generatingCert}
                            className="flex-1 bg-[#0F766E] hover:bg-[#0D5F59] text-[#FFFFFF] dark:bg-[#EDEDED] dark:hover:bg-[#E0DDD5] dark:text-[#0B1614] font-medium py-2.5 rounded-lg text-xs transition-colors flex justify-center items-center gap-1.5 cursor-pointer"
                          >
                            {generatingCert ? (
                              <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                            ) : (
                              <>
                                <FileText className="w-4 h-4" strokeWidth={1.5} /> Download PDF
                              </>
                            )}
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setCertificateApplied(false);
                            setCertificateName('');
                          }}
                          className="w-full text-center text-xs font-medium text-[#6B7C77] hover:text-[#0F766E] dark:text-[#85858B] dark:hover:text-[#2DD4BF] transition-colors pt-1 cursor-pointer"
                        >
                          Change name or re-apply
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Submission Window Panel */}
                <div className="bg-[#FFFFFF] dark:bg-[#12201D] border border-[#0F1C1A]/12 dark:border-white/10 rounded-xl p-6 sm:p-8 space-y-6">
                  <h2 className="text-sm font-semibold text-[#0F1C1A] dark:text-[#EDEDED] flex items-center gap-2">
                    <FileText className="w-4 h-4 text-[#0F766E] dark:text-[#2DD4BF]" strokeWidth={1.5} />
                    <span>Project submission</span>
                  </h2>

                  {timeline && (
                    <div className="p-4 bg-[#F3F7F6] dark:bg-[#0B1614] border border-[#0F1C1A]/12 dark:border-white/10 rounded-lg space-y-1">
                      <p className="text-xs text-[#6B7C77] dark:text-[#85858B] font-medium">{timeline.label}</p>
                      <p className="text-lg font-semibold tabular text-[#0F1C1A] dark:text-[#EDEDED]">
                        {timeline.status === 'closed' ? 'Submission window ended' : formatTimeLeft(timeline.timeLeft)}
                      </p>
                    </div>
                  )}

                  {activeReg.submission_url && !reSubmitting[activeReg.id] ? (
                    <div className="space-y-4 text-center py-6">
                      <div className="w-11 h-11 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 rounded-lg flex items-center justify-center mx-auto">
                        <CheckCircle2 className="w-5 h-5" strokeWidth={1.5} />
                      </div>
                      <div>
                        <h3 className="font-semibold text-[#0F1C1A] dark:text-[#EDEDED] text-base">Submission received</h3>
                        <p className="text-xs text-[#4A5C58] dark:text-[#A1A1A6] mt-1">Your PDF report has been logged.</p>
                      </div>
                      <div className="flex flex-col sm:flex-row gap-2.5 justify-center items-center pt-2">
                        <a
                          href={activeReg.submission_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#E8F0EE] hover:bg-[#E5DEC9] dark:bg-[#1A2B27] dark:hover:bg-[#2E2E32] text-[#0F1C1A] dark:text-[#EDEDED] font-medium rounded-lg text-xs transition-colors w-full sm:w-auto justify-center"
                        >
                          <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.5} /> View submitted PDF
                        </a>

                        {isLeader && timeline && timeline.status !== 'closed' && (
                          <button
                            type="button"
                            onClick={() => setReSubmitting(prev => ({ ...prev, [activeReg.id]: true }))}
                            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0F766E] hover:bg-[#0D5F59] text-[#FFFFFF] dark:bg-[#EDEDED] dark:hover:bg-[#E0DDD5] dark:text-[#0B1614] font-medium rounded-lg text-xs transition-colors w-full sm:w-auto justify-center cursor-pointer"
                          >
                            <Upload className="w-3.5 h-3.5" strokeWidth={1.5} /> Replace submission
                          </button>
                        )}
                      </div>

                      {!isLeader && (
                        <p className="text-xs text-[#6B7C77] dark:text-[#85858B] max-w-xs mx-auto mt-2">
                          Only team leader {activeReg.profiles?.full_name || 'Leader'} can replace this report.
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {!isLeader ? (
                        <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/50 rounded-xl p-5 text-[#0F1C1A] dark:text-[#EDEDED] text-xs space-y-2.5">
                          <div className="flex items-center gap-2">
                            <AlertCircle className="w-4 h-4 text-[#B45309] dark:text-[#D97706] shrink-0" strokeWidth={1.5} />
                            <h3 className="font-semibold">Team leader submission only</h3>
                          </div>
                          <p className="text-[#4A5C58] dark:text-[#A1A1A6] leading-relaxed">
                            Only team leader <strong className="text-[#0F1C1A] dark:text-[#EDEDED]">{activeReg.profiles?.full_name || 'Leader'}</strong> is authorized to upload the final project report for this segment.
                          </p>
                          <p className="text-[#4A5C58] dark:text-[#A1A1A6] leading-relaxed">
                            Send your PDF report to your team leader so they can upload it before the deadline.
                          </p>
                        </div>
                      ) : (
                        <>
                          <div className="space-y-2">
                            <div className="flex justify-between items-center">
                              <label className="text-xs font-medium text-[#4A5C58] dark:text-[#A1A1A6] block">
                                {activeReg.submission_url ? 'Replace project report (PDF)' : 'Upload project report (PDF)'}
                              </label>
                              {reSubmitting[activeReg.id] && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setReSubmitting(prev => ({ ...prev, [activeReg.id]: false }));
                                    setSelectedFile(null);
                                    setUploadError('');
                                  }}
                                  className="text-xs font-medium text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                                >
                                  Cancel re-submit
                                </button>
                              )}
                            </div>

                            <div className={`border border-dashed rounded-lg p-6 text-center transition-colors relative ${
                              timeline?.disabled
                                ? 'border-[#0F1C1A]/12 dark:border-white/10 bg-[#E8F0EE]/40 dark:bg-[#1A2B27]/40 opacity-60 cursor-not-allowed'
                                : 'border-[#0F1C1A]/25 dark:border-white/20 hover:border-[#0F766E] dark:hover:border-[#2DD4BF] cursor-pointer'
                            }`}>
                              <Upload className={`w-6 h-6 mx-auto mb-2 ${timeline?.disabled ? 'text-[#6B7C77]' : 'text-[#0F766E] dark:text-[#2DD4BF]'}`} strokeWidth={1.5} />
                              <p className="text-xs text-[#4A5C58] dark:text-[#A1A1A6] font-medium">
                                {timeline?.status === 'pending' ? 'Submission window not open' : timeline?.status === 'closed' ? 'Submission closed' : 'Select or drop PDF file'}
                              </p>
                              <p className="text-[11px] font-mono text-[#6B7C77] dark:text-[#85858B] mt-1">
                                {timeline?.status === 'pending' ? 'Opens soon' : timeline?.status === 'closed' ? 'Deadline passed' : 'PDF report, max 10MB'}
                              </p>
                              {!timeline?.disabled && (
                                <input
                                  type="file"
                                  accept=".pdf"
                                  className="absolute inset-0 opacity-0 cursor-pointer"
                                  onChange={handleFileChange}
                                />
                              )}
                            </div>
                          </div>

                          {selectedFile && (
                            <div className="bg-[#F3F7F6] dark:bg-[#0B1614] border border-[#0F1C1A]/12 dark:border-white/10 rounded-lg p-3 flex items-center justify-between">
                              <div className="flex items-center gap-2.5 truncate">
                                <FileText className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" strokeWidth={1.5} />
                                <div className="truncate">
                                  <p className="text-xs font-medium text-[#0F1C1A] dark:text-[#EDEDED] truncate">{selectedFile.name}</p>
                                  <p className="text-[11px] font-mono text-[#6B7C77] dark:text-[#85858B]">{(selectedFile.size / 1024 / 1024).toFixed(2)} MB</p>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => setSelectedFile(null)}
                                className="text-xs font-medium text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                              >
                                Remove
                              </button>
                            </div>
                          )}

                          {uploadError && (
                            <div className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-red-700 dark:text-red-400 rounded-lg p-3 text-xs flex items-center gap-2">
                              <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                              <span>{uploadError}</span>
                            </div>
                          )}

                          {progress[activeReg.id] > 0 && (
                            <div className="space-y-1">
                              <div className="w-full bg-[#E8F0EE] dark:bg-[#1A2B27] rounded-full h-1.5 overflow-hidden">
                                <div
                                  className="bg-[#0F766E] dark:bg-[#2DD4BF] h-full transition-all duration-300"
                                  style={{ width: `${progress[activeReg.id]}%` }}
                                />
                              </div>
                              <div className="flex justify-between text-[11px] font-mono text-[#6B7C77] dark:text-[#85858B]">
                                <span>Uploading</span>
                                <span>{progress[activeReg.id]}%</span>
                              </div>
                            </div>
                          )}

                          <button
                            type="button"
                            onClick={() => handleUploadSubmission(activeReg.id)}
                            disabled={!selectedFile || uploading[activeReg.id] || timeline?.disabled}
                            className="w-full bg-[#0F766E] hover:bg-[#0D5F59] text-[#FFFFFF] dark:bg-[#EDEDED] dark:hover:bg-[#E0DDD5] dark:text-[#0B1614] font-medium py-2.5 rounded-lg transition-colors flex justify-center items-center gap-2 text-xs disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                          >
                            {uploading[activeReg.id] ? (
                              <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                            ) : (
                              <>
                                <FileCheck className="w-4 h-4" strokeWidth={1.5} />
                                <span>{activeReg.submission_url ? 'Replace and submit report' : 'Submit report'}</span>
                              </>
                            )}
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Rulebook & Prizes Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-[#FFFFFF] dark:bg-[#12201D] border border-[#0F1C1A]/12 dark:border-white/10 rounded-xl p-6 space-y-4">
                  <h3 className="text-sm font-semibold text-[#0F1C1A] dark:text-[#EDEDED] flex items-center gap-2">
                    <FileText className="w-4 h-4 text-[#0F766E] dark:text-[#2DD4BF]" strokeWidth={1.5} />
                    <span>Rulebook & guidelines</span>
                  </h3>
                  <div className="space-y-4">
                    <a
                      href="https://drive.google.com/file/d/1vJQep5_L7nwJN5Y3sy9r0qe8ncBqUqtL/view?usp=sharing"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs sm:text-sm font-medium text-[#0F766E] dark:text-[#2DD4BF] hover:underline break-all inline-flex items-center gap-1.5"
                    >
                      <span>Open competition rulebook (Google Drive)</span>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} />
                    </a>

                    <div className="pt-4 border-t border-[#0F1C1A]/10 dark:border-white/10 space-y-1.5">
                      <p className="text-xs text-[#4A5C58] dark:text-[#A1A1A6]">
                        Join the Discord community for segment updates
                      </p>
                      <a
                        href="https://discord.gg/Y9aAT5ER8E"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs sm:text-sm font-medium text-[#0F766E] dark:text-[#2DD4BF] hover:underline inline-flex items-center gap-1.5"
                      >
                        <span>discord.gg/Y9aAT5ER8E</span>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} />
                      </a>
                    </div>
                  </div>
                </div>

                <div className="bg-[#FFFFFF] dark:bg-[#12201D] border border-[#0F1C1A]/12 dark:border-white/10 rounded-xl p-6 space-y-4">
                  <h3 className="text-sm font-semibold text-[#0F1C1A] dark:text-[#EDEDED] flex items-center gap-2">
                    <Trophy className="w-4 h-4 text-[#B45309] dark:text-[#D97706]" strokeWidth={1.5} />
                    <span>Prizes & recognition</span>
                  </h3>
                  <p className="text-xs sm:text-sm text-[#4A5C58] dark:text-[#A1A1A6]">
                    Prize distribution and judging criteria are detailed in the official competition rulebook.
                  </p>
                </div>
              </div>

              {/* Segment Leaderboard & Participants */}
              <div className="bg-[#FFFFFF] dark:bg-[#12201D] border border-[#0F1C1A]/12 dark:border-white/10 rounded-xl p-6 sm:p-8 space-y-4">
                <div className="flex items-center justify-between border-b border-[#0F1C1A]/10 dark:border-white/10 pb-4">
                  <h3 className="text-sm font-semibold text-[#0F1C1A] dark:text-[#EDEDED] flex items-center gap-2">
                    <Award className="w-4 h-4 text-[#0F766E] dark:text-[#2DD4BF]" strokeWidth={1.5} />
                    <span>Segment leaderboard & participants</span>
                  </h3>
                  <span className="font-mono text-xs text-[#4A5C58] dark:text-[#A1A1A6] bg-[#E8F0EE] dark:bg-[#1A2B27] px-2.5 py-1 rounded-md tabular">
                    {segmentRegistrations.length} registered
                  </span>
                </div>

                {loadingLeaderboard ? (
                  <div className="flex justify-center items-center py-10">
                    <div className="w-6 h-6 border-2 border-[#0F766E] dark:border-[#2DD4BF] border-t-transparent rounded-full animate-spin" />
                  </div>
                ) : segmentRegistrations.length === 0 ? (
                  <p className="text-xs text-[#6B7C77] dark:text-[#85858B] text-center py-6">
                    No participants registered in this segment yet.
                  </p>
                ) : (
                  <div className="max-h-80 overflow-y-auto pr-1 space-y-2.5 custom-scrollbar">
                    {segmentRegistrations.map((reg) => {
                      const isWinner = reg.status === 'winner' || reg.status === 'runner_up';

                      const getRankTitle = (placement) => {
                        const comp = activeReg.competitions;
                        if (comp && comp.ranking_structure && Array.isArray(comp.ranking_structure)) {
                          const match = comp.ranking_structure.find(r => r.placement === placement);
                          if (match) return match.title;
                        }
                        if (placement === 1) return 'Champion';
                        if (placement === 2) return '1st Runner Up';
                        if (placement === 3) return '2nd Runner Up';
                        return `${placement}th Place`;
                      };

                      return (
                        <div
                          key={reg.id}
                          className={`p-4 rounded-xl border transition-colors ${
                            reg.id === activeReg.id
                              ? 'bg-[#0F766E]/[0.04] dark:bg-[#2DD4BF]/[0.06] border-[#0F766E]/30 dark:border-[#2DD4BF]/30'
                              : reg.placement === 1
                              ? 'bg-amber-50/60 dark:bg-amber-950/15 border-amber-300/60 dark:border-amber-800/40'
                              : 'bg-[#F3F7F6]/70 dark:bg-[#0B1614]/60 border-[#0F1C1A]/10 dark:border-white/10'
                          } flex flex-col sm:flex-row sm:items-center justify-between gap-4`}
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              {reg.placement && (
                                <span className={`font-mono text-[11px] font-semibold px-2 py-0.5 rounded ${
                                  reg.placement === 1
                                    ? 'bg-[#B45309]/15 text-[#92400E] dark:bg-[#D97706]/20 dark:text-[#FBBF24]'
                                    : reg.placement === 2
                                    ? 'bg-[#E8F0EE] text-[#0F1C1A] dark:bg-[#1A2B27] dark:text-[#EDEDED]'
                                    : 'bg-[#E8F0EE]/80 text-[#4A5C58] dark:bg-[#1A2B27] dark:text-[#A1A1A6]'
                                }`}>
                                  #{String(reg.placement).padStart(2, '0')} · {getRankTitle(reg.placement)}
                                </span>
                              )}
                              <h4 className="font-semibold text-sm text-[#0F1C1A] dark:text-[#EDEDED] flex items-center gap-2">
                                <span>{activeReg.competitions?.type === 'team' ? reg.team_name : reg.profiles?.full_name}</span>
                                {reg.id === activeReg.id && (
                                  <span className="bg-[#0F766E] dark:bg-[#2DD4BF] text-[#FFFFFF] dark:text-[#0B1614] text-[10px] font-semibold px-1.5 py-0.5 rounded">
                                    You
                                  </span>
                                )}
                              </h4>
                            </div>

                            {activeReg.competitions?.type === 'team' && (
                              <div className="space-y-1 mt-1.5 pl-2.5 border-l-2 border-[#0F1C1A]/15 dark:border-white/15 text-xs text-[#4A5C58] dark:text-[#A1A1A6]">
                                <p>
                                  Leader: <span className="text-[#0F1C1A] dark:text-[#EDEDED] font-medium">{reg.profiles?.full_name}</span>
                                </p>
                                {reg.team_members && reg.team_members.length > 0 && (
                                  <p className="flex items-center gap-1.5 flex-wrap">
                                    <span className="text-[#6B7C77] dark:text-[#85858B]">Members:</span>
                                    {reg.team_members.map((m, i) => (
                                      <span key={i} className="bg-[#E8F0EE] dark:bg-[#1A2B27] text-[#0F1C1A] dark:text-[#EDEDED] px-1.5 py-0.5 rounded text-[11px]">
                                        {m.member_name}
                                      </span>
                                    ))}
                                  </p>
                                )}
                              </div>
                            )}
                          </div>

                          <div className="shrink-0 flex items-center">
                            <span className={`font-mono text-[11px] font-medium px-2.5 py-1 rounded ${
                              reg.status === 'submitted'
                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400'
                                : isWinner
                                ? 'bg-[#0F766E]/10 text-[#0F766E] dark:bg-[#2DD4BF]/15 dark:text-[#2DD4BF]'
                                : 'bg-[#E8F0EE] text-[#4A5C58] dark:bg-[#1A2B27] dark:text-[#A1A1A6]'
                            }`}>
                              {reg.status}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="bg-[#FFFFFF] dark:bg-[#12201D] border border-[#0F1C1A]/12 dark:border-white/10 rounded-xl p-12 text-center">
              <FileText className="w-10 h-10 text-[#6B7C77] dark:text-[#85858B] mx-auto mb-3" strokeWidth={1.5} />
              <h2 className="font-display text-xl font-medium text-[#0F1C1A] dark:text-[#EDEDED]">No active enrollments</h2>
              <p className="text-sm text-[#4A5C58] dark:text-[#A1A1A6] mt-1.5 max-w-sm mx-auto">
                You have not registered for any competition segments yet. Open Challenges to register.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Submission Confirmation Overlay */}
      {showSuccessOverlay && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex flex-col items-center justify-center p-4">
          <div className="max-w-md w-full bg-[#FFFFFF] dark:bg-[#12201D] border border-[#0F1C1A]/15 dark:border-white/12 rounded-2xl p-8 text-center space-y-5 shadow-xl">
            <CheckCircle2 className="w-12 h-12 text-emerald-600 dark:text-emerald-400 mx-auto" strokeWidth={1.5} />
            <div>
              <h2 className="font-display text-2xl font-medium text-[#0F1C1A] dark:text-[#EDEDED]">Submission received</h2>
              <p className="text-sm text-[#4A5C58] dark:text-[#A1A1A6] mt-2 leading-relaxed">
                Your project proposal PDF has been recorded. You can inspect or replace it from your segment dashboard before the deadline.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowSuccessOverlay(false)}
              className="w-full bg-[#0F766E] hover:bg-[#0D5F59] text-[#FFFFFF] dark:bg-[#EDEDED] dark:hover:bg-[#E0DDD5] dark:text-[#0B1614] font-medium py-2.5 rounded-lg transition-colors text-sm cursor-pointer"
            >
              Back to dashboard
            </button>
          </div>
        </div>
      )}

      {/* Toast */}
      {toastMsg && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[#0F1C1A] text-[#FFFFFF] dark:bg-[#EDEDED] dark:text-[#0B1614] px-4 py-2.5 rounded-lg shadow-lg text-xs font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 dark:text-emerald-600" strokeWidth={1.5} />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Off-screen Printable Certificate Canvas */}
      {activeReg && (
        <div style={{ position: 'absolute', left: '-9999px', top: '-9999px' }}>
          <div
            ref={certificateRef}
            style={{
              width: '842px',
              height: '595px',
              backgroundColor: '#FFFFFF',
              color: '#0F1C1A',
              padding: '48px',
              boxSizing: 'border-box',
              border: '16px solid #0D5F59',
              position: 'relative',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              fontFamily: '"Instrument Sans", sans-serif'
            }}
          >
            <div style={{
              position: 'absolute',
              top: '8px',
              bottom: '8px',
              left: '8px',
              right: '8px',
              border: '2px solid #B45309',
              pointerEvents: 'none'
            }} />

            <div style={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              opacity: 0.035,
              pointerEvents: 'none',
              zIndex: 0
            }}>
              <Trophy style={{ width: '320px', height: '320px', color: '#0D5F59' }} />
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', zIndex: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <img src={`${import.meta.env.BASE_URL}srleague.png?v=2`} alt="SRLeague" style={{ width: '28px', height: '28px', objectFit: 'contain' }} />
                <span style={{ fontSize: '13px', fontWeight: 600, letterSpacing: '0.14em', color: '#0D5F59', fontFamily: '"JetBrains Mono", monospace' }}>
                  CATALYST SMART CLASSROOM
                </span>
              </div>
              <div style={{ fontSize: '10px', fontWeight: 600, color: '#4A5C58', letterSpacing: '0.1em', fontFamily: '"JetBrains Mono", monospace' }}>
                VERIFIED CREDENTIAL
              </div>
            </div>

            <div style={{ textAlign: 'center', margin: 'auto 0', zIndex: 10, display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <h1 style={{
                fontFamily: '"Newsreader", Georgia, serif',
                fontSize: '36px',
                fontWeight: 500,
                color: '#0D5F59',
                letterSpacing: '0.02em',
                margin: 0
              }}>
                {activeReg.status === 'winner' || activeReg.status === 'runner_up'
                  ? 'Certificate of Excellence'
                  : 'Certificate of Participation'}
              </h1>

              <p style={{ fontSize: '13px', color: '#4A5C58', fontStyle: 'italic', margin: 0 }}>
                This certificate is proudly presented to
              </p>

              <h2 style={{
                fontFamily: '"Newsreader", Georgia, serif',
                fontSize: '32px',
                fontWeight: 500,
                color: '#0F1C1A',
                borderBottom: '1.5px solid #B45309',
                display: 'inline-block',
                margin: '6px auto',
                paddingBottom: '8px',
                minWidth: '320px',
                textAlign: 'center'
              }}>
                {activeReg.certificate_issued ? activeReg.certificate_name : (certificateName || 'Participant')}
              </h2>

              <p style={{ fontSize: '13px', color: '#4A5C58', maxWidth: '580px', margin: '0 auto', lineHeight: 1.6 }}>
                for {activeReg.status === 'winner' || activeReg.status === 'runner_up' ? 'securing a podium placement' : 'active participation'} in the challenge segment{' '}
                <strong style={{ color: '#0D5F59', fontWeight: 600 }}>{activeReg.competitions?.title}</strong>.
                {activeReg.team_name && (
                  <span> Representing <strong style={{ color: '#0F1C1A', fontWeight: 600 }}>{activeReg.team_name}</strong>.</span>
                )}
              </p>

              <p style={{
                fontSize: '11px',
                color: '#6B7C77',
                maxWidth: '640px',
                margin: '10px auto 0 auto',
                lineHeight: 1.5,
                borderTop: '1px dashed rgba(31, 27, 22, 0.2)',
                paddingTop: '10px'
              }}>
                <span style={{ fontWeight: 600, fontSize: '9px', color: '#6B7C77', display: 'block', marginBottom: '4px', fontFamily: '"JetBrains Mono", monospace' }}>
                  SEGMENT DETAILS
                </span>
                {activeReg.competitions?.description
                  ? (activeReg.competitions.description.length > 200
                    ? activeReg.competitions.description.slice(0, 197) + '...'
                    : activeReg.competitions.description)
                  : 'Verified competition participation credential.'}
              </p>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', zIndex: 10, borderTop: '1px solid rgba(31, 27, 22, 0.14)', paddingTop: '18px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', width: '220px' }}>
                {activeReg.competitions?.sponsors && activeReg.competitions.sponsors.length > 0 && (
                  <>
                    <span style={{ fontSize: '8px', fontWeight: 600, color: '#6B7C77', fontFamily: '"JetBrains Mono", monospace' }}>
                      IN COLLABORATION WITH
                    </span>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
                      {activeReg.competitions.sponsors.slice(0, 3).map((sp, idx) => (
                        <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                          {sp.logo_url && (
                            <img
                              src={sp.logo_url}
                              alt={sp.name}
                              style={{ height: '24px', objectFit: 'contain' }}
                            />
                          )}
                          <span style={{ fontSize: '8px', fontWeight: 600, color: '#4A5C58' }}>
                            {sp.name}
                          </span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>

              <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <span style={{ fontSize: '9px', color: '#6B7C77', fontFamily: '"JetBrains Mono", monospace' }}>
                  CREDENTIAL ID: C-{String(activeReg.id).padStart(4, '0')}
                </span>
                <span style={{ fontSize: '9px', color: '#6B7C77', fontFamily: '"JetBrains Mono", monospace' }}>
                  DATE: {new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}
                </span>
              </div>

              <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', width: '220px' }}>
                <img
                  src={`${import.meta.env.BASE_URL}sign.png`}
                  alt="Organizer Signature"
                  style={{ height: '36px', objectFit: 'contain' }}
                />
                <span style={{ fontSize: '10px', fontWeight: 600, color: '#0F1C1A' }}>
                  Lead Organizer
                </span>
                <span style={{ fontSize: '8px', color: '#4A5C58' }}>
                  Catalyst Committee
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Certificate Name Confirmation Modal */}
      {showCertConfirm && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-4">
          <div className="bg-[#FFFFFF] dark:bg-[#12201D] border border-[#0F1C1A]/15 dark:border-white/12 rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-amber-50 dark:bg-amber-950/30 flex items-center justify-center text-[#B45309] dark:text-[#D97706] shrink-0">
                <AlertCircle className="w-5 h-5" strokeWidth={1.5} />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#0F1C1A] dark:text-[#EDEDED]">
                  Double-check your name
                </h3>
                <p className="text-xs font-medium text-[#B45309] dark:text-[#D97706]">
                  Action cannot be undone later
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <p className="text-xs text-[#4A5C58] dark:text-[#A1A1A6] leading-relaxed">
                আপনার এই প্রতিযোগিতার সার্টিফিকেটটি শুধুমাত্র <strong className="text-[#0F1C1A] dark:text-[#EDEDED]">একবারই</strong> তৈরি করা সম্ভব। একবার তৈরি হয়ে গেলে পরবর্তীতে নাম পরিবর্তন বা নতুন নাম দিয়ে পুনরায় জেনারেট/ডাউনলোড করা যাবে না।
              </p>

              <div className="bg-[#F3F7F6] dark:bg-[#0B1614] border border-[#0F1C1A]/12 dark:border-white/10 rounded-xl p-4 text-center">
                <span className="font-mono text-[10px] text-[#6B7C77] dark:text-[#85858B] block mb-1">
                  Name to print on certificate
                </span>
                <p className="font-display text-xl font-medium text-[#0F766E] dark:text-[#2DD4BF]">
                  {certificateName}
                </p>
              </div>

              <p className="text-xs text-[#4A5C58] dark:text-[#A1A1A6] text-center font-medium">
                আপনার নামের বানান কি একদম সঠিক আছে?
              </p>
            </div>

            <div className="flex justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setShowCertConfirm(false)}
                className="px-4 py-2 bg-[#E8F0EE] dark:bg-[#1A2B27] hover:bg-[#E5DEC9] dark:hover:bg-[#2E2E32] text-[#0F1C1A] dark:text-[#EDEDED] font-medium text-xs rounded-lg transition-colors cursor-pointer"
              >
                No, edit name
              </button>
              <button
                type="button"
                onClick={confirmAndGenerateCertificate}
                className="px-4 py-2 bg-[#0F766E] hover:bg-[#0D5F59] text-[#FFFFFF] dark:bg-[#EDEDED] dark:hover:bg-[#E0DDD5] dark:text-[#0B1614] font-medium text-xs rounded-lg transition-colors cursor-pointer"
              >
                Yes, confirm & generate
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Help & Support Link */}
      <div className="fixed bottom-6 right-6 z-40 md:bottom-8 md:right-8">
        <a
          href="mailto:pritombhowmik360@gmail.com?subject=Catalyst%20Smart%20Classroom%20Support%20Request"
          className="flex items-center gap-2 px-4 py-2.5 bg-[#FFFFFF] dark:bg-[#12201D] hover:bg-[#E8F0EE] dark:hover:bg-[#1A2B27] text-[#0F1C1A] dark:text-[#EDEDED] rounded-lg shadow-md border border-[#0F1C1A]/15 dark:border-white/12 transition-colors font-medium text-xs cursor-pointer"
        >
          <Mail className="w-4 h-4 text-[#0F766E] dark:text-[#2DD4BF]" strokeWidth={1.5} />
          <span>Help & support</span>
        </a>
      </div>
    </div>
  );
}
