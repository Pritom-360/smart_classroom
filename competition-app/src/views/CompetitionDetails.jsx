import React, { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import emailjs from '@emailjs/browser';
import { supabase } from '../utils/supabase';
import { useAuth } from '../context/AuthContext';
import FormRenderer from '../components/FormRenderer';
import { Trophy, Calendar, Users, Award, FileText, ArrowLeft, Plus, Minus, UserCheck, ShieldAlert } from 'lucide-react';
import useDocumentMetadata from '../hooks/useDocumentMetadata';
import { compressImage } from '../utils/imageCompressor';

const renderClickableText = (text) => {
  if (!text) return null;
  const urlRegex = /(https?:\/\/[^\s]+|www\.[^\s]+)/g;
  const parts = text.split(urlRegex);

  return parts.map((part, index) => {
    if (urlRegex.test(part)) {
      const href = part.startsWith('http') ? part : `https://${part}`;
      return (
        <a
          key={index}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[#1E40AF] dark:text-[#60A5FA] hover:underline font-medium break-all"
        >
          {part}
        </a>
      );
    }
    return part;
  });
};

export default function CompetitionDetails() {
  const { id } = useParams();
  const { user, profile } = useAuth();
  const navigate = useNavigate();

  const [comp, setComp] = useState(null);
  const [registered, setRegistered] = useState(false);
  const [, setRegData] = useState(null);
  const [, setWinners] = useState([]);
  const [segmentRegistrations, setSegmentRegistrations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [regLoading, setRegLoading] = useState(false);
  const [error, setError] = useState('');

  const [teamName, setTeamName] = useState('');
  const [teamMembers, setTeamMembers] = useState([{ name: '', email: '' }]);

  useDocumentMetadata({
    title: comp ? `${comp.title} - Academic Challenge` : 'Challenge Details',
    description: comp ? `${comp.description.slice(0, 160)}... Review rulebooks, prizes, and register solo or in teams.` : 'View active academic challenges and submit your research or project report.',
    canonicalUrl: comp ? `https://www.catalyst-smart-classroom.me/competition.html#/competition/${comp.id}` : 'https://www.catalyst-smart-classroom.me/competition.html',
    ogImage: 'https://www.catalyst-smart-classroom.me/assets/icon/iconi.png'
  });

  useEffect(() => {
    async function fetchCompDetails() {
      try {
        setLoading(true);
        const { data, error } = await supabase
          .from('competitions')
          .select('*')
          .eq('id', id)
          .maybeSingle();

        if (error) throw error;
        setComp(data);

        if (data?.status === 'completed') {
          const { data: winData, error: winErr } = await supabase
            .from('registrations')
            .select(`
              id,
              placement,
              team_name,
              form_data,
              profiles (
                id,
                full_name,
                avatar_url
              )
            `)
            .eq('competition_id', id)
            .in('status', ['winner', 'runner_up'])
            .order('placement', { ascending: true });

          if (!winErr) setWinners(winData || []);
        }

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
          .eq('competition_id', id);

        if (!regsErr) {
          const sortedRegs = (regsData || []).sort((a, b) => {
            if (a.placement !== null && b.placement === null) return -1;
            if (a.placement === null && b.placement !== null) return 1;
            if (a.placement !== null && b.placement !== null) {
              return a.placement - b.placement;
            }
            const statusOrder = { 'submitted': 1, 'registered': 2 };
            const aOrder = statusOrder[a.status] || 99;
            const bOrder = statusOrder[b.status] || 99;
            return aOrder - bOrder;
          });
          setSegmentRegistrations(sortedRegs);
        }

        if (user) {
          const { data: reg } = await supabase
            .from('registrations')
            .select('*')
            .eq('competition_id', id)
            .eq('user_id', user.id)
            .maybeSingle();

          if (reg) {
            setRegistered(true);
            setRegData(reg);
          } else {
            const { data: memberRegs } = await supabase
              .from('team_members')
              .select(`
                registration_id,
                registrations!inner(*)
              `)
              .ilike('member_email', (user.email || '').trim())
              .eq('registrations.competition_id', id);

            if (memberRegs && memberRegs.length > 0) {
              setRegistered(true);
              setRegData(memberRegs[0].registrations);
            }
          }
        }
      } catch (err) {
        console.error('Error fetching competition:', err.message);
        setError('Could not load competition details.');
      } finally {
        setLoading(false);
      }
    }

    fetchCompDetails();
  }, [id, user]);

  const handleAddTeamMember = () => {
    if (teamMembers.length < (comp.max_team_size || 4) - 1) {
      setTeamMembers([...teamMembers, { name: '', email: '' }]);
    }
  };

  const handleRemoveTeamMember = (index) => {
    setTeamMembers(teamMembers.filter((_, i) => i !== index));
  };

  const handleTeamMemberChange = (index, field, value) => {
    const updated = [...teamMembers];
    updated[index] = { ...updated[index], [field]: value };
    setTeamMembers(updated);
  };

  const handleRegister = async (formData, files) => {
    if (!user) return;
    setRegLoading(true);
    setError('');

    try {
      const { data: existingReg } = await supabase
        .from('registrations')
        .select('id')
        .eq('competition_id', id)
        .eq('user_id', user.id)
        .maybeSingle();

      if (existingReg) {
        throw new Error('You are already registered for this competition.');
      }

      const { data: memberReg } = await supabase
        .from('team_members')
        .select('registration_id')
        .ilike('member_email', (user.email || '').trim())
        .maybeSingle();

      if (memberReg) {
        const { data: memberComp } = await supabase
          .from('registrations')
          .select('id')
          .eq('id', memberReg.registration_id)
          .eq('competition_id', id)
          .maybeSingle();

        if (memberComp) {
          throw new Error('You are already registered as a team member for this competition.');
        }
      }

      const uploadedUrls = {};
      for (const fieldId in files) {
        const file = files[fieldId];
        const compressedFile = await compressImage(file, { maxWidth: 1200, maxHeight: 1200 });
        const originalExt = file.name.split('.').pop() || 'pdf';
        const fileExt = compressedFile.type.startsWith('image/')
          ? (compressedFile.type === 'image/png' ? 'png' : 'jpg')
          : originalExt;
        const path = `registrations/${id}/${user.id}_${fieldId}_${Date.now()}.${fileExt}`;
        const { error: uploadError } = await supabase.storage
          .from('challenge-submissions')
          .upload(path, compressedFile, { cacheControl: '3600', upsert: true });

        if (uploadError) throw uploadError;

        const { data: urlData } = supabase.storage
          .from('challenge-submissions')
          .getPublicUrl(path);

        uploadedUrls[fieldId] = urlData.publicUrl;
      }

      const finalFormData = { ...formData, ...uploadedUrls };

      const registrationPayload = {
        user_id: user.id,
        competition_id: id,
        team_name: comp.type === 'team' ? teamName : null,
        form_data: finalFormData,
        status: 'registered'
      };

      const { data: regInsert, error: regError } = await supabase
        .from('registrations')
        .insert([registrationPayload])
        .select()
        .single();

      if (regError) throw regError;

      if (comp.type === 'team' && teamMembers.filter(m => m.email).length > 0) {
        const memberPayloads = teamMembers
          .filter(m => m.email)
          .map(member => ({
            registration_id: regInsert.id,
            member_name: member.name || null,
            member_email: member.email.trim().toLowerCase(),
            role: 'member'
          }));

        const { error: memberError } = await supabase
          .from('team_members')
          .insert(memberPayloads);

        if (memberError) {
          if (memberError.message?.includes('member_name') || memberError.code === 'PGRST204' || String(memberError.message).includes('column')) {
            const fallbackPayloads = teamMembers
              .filter(m => m.email)
              .map(member => ({
                registration_id: regInsert.id,
                member_email: member.email.trim().toLowerCase(),
                role: 'member'
              }));

            const { error: fallbackError } = await supabase
              .from('team_members')
              .insert(fallbackPayloads);

            if (fallbackError) throw fallbackError;
          } else {
            throw memberError;
          }
        }
      }

      setRegistered(true);
      setRegData(regInsert);

      try {
        const serviceId = import.meta.env.VITE_EMAILJS_SERVICE_ID || 'service_myloo04';
        const templateId = import.meta.env.VITE_EMAILJS_TEMPLATE_ID || 'template_default';
        const publicKey = import.meta.env.VITE_EMAILJS_PUBLIC_KEY || '';

        const motivationalMsg = `Every great researcher and engineer started exactly where you are today. The courage to compete, design, and share your ideas is your first step toward changing the status quo. Push your boundaries, stay curious, and make us proud!`;

        const emailParams = {
          to_name: profile?.full_name || user?.email?.split('@')[0] || 'Participant',
          name: profile?.full_name || user?.email?.split('@')[0] || 'Participant',
          to_email: user?.email,
          email: user?.email,
          competition_title: comp?.title,
          registration_id: `C-${String(regInsert.id).padStart(4, '0')}`,
          deadline: new Date(comp?.deadline).toLocaleDateString(),
          message: motivationalMsg,
          dashboard_url: 'https://www.catalyst-smart-classroom.me/competition.html#/dashboard'
        };

        if (publicKey) {
          emailjs.send(serviceId, templateId, emailParams, publicKey).catch(err => console.error('EmailJS error:', err));
        } else {
          emailjs.send(serviceId, templateId, emailParams).catch(err => console.warn('EmailJS warning:', err));
        }

        if (comp.type === 'team' && teamMembers.filter(m => m.email && m.name).length > 0) {
          teamMembers
            .filter(m => m.email && m.name)
            .forEach(member => {
              const inviteMsg = `Hi ${member.name},\n\nYou have been added as a team member of team "${teamName}" by your team leader ${profile?.full_name || user.email} for the competition "${comp.title}".\n\nPlease create an account or sign in using this email address (${member.email}) at Catalyst Challenges to check your participant badge and stay updated on the submission status!`;

              const inviteParams = {
                to_name: member.name,
                name: member.name,
                to_email: member.email,
                email: member.email,
                competition_title: comp?.title,
                registration_id: `C-${String(regInsert.id).padStart(4, '0')}`,
                deadline: new Date(comp?.deadline).toLocaleDateString(),
                message: inviteMsg,
                dashboard_url: 'https://www.catalyst-smart-classroom.me/competition.html#/dashboard'
              };

              if (publicKey) {
                emailjs.send(serviceId, templateId, inviteParams, publicKey).catch(err => console.error('Invite email error:', err));
              } else {
                emailjs.send(serviceId, templateId, inviteParams).catch(err => console.error('Invite email error:', err));
              }
            });
        }
      } catch (emailErr) {
        console.error('Error initiating email send:', emailErr);
      }

      navigate('/dashboard');
    } catch (err) {
      setError(err.message || 'Registration failed.');
    } finally {
      setRegLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="w-7 h-7 border-2 border-[#1E40AF] dark:border-[#60A5FA] border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!comp) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-3">
        <ShieldAlert className="w-8 h-8 text-[#DC2626] dark:text-[#E5484D] mx-auto" strokeWidth={1.5} />
        <h2 className="font-display text-[24px] text-[#1F1B16] dark:text-[#EDEDED]">Competition not found</h2>
        <Link to="/" className="text-[14px] text-[#1E40AF] dark:text-[#60A5FA] font-medium hover:underline inline-block">
          Back to challenges
        </Link>
      </div>
    );
  }

  const now = new Date();
  const regDeadline = comp ? (comp.registration_deadline ? new Date(comp.registration_deadline) : new Date(comp.deadline)) : null;
  const isRegClosed = regDeadline ? now > regDeadline : false;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <Link to="/" className="inline-flex items-center gap-2 text-[13px] font-medium text-[#5E554A] dark:text-[#A1A1A6] hover:text-[#1E40AF] dark:hover:text-[#60A5FA] transition-colors">
        <ArrowLeft className="w-4 h-4" strokeWidth={1.5} /> Back to challenges
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Col: Rules & Details */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-[#FDFBF7] dark:bg-[#19191B] border border-[#1F1B16]/10 dark:border-[#EDEDED]/10 rounded-[12px] p-6 sm:p-8 space-y-5">
            <span className="inline-flex items-center font-mono text-[12px] px-2.5 py-1 bg-[#1E40AF]/10 dark:bg-[#60A5FA]/15 text-[#1E40AF] dark:text-[#60A5FA] rounded-[6px] capitalize">
              {comp.status}
            </span>
            <h1 className="font-display text-[32px] sm:text-[38px] text-[#1F1B16] dark:text-[#EDEDED] leading-[1.12] tracking-[-0.02em]">
              {comp.title}
            </h1>
            <p className="text-[15px] text-[#5E554A] dark:text-[#A1A1A6] leading-relaxed">
              {comp.description}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-5 border-t border-[#1F1B16]/10 dark:border-[#EDEDED]/10">
              <div className="flex items-center gap-3">
                <Calendar className="w-4 h-4 text-[#7B7266] dark:text-[#85858B]" strokeWidth={1.5} />
                <div>
                  <span className="block text-[12px] text-[#7B7266] dark:text-[#85858B]">Deadline</span>
                  <span className="font-mono text-[14px] font-medium text-[#1F1B16] dark:text-[#EDEDED] tabular">
                    {new Date(comp.deadline).toLocaleDateString()}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Users className="w-4 h-4 text-[#7B7266] dark:text-[#85858B]" strokeWidth={1.5} />
                <div>
                  <span className="block text-[12px] text-[#7B7266] dark:text-[#85858B]">Format</span>
                  <span className="text-[14px] font-medium text-[#1F1B16] dark:text-[#EDEDED] capitalize">
                    {comp.type === 'team' ? `Team (max ${comp.max_team_size || 4})` : 'Individual solo'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Rulebook */}
            <div className="bg-[#FDFBF7] dark:bg-[#19191B] border border-[#1F1B16]/10 dark:border-[#EDEDED]/10 rounded-[12px] p-6">
              <h3 className="text-[16px] font-medium text-[#1F1B16] dark:text-[#EDEDED] mb-3 flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#1E40AF] dark:text-[#60A5FA]" strokeWidth={1.5} /> Rulebook and guidelines
              </h3>
              <p className="text-[14px] text-[#5E554A] dark:text-[#A1A1A6] whitespace-pre-line leading-relaxed">
                {renderClickableText(comp.rules) || 'No rules configured.'}
              </p>
            </div>

            {/* Prizes */}
            <div className="bg-[#FDFBF7] dark:bg-[#19191B] border border-[#1F1B16]/10 dark:border-[#EDEDED]/10 rounded-[12px] p-6">
              <h3 className="text-[16px] font-medium text-[#1F1B16] dark:text-[#EDEDED] mb-3 flex items-center gap-2">
                <Trophy className="w-4 h-4 text-[#B45309] dark:text-[#D97706]" strokeWidth={1.5} /> Prizes and recognition
              </h3>
              <p className="text-[14px] text-[#5E554A] dark:text-[#A1A1A6] whitespace-pre-line leading-relaxed">
                {renderClickableText(comp.prizes) || 'To be announced.'}
              </p>
            </div>
          </div>

          {/* Sponsors Section */}
          {comp.sponsors && comp.sponsors.length > 0 && (
            <div className="bg-[#FDFBF7] dark:bg-[#19191B] border border-[#1F1B16]/10 dark:border-[#EDEDED]/10 rounded-[12px] p-6 space-y-4">
              <h3 className="text-[15px] font-medium text-[#1F1B16] dark:text-[#EDEDED]">
                Segment sponsors
              </h3>
              <div className="flex flex-wrap items-center gap-3">
                {comp.sponsors.map((sp, idx) => (
                  <div key={idx} className="w-36 sm:w-44 shrink-0">
                    {sp.website_url ? (
                      <a
                        href={sp.website_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex flex-col items-center justify-center p-3 bg-[#F7F4EE] dark:bg-[#141415] border border-[#1F1B16]/10 dark:border-[#EDEDED]/10 rounded-[8px] hover:border-[#1E40AF] dark:hover:border-[#60A5FA] transition-colors h-20"
                      >
                        {sp.logo_url ? (
                          <img src={sp.logo_url} alt={sp.name} className="max-h-14 w-auto max-w-[90%] object-contain" />
                        ) : (
                          <span className="font-medium text-[#1F1B16] dark:text-[#EDEDED] text-[13px]">{sp.name}</span>
                        )}
                      </a>
                    ) : (
                      <div className="flex flex-col items-center justify-center p-3 bg-[#F7F4EE] dark:bg-[#141415] border border-[#1F1B16]/10 dark:border-[#EDEDED]/10 rounded-[8px] h-20 w-full">
                        {sp.logo_url ? (
                          <img src={sp.logo_url} alt={sp.name} className="max-h-14 w-auto max-w-[90%] object-contain" />
                        ) : (
                          <span className="font-medium text-[#1F1B16] dark:text-[#EDEDED] text-[13px]">{sp.name}</span>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Segment Leaderboard */}
          <div className="bg-[#FDFBF7] dark:bg-[#19191B] border border-[#1F1B16]/10 dark:border-[#EDEDED]/10 rounded-[12px] p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#1F1B16]/10 dark:border-[#EDEDED]/10 pb-3">
              <h3 className="text-[16px] font-medium text-[#1F1B16] dark:text-[#EDEDED] flex items-center gap-2">
                <Award className="w-4 h-4 text-[#1E40AF] dark:text-[#60A5FA]" strokeWidth={1.5} /> Segment leaderboard and participants
              </h3>
              <span className="font-mono text-[12px] text-[#7B7266] dark:text-[#85858B] tabular">
                {segmentRegistrations.length} registered
              </span>
            </div>

            {segmentRegistrations.length === 0 ? (
              <p className="text-[14px] text-[#7B7266] dark:text-[#85858B]">No registrations for this competition yet.</p>
            ) : (
              <div className="max-h-80 overflow-y-auto pr-1 space-y-2.5">
                {segmentRegistrations.map((reg) => {
                  const isWinner = reg.status === 'winner' || reg.status === 'runner_up';

                  const getRankTitle = (placement) => {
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
                      className={`p-4 rounded-[8px] border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        reg.placement === 1
                          ? 'bg-[#B45309]/5 dark:bg-[#D97706]/10 border-[#B45309]/30 dark:border-[#D97706]/30'
                          : 'bg-[#F7F4EE] dark:bg-[#141415] border-[#1F1B16]/10 dark:border-[#EDEDED]/10'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          {reg.placement && (
                            <span className="font-mono text-[11px] font-medium px-2 py-0.5 rounded-[4px] bg-[#B45309]/10 dark:bg-[#D97706]/15 text-[#B45309] dark:text-[#D97706] tabular">
                              #{String(reg.placement).padStart(2, '0')} {getRankTitle(reg.placement)}
                            </span>
                          )}
                          <h4 className="font-medium text-[14px] text-[#1F1B16] dark:text-[#EDEDED]">
                            {comp.type === 'team' ? reg.team_name : reg.profiles?.full_name}
                          </h4>
                        </div>

                        {comp.type === 'team' && (
                          <div className="space-y-1 mt-1 pl-2.5 border-l border-[#1F1B16]/15 dark:border-[#EDEDED]/15 text-[12px] text-[#5E554A] dark:text-[#A1A1A6]">
                            <p>
                              Leader: <span className="text-[#1F1B16] dark:text-[#EDEDED] font-medium">{reg.profiles?.full_name}</span> ({reg.profiles?.email})
                            </p>
                            {reg.team_members && reg.team_members.length > 0 && (
                              <p className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-[#7B7266] dark:text-[#85858B]">Members:</span>
                                {reg.team_members.map((m, i) => (
                                  <span key={i} className="bg-[#FDFBF7] dark:bg-[#19191B] border border-[#1F1B16]/10 dark:border-[#EDEDED]/10 px-1.5 py-0.5 rounded-[4px] text-[11px]">
                                    {m.member_name} ({m.member_email})
                                  </span>
                                ))}
                              </p>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="shrink-0">
                        <span className={`font-mono text-[11px] px-2 py-0.5 rounded-[4px] capitalize ${
                          reg.status === 'submitted'
                            ? 'bg-[#16A34A]/10 text-[#16A34A] dark:bg-[#4CC38A]/15 dark:text-[#4CC38A]'
                            : isWinner
                            ? 'bg-[#B45309]/10 text-[#B45309] dark:bg-[#D97706]/15 dark:text-[#D97706]'
                            : 'bg-[#EFE9DF] text-[#5E554A] dark:bg-[#232325] dark:text-[#A1A1A6]'
                        }`}>
                          {reg.status.replace('_', ' ')}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Col: Registration Gate */}
        <div className="lg:col-span-1">
          {comp.status === 'completed' ? (
            <div className="bg-[#FDFBF7] dark:bg-[#19191B] border border-[#1F1B16]/10 dark:border-[#EDEDED]/10 rounded-[12px] p-6 text-center space-y-2">
              <Award className="w-7 h-7 text-[#B45309] dark:text-[#D97706] mx-auto" strokeWidth={1.5} />
              <h3 className="font-medium text-[16px] text-[#1F1B16] dark:text-[#EDEDED]">Challenge concluded</h3>
              <p className="text-[13px] text-[#5E554A] dark:text-[#A1A1A6]">
                This competition has ended. Review the standings or browse active challenges.
              </p>
            </div>
          ) : !user ? (
            <div className="bg-[#FDFBF7] dark:bg-[#19191B] border border-[#1F1B16]/10 dark:border-[#EDEDED]/10 rounded-[12px] p-6 space-y-4">
              <UserCheck className="w-6 h-6 text-[#1E40AF] dark:text-[#60A5FA]" strokeWidth={1.5} />
              <div className="space-y-1">
                <h3 className="font-medium text-[17px] text-[#1F1B16] dark:text-[#EDEDED]">Participate in segment</h3>
                <p className="text-[13px] text-[#5E554A] dark:text-[#A1A1A6] leading-relaxed">
                  Sign in or create an account to register and generate your participant credential card.
                </p>
              </div>
              <Link
                to="/login"
                className="flex items-center justify-center w-full h-10 bg-[#1E40AF] hover:bg-[#1E3A8A] dark:bg-[#EDEDED] dark:hover:bg-[#D4D4D8] text-[#FDFBF7] dark:text-[#141415] font-medium rounded-[8px] transition-colors text-[14px]"
              >
                Sign in to register
              </Link>
            </div>
          ) : registered ? (
            <div className="bg-[#FDFBF7] dark:bg-[#19191B] border border-[#1F1B16]/10 dark:border-[#EDEDED]/10 rounded-[12px] p-6 space-y-4">
              <UserCheck className="w-6 h-6 text-[#16A34A] dark:text-[#4CC38A]" strokeWidth={1.5} />
              <div className="space-y-1">
                <h3 className="font-medium text-[17px] text-[#1F1B16] dark:text-[#EDEDED]">Registered</h3>
                <p className="text-[13px] text-[#5E554A] dark:text-[#A1A1A6] leading-relaxed">
                  Open your dashboard to download your credential card or upload project submissions.
                </p>
              </div>
              <Link
                to="/dashboard"
                className="flex items-center justify-center w-full h-10 bg-[#1E40AF] hover:bg-[#1E3A8A] dark:bg-[#EDEDED] dark:hover:bg-[#D4D4D8] text-[#FDFBF7] dark:text-[#141415] font-medium rounded-[8px] transition-colors text-[14px]"
              >
                Go to dashboard
              </Link>
            </div>
          ) : isRegClosed ? (
            <div className="bg-[#FDFBF7] dark:bg-[#19191B] border border-[#1F1B16]/10 dark:border-[#EDEDED]/10 rounded-[12px] p-6 space-y-2">
              <ShieldAlert className="w-6 h-6 text-[#B45309] dark:text-[#D97706]" strokeWidth={1.5} />
              <h3 className="font-medium text-[17px] text-[#1F1B16] dark:text-[#EDEDED]">Registration closed</h3>
              <p className="text-[13px] text-[#5E554A] dark:text-[#A1A1A6] leading-relaxed">
                Registration ended on <span className="font-mono">{regDeadline?.toLocaleString()}</span>. Submissions remain open for enrolled candidates.
              </p>
            </div>
          ) : (
            <div className="bg-[#FDFBF7] dark:bg-[#19191B] border border-[#1F1B16]/10 dark:border-[#EDEDED]/10 rounded-[12px] p-6 space-y-5">
              <h3 className="font-medium text-[17px] text-[#1F1B16] dark:text-[#EDEDED]">Register entry</h3>

              {error && (
                <div className="bg-[#DC2626]/10 dark:bg-[#E5484D]/15 border border-[#DC2626]/25 dark:border-[#E5484D]/25 text-[#DC2626] dark:text-[#E5484D] rounded-[8px] p-3 text-[13px] flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                  <span>{error}</span>
                </div>
              )}

              {comp.type === 'team' && (
                <div className="space-y-4 pb-4 border-b border-[#1F1B16]/10 dark:border-[#EDEDED]/10">
                  <div className="space-y-1.5">
                    <label className="text-[13px] font-medium text-[#5E554A] dark:text-[#A1A1A6] block">
                      Team name <span className="text-[#DC2626] dark:text-[#E5484D]">*</span>
                    </label>
                    <input
                      required
                      type="text"
                      value={teamName}
                      onChange={(e) => setTeamName(e.target.value)}
                      placeholder="Robo Rangers"
                      className="w-full h-10 bg-[#F7F4EE] dark:bg-[#141415] border border-[#1F1B16]/10 dark:border-[#EDEDED]/10 rounded-[8px] px-3 outline-none focus:border-[#1E40AF] dark:focus:border-[#60A5FA] text-[14px] text-[#1F1B16] dark:text-[#EDEDED]"
                    />
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-[13px] font-medium text-[#5E554A] dark:text-[#A1A1A6]">
                        Team members
                      </label>
                      {teamMembers.length < (comp.max_team_size || 4) - 1 && (
                        <button
                          type="button"
                          onClick={handleAddTeamMember}
                          className="text-[12px] text-[#1E40AF] dark:text-[#60A5FA] font-medium inline-flex items-center gap-1 hover:underline cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" strokeWidth={1.5} /> Add member
                        </button>
                      )}
                    </div>
                    {teamMembers.map((member, idx) => (
                      <div key={idx} className="flex flex-col gap-2 bg-[#F7F4EE] dark:bg-[#141415] p-2.5 rounded-[8px] border border-[#1F1B16]/10 dark:border-[#EDEDED]/10">
                        <input
                          required
                          type="text"
                          value={member.name || ''}
                          onChange={(e) => handleTeamMemberChange(idx, 'name', e.target.value)}
                          placeholder={`Member #${idx + 2} name`}
                          className="w-full h-9 bg-[#FDFBF7] dark:bg-[#19191B] border border-[#1F1B16]/10 dark:border-[#EDEDED]/10 rounded-[6px] px-3 outline-none focus:border-[#1E40AF] dark:focus:border-[#60A5FA] text-[13px] text-[#1F1B16] dark:text-[#EDEDED]"
                        />
                        <div className="flex items-center gap-2">
                          <input
                            required
                            type="email"
                            value={member.email || ''}
                            onChange={(e) => handleTeamMemberChange(idx, 'email', e.target.value)}
                            placeholder={`Member #${idx + 2} email`}
                            className="flex-1 h-9 bg-[#FDFBF7] dark:bg-[#19191B] border border-[#1F1B16]/10 dark:border-[#EDEDED]/10 rounded-[6px] px-3 outline-none focus:border-[#1E40AF] dark:focus:border-[#60A5FA] text-[13px] text-[#1F1B16] dark:text-[#EDEDED]"
                          />
                          {teamMembers.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveTeamMember(idx)}
                              className="p-2 text-[#DC2626] dark:text-[#E5484D] hover:bg-[#DC2626]/10 rounded-[6px] cursor-pointer"
                              aria-label="Remove member"
                            >
                              <Minus className="w-4 h-4" strokeWidth={1.5} />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <FormRenderer
                fields={comp.custom_fields || []}
                onSubmit={handleRegister}
                loading={regLoading}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
