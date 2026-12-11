import React, { useEffect, useState } from 'react';
import { supabase } from '../utils/supabase';
import { Link } from 'react-router-dom';
import {
  Trophy,
  Plus,
  Shield,
  Edit,
  Trash2,
  FileText,
  Download,
  Search,
  Award,
  X
} from 'lucide-react';

export default function AdminPanel() {
  const [comps, setComps] = useState([]);
  const [regs, setRegs] = useState([]);
  const [selectedCompId, setSelectedCompId] = useState('all');
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({ totalComps: 0, totalParticipants: 0, totalSubmissions: 0 });
  const [activeTab, setActiveTab] = useState('comps');
  const [leaderboard, setLeaderboard] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [leaderboardSearch, setLeaderboardSearch] = useState('');

  useEffect(() => {
    async function fetchAdminData() {
      try {
        setLoading(true);
        const { data: competitions, error: compsErr } = await supabase
          .from('competitions')
          .select('*')
          .order('created_at', { ascending: false });

        if (compsErr) throw compsErr;
        setComps(competitions || []);

        const { data: allProfiles, error: profErr } = await supabase
          .from('profiles')
          .select('id, full_name, email, avatar_url');

        if (profErr) throw profErr;

        const { data: registrations, error: regsErr } = await supabase
          .from('registrations')
          .select(`
            *,
            competitions (
              title,
              type,
              ranking_structure
            ),
            profiles (
              id,
              full_name,
              email,
              avatar_url
            ),
            team_members (
              member_name,
              member_email
            )
          `)
          .order('created_at', { ascending: false });

        if (regsErr) throw regsErr;
        setRegs(registrations || []);

        const totalCompsCount = competitions?.length || 0;
        const totalRegCount = registrations?.length || 0;
        const totalSubmissionsCount = registrations?.filter(r => r.submission_url).length || 0;
        setStats({ totalComps: totalCompsCount, totalParticipants: totalRegCount, totalSubmissions: totalSubmissionsCount });

        const userScores = {};

        const addPoints = (userId, name, email, avatar, isWin, placementVal, compTitle, statusVal, compObj) => {
          if (!userId) return;
          if (!userScores[userId]) {
            userScores[userId] = {
              id: userId,
              name: name || email?.split('@')[0] || 'Anonymous User',
              avatar: avatar || null,
              email: email || '',
              participations: 0,
              wins: 0,
              points: 0,
              history: []
            };
          }

          userScores[userId].participations += 1;
          userScores[userId].points += 10;

          userScores[userId].history.push({
            compTitle,
            status: statusVal,
            placement: placementVal
          });

          if (isWin) {
            userScores[userId].wins += 1;
            const ranks = compObj?.ranking_structure || [
              { placement: 1, title: 'Champion', points: 100 },
              { placement: 2, title: '1st Runner Up', points: 60 },
              { placement: 3, title: '2nd Runner Up', points: 40 }
            ];
            const rankMatch = Array.isArray(ranks) && ranks.find(r => r.placement === placementVal);
            if (rankMatch) {
              userScores[userId].points += Number(rankMatch.points) || 0;
            } else {
              if (placementVal === 1) {
                userScores[userId].points += 100;
              } else if (placementVal === 2) {
                userScores[userId].points += 60;
              } else if (placementVal === 3) {
                userScores[userId].points += 40;
              }
            }
          }
        };

        registrations.forEach(reg => {
          const isWin = reg.status === 'winner' || reg.status === 'runner_up';
          const placementVal = reg.placement;
          const compTitle = reg.competitions?.title || 'Unknown Challenge';
          const statusVal = reg.status;

          const leaderProfile = reg.profiles;
          if (leaderProfile) {
            addPoints(
              reg.user_id,
              leaderProfile.full_name,
              leaderProfile.email,
              leaderProfile.avatar_url,
              isWin,
              placementVal,
              compTitle,
              statusVal,
              reg.competitions
            );
          }

          const isTeam = reg.competitions?.type === 'team';
          if (isTeam && reg.team_members && reg.team_members.length > 0) {
            reg.team_members.forEach(member => {
              if (member.member_email) {
                const matchProf = allProfiles?.find(
                  p => p.email?.toLowerCase() === member.member_email.toLowerCase()
                );
                if (matchProf) {
                  addPoints(
                    matchProf.id,
                    matchProf.full_name,
                    matchProf.email,
                    matchProf.avatar_url,
                    isWin,
                    placementVal,
                    compTitle,
                    statusVal,
                    reg.competitions
                  );
                }
              }
            });
          }
        });

        const sorted = Object.values(userScores).sort((a, b) => b.points - a.points);
        setLeaderboard(sorted);
      } catch (err) {
        console.error('Error fetching admin data:', err.message);
      } finally {
        setLoading(false);
      }
    }

    fetchAdminData();
  }, []);

  const handleUpdateStatus = async (compId, status) => {
    try {
      const { error } = await supabase
        .from('competitions')
        .update({ status })
        .eq('id', compId);

      if (error) throw error;
      setComps(prev => prev.map(c => c.id === compId ? { ...c, status } : c));
    } catch (err) {
      alert(err.message || 'Failed to update status.');
    }
  };

  const handleDeleteComp = async (compId) => {
    if (!confirm('Are you sure you want to delete this competition? All related registrations will be lost.')) return;
    try {
      const { error } = await supabase
        .from('competitions')
        .delete()
        .eq('id', compId);

      if (error) throw error;
      setComps(prev => prev.filter(c => c.id !== compId));
      setStats(prev => ({ ...prev, totalComps: prev.totalComps - 1 }));
    } catch (err) {
      alert(err.message || 'Failed to delete competition.');
    }
  };

  const handleExportCSV = () => {
    const filteredRegs = selectedCompId === 'all'
      ? regs
      : regs.filter(r => r.competition_id === selectedCompId);

    if (filteredRegs.length === 0) {
      alert('No data to export.');
      return;
    }

    const headers = [
      'Participant Name',
      'Participant Email',
      'Competition Title',
      'Format',
      'Team Name',
      'Submitted Details',
      'Submission URL',
      'Registered At'
    ];

    const rows = filteredRegs.map(reg => {
      const details = Object.entries(reg.form_data || {})
        .map(([k, v]) => `${k.replace('_', ' ').toUpperCase()}: ${v}`)
        .join(' | ');

      const compTitle = reg.competitions?.title || '';
      const format = reg.team_name ? 'Team' : 'Solo';
      const teamName = reg.team_name || 'N/A';
      const submissionUrl = reg.submission_url || 'No File';
      const registeredAt = new Date(reg.created_at).toLocaleString();

      return [
        reg.profiles?.full_name || '',
        reg.profiles?.email || '',
        compTitle,
        format,
        teamName,
        details,
        submissionUrl,
        registeredAt
      ];
    });

    const csvContent = [
      headers.join(','),
      ...rows.map(e => e.map(val => `"${String(val).replace(/"/g, '""')}"`).join(','))
    ].join('\n');

    const blob = new Blob([new Uint8Array([0xEF, 0xBB, 0xBF]), csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    const activeComp = comps.find(c => c.id === selectedCompId);
    const filename = activeComp
      ? `${activeComp.title.replace(/[^a-zA-Z0-9]/g, '_')}_Participants.csv`
      : 'All_Enrolled_Participants.csv';

    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#1E40AF] dark:border-[#60A5FA] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const filteredLeaderboard = leaderboard.filter(u =>
    u.name.toLowerCase().includes(leaderboardSearch.toLowerCase()) ||
    u.email.toLowerCase().includes(leaderboardSearch.toLowerCase())
  );

  const visibleRegs = selectedCompId === 'all'
    ? regs
    : regs.filter(r => r.competition_id === selectedCompId);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-3xl font-medium tracking-tight text-[#0F1C1A] dark:text-[#EDEDED] flex items-center gap-2.5">
            <Shield className="w-6 h-6 text-[#B45309] dark:text-[#D97706]" strokeWidth={1.5} />
            <span>Admin console</span>
          </h1>
          <p className="text-sm text-[#4A5C58] dark:text-[#A1A1A6]">
            Organize competition segments, inspect team rosters, edit custom forms, and publish winners.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 self-start sm:self-auto">
          <Link
            to="/admin/portal"
            className="inline-flex items-center gap-1.5 px-3 py-2.5 bg-[#0F766E] text-[#FFFFFF] dark:bg-[#EDEDED] dark:text-[#0B1614] text-xs font-medium rounded-lg"
          >
            Courses & workshops
          </Link>
          <Link
            to="/admin/courses"
            className="inline-flex items-center gap-1.5 px-3 py-2.5 border border-[#0F1C1A]/15 text-xs font-medium rounded-lg"
          >
            Courses CMS
          </Link>
          <Link
            to="/admin/contributions"
            className="inline-flex items-center gap-1.5 px-3 py-2.5 border border-[#0F1C1A]/15 text-xs font-medium rounded-lg"
          >
            Subject proposals
          </Link>
          <Link
            to="/admin/security"
            className="inline-flex items-center gap-1.5 px-3 py-2.5 border border-[#0F1C1A]/15 text-xs font-medium rounded-lg"
          >
            Security
          </Link>
          <Link
            to="/admin/mentor"
            className="inline-flex items-center gap-1.5 px-3 py-2.5 border border-[#0F1C1A]/15 text-xs font-medium rounded-lg"
          >
            Mentor
          </Link>
          <Link
            to="/admin/seo"
            className="inline-flex items-center gap-1.5 px-3 py-2.5 border border-[#0F1C1A]/15 text-xs font-medium rounded-lg"
          >
            Keywords
          </Link>
          <Link
            to="/admin/broadcasts"
            className="inline-flex items-center gap-1.5 px-3 py-2.5 border border-[#0F1C1A]/15 text-xs font-medium rounded-lg"
          >
            Broadcasts
          </Link>
          <Link
            to="/admin/mail"
            className="inline-flex items-center gap-1.5 px-3 py-2.5 border border-[#0F1C1A]/15 text-xs font-medium rounded-lg"
          >
            Mail center
          </Link>
          <Link
            to="/admin/create"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#0F766E] hover:bg-[#0D9488] text-[#FFFFFF] dark:bg-[#EDEDED] dark:hover:bg-[#E0DDD5] dark:text-[#0B1614] text-xs font-medium rounded-lg transition-colors"
          >
            <Plus className="w-4 h-4" strokeWidth={1.5} />
            <span>Create challenge</span>
          </Link>
        </div>
      </div>

      {/* Admin stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <div className="bg-[#FFFFFF] dark:bg-[#12201D] border border-[#0F1C1A]/12 dark:border-white/10 rounded-xl p-5">
          <h2 className="text-xs text-[#6B7C77] dark:text-[#85858B] font-medium">Challenges managed</h2>
          <p className="text-2xl font-semibold tabular mt-1 text-[#0F1C1A] dark:text-[#EDEDED]">{stats.totalComps}</p>
        </div>
        <div className="bg-[#FFFFFF] dark:bg-[#12201D] border border-[#0F1C1A]/12 dark:border-white/10 rounded-xl p-5">
          <h2 className="text-xs text-[#6B7C77] dark:text-[#85858B] font-medium">Total enrollments</h2>
          <p className="text-2xl font-semibold tabular mt-1 text-[#0F1C1A] dark:text-[#EDEDED]">{stats.totalParticipants}</p>
        </div>
        <div className="bg-[#FFFFFF] dark:bg-[#12201D] border border-[#0F1C1A]/12 dark:border-white/10 rounded-xl p-5">
          <h2 className="text-xs text-[#6B7C77] dark:text-[#85858B] font-medium">Submitted project reports</h2>
          <p className="text-2xl font-semibold tabular mt-1 text-[#0F1C1A] dark:text-[#EDEDED]">{stats.totalSubmissions}</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-[#0F1C1A]/12 dark:border-white/10 flex gap-6 text-sm font-medium">
        <button
          type="button"
          onClick={() => setActiveTab('comps')}
          className={`pb-3.5 border-b-2 transition-colors cursor-pointer ${
            activeTab === 'comps'
              ? 'border-[#1E40AF] dark:border-[#60A5FA] text-[#1E40AF] dark:text-[#60A5FA]'
              : 'border-transparent text-[#4A5C58] dark:text-[#A1A1A6] hover:text-[#0F1C1A] dark:hover:text-[#EDEDED]'
          }`}
        >
          Challenges
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('regs')}
          className={`pb-3.5 border-b-2 transition-colors cursor-pointer ${
            activeTab === 'regs'
              ? 'border-[#1E40AF] dark:border-[#60A5FA] text-[#1E40AF] dark:text-[#60A5FA]'
              : 'border-transparent text-[#4A5C58] dark:text-[#A1A1A6] hover:text-[#0F1C1A] dark:hover:text-[#EDEDED]'
          }`}
        >
          Enrolled participants
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('leaderboard')}
          className={`pb-3.5 border-b-2 transition-colors cursor-pointer ${
            activeTab === 'leaderboard'
              ? 'border-[#1E40AF] dark:border-[#60A5FA] text-[#1E40AF] dark:text-[#60A5FA]'
              : 'border-transparent text-[#4A5C58] dark:text-[#A1A1A6] hover:text-[#0F1C1A] dark:hover:text-[#EDEDED]'
          }`}
        >
          Leaderboard & stats
        </button>
      </div>

      {/* Tab: Competitions */}
      {activeTab === 'comps' && (
        <div className="bg-[#FFFFFF] dark:bg-[#12201D] border border-[#0F1C1A]/12 dark:border-white/10 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#E8F0EE]/60 dark:bg-[#1A2B27] border-b border-[#0F1C1A]/10 dark:border-white/10 text-xs font-medium text-[#4A5C58] dark:text-[#A1A1A6]">
                  <th className="py-3.5 px-6">Challenge title</th>
                  <th className="py-3.5 px-6 text-center">Format</th>
                  <th className="py-3.5 px-6 text-center">Status</th>
                  <th className="py-3.5 px-6 text-center">Deadline</th>
                  <th className="py-3.5 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#0F1C1A]/10 dark:divide-white/10 text-sm">
                {comps.map(comp => (
                  <tr key={comp.id} className="hover:bg-[#E8F0EE]/35 dark:hover:bg-[#1A2B27]/60 transition-colors">
                    <td className="py-4 px-6 font-medium text-[#0F1C1A] dark:text-[#EDEDED]">
                      {comp.title}
                    </td>
                    <td className="py-4 px-6 text-center text-[#4A5C58] dark:text-[#A1A1A6]">
                      {comp.type === 'team' ? `Team (max ${comp.max_team_size})` : 'Solo'}
                    </td>
                    <td className="py-4 px-6 text-center">
                      <select
                        value={comp.status}
                        onChange={(e) => handleUpdateStatus(comp.id, e.target.value)}
                        className="bg-[#F3F7F6] dark:bg-[#0B1614] border border-[#0F1C1A]/15 dark:border-white/12 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#0F1C1A] dark:text-[#EDEDED] focus:ring-2 focus:ring-[#1E40AF] dark:focus:ring-[#60A5FA] outline-none"
                      >
                        <option value="draft">Draft</option>
                        <option value="active">Active</option>
                        <option value="completed">Completed</option>
                      </select>
                    </td>
                    <td className="py-4 px-6 text-center font-mono text-xs text-[#4A5C58] dark:text-[#A1A1A6] tabular">
                      {new Date(comp.deadline).toLocaleDateString()}
                    </td>
                    <td className="py-4 px-6 text-right space-x-2 whitespace-nowrap">
                      <Link
                        to={`/admin/edit/${comp.id}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#1E40AF]/10 dark:bg-[#60A5FA]/15 text-[#1E40AF] dark:text-[#60A5FA] rounded-lg hover:bg-[#1E40AF]/15 dark:hover:bg-[#60A5FA]/20 text-xs font-medium transition-colors"
                        title="Edit Challenge"
                      >
                        <Edit className="w-3.5 h-3.5" strokeWidth={1.5} /> Edit
                      </Link>
                      <Link
                        to={`/admin/results/${comp.id}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#B45309]/10 dark:bg-[#D97706]/15 text-[#B45309] dark:text-[#FBBF24] rounded-lg hover:bg-[#B45309]/15 dark:hover:bg-[#D97706]/25 text-xs font-medium transition-colors"
                      >
                        <Trophy className="w-3.5 h-3.5" strokeWidth={1.5} /> Winners
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleDeleteComp(comp.id)}
                        className="p-1.5 hover:bg-red-50 dark:hover:bg-red-950/30 text-red-600 dark:text-red-400 rounded-lg transition-colors inline-flex items-center cursor-pointer"
                        title="Delete Challenge"
                      >
                        <Trash2 className="w-4 h-4" strokeWidth={1.5} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab: Registrations */}
      {activeTab === 'regs' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-[#FFFFFF] dark:bg-[#12201D] p-4 rounded-xl border border-[#0F1C1A]/12 dark:border-white/10">
            <div className="flex items-center gap-3 flex-wrap">
              <span className="text-xs font-medium text-[#4A5C58] dark:text-[#A1A1A6]">Segment filter:</span>
              <select
                value={selectedCompId}
                onChange={(e) => setSelectedCompId(e.target.value)}
                className="bg-[#F3F7F6] dark:bg-[#0B1614] border border-[#0F1C1A]/15 dark:border-white/12 rounded-lg px-3 py-2 text-xs font-medium text-[#0F1C1A] dark:text-[#EDEDED] focus:ring-2 focus:ring-[#1E40AF] dark:focus:ring-[#60A5FA] outline-none"
              >
                <option value="all">All segments</option>
                {comps.map(comp => (
                  <option key={comp.id} value={comp.id}>{comp.title}</option>
                ))}
              </select>
              <span className="font-mono text-xs text-[#6B7C77] dark:text-[#85858B] tabular">
                {visibleRegs.length} registrations
              </span>
            </div>

            <button
              type="button"
              onClick={handleExportCSV}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium rounded-lg transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" strokeWidth={1.5} />
              <span>Export CSV</span>
            </button>
          </div>

          <div className="bg-[#FFFFFF] dark:bg-[#12201D] border border-[#0F1C1A]/12 dark:border-white/10 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#E8F0EE]/60 dark:bg-[#1A2B27] border-b border-[#0F1C1A]/10 dark:border-white/10 font-medium text-[#4A5C58] dark:text-[#A1A1A6]">
                    <th className="py-3.5 px-6">Participant</th>
                    <th className="py-3.5 px-6">Competition</th>
                    <th className="py-3.5 px-6">Team name</th>
                    <th className="py-3.5 px-6">Submitted details</th>
                    <th className="py-3.5 px-6 text-right">Report file</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#0F1C1A]/10 dark:divide-white/10">
                  {visibleRegs.map(reg => (
                    <tr key={reg.id} className="hover:bg-[#E8F0EE]/35 dark:hover:bg-[#1A2B27]/60 transition-colors">
                      <td className="py-4 px-6">
                        <p className="font-semibold text-[#0F1C1A] dark:text-[#EDEDED]">{reg.profiles?.full_name}</p>
                        <p className="text-[11px] text-[#6B7C77] dark:text-[#85858B]">{reg.profiles?.email}</p>
                      </td>
                      <td className="py-4 px-6 text-[#4A5C58] dark:text-[#A1A1A6]">
                        {reg.competitions?.title}
                      </td>
                      <td className="py-4 px-6 text-[#4A5C58] dark:text-[#A1A1A6]">
                        {reg.team_name || 'Solo'}
                      </td>
                      <td className="py-4 px-6">
                        <div className="space-y-0.5 max-w-[220px] text-[11px] text-[#4A5C58] dark:text-[#A1A1A6]">
                          {Object.entries(reg.form_data || {}).map(([key, val]) => (
                            <p key={key} className="truncate">
                              <span className="font-medium text-[#0F1C1A] dark:text-[#EDEDED] capitalize">{key.replace('_', ' ')}:</span> {String(val)}
                            </p>
                          ))}
                        </div>
                      </td>
                      <td className="py-4 px-6 text-right">
                        {reg.submission_url ? (
                          <a
                            href={reg.submission_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 hover:underline font-medium"
                          >
                            <FileText className="w-4 h-4" strokeWidth={1.5} /> View PDF
                          </a>
                        ) : (
                          <span className="text-[#6B7C77] dark:text-[#85858B]">No file</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab: Leaderboard & Stats */}
      {activeTab === 'leaderboard' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-[#FFFFFF] dark:bg-[#12201D] p-4 rounded-xl border border-[#0F1C1A]/12 dark:border-white/10">
            <div className="w-full sm:max-w-xs relative">
              <Search className="w-4 h-4 text-[#6B7C77] dark:text-[#85858B] absolute left-3 top-1/2 -translate-y-1/2" strokeWidth={1.5} />
              <input
                type="text"
                value={leaderboardSearch}
                onChange={(e) => setLeaderboardSearch(e.target.value)}
                placeholder="Search by name or email..."
                className="w-full bg-[#F3F7F6] dark:bg-[#0B1614] border border-[#0F1C1A]/15 dark:border-white/12 rounded-lg pl-9 pr-3 py-2 text-xs outline-none focus:ring-2 focus:ring-[#1E40AF] dark:focus:ring-[#60A5FA] text-[#0F1C1A] dark:text-[#EDEDED]"
              />
            </div>
            <div className="font-mono text-xs text-[#4A5C58] dark:text-[#A1A1A6] tabular">
              {leaderboard.length} ranked competitors
            </div>
          </div>

          <div className="bg-[#FFFFFF] dark:bg-[#12201D] border border-[#0F1C1A]/12 dark:border-white/10 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#E8F0EE]/60 dark:bg-[#1A2B27] border-b border-[#0F1C1A]/10 dark:border-white/10 font-medium text-[#4A5C58] dark:text-[#A1A1A6]">
                    <th className="py-3.5 px-6 text-center w-16">Rank</th>
                    <th className="py-3.5 px-6">Competitor (click for history)</th>
                    <th className="py-3.5 px-6 text-center w-32">Participations</th>
                    <th className="py-3.5 px-6 text-center w-24">Wins</th>
                    <th className="py-3.5 px-6 text-right w-32">Points</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#0F1C1A]/10 dark:divide-white/10">
                  {filteredLeaderboard.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="px-6 py-12 text-center text-[#6B7C77] dark:text-[#85858B]">
                        No competitors found matching your search.
                      </td>
                    </tr>
                  ) : (
                    filteredLeaderboard.map((u, idx) => {
                      const rank = idx + 1;
                      return (
                        <tr
                          key={u.id}
                          onClick={() => setSelectedUser(u)}
                          className="hover:bg-[#E8F0EE]/35 dark:hover:bg-[#1A2B27]/60 transition-colors cursor-pointer"
                        >
                          <td className="py-4 px-6 text-center font-mono font-semibold tabular">
                            {rank <= 3 ? (
                              <span className={`inline-flex px-2 py-0.5 rounded text-[11px] ${
                                rank === 1
                                  ? 'bg-[#B45309]/15 text-[#92400E] dark:bg-[#D97706]/20 dark:text-[#FBBF24]'
                                  : 'bg-[#E8F0EE] text-[#0F1C1A] dark:bg-[#1A2B27] dark:text-[#EDEDED]'
                              }`}>
                                #{String(rank).padStart(2, '0')}
                              </span>
                            ) : (
                              <span className="text-[#6B7C77] dark:text-[#85858B]">#{String(rank).padStart(2, '0')}</span>
                            )}
                          </td>
                          <td className="py-4 px-6">
                            <div className="flex items-center gap-3">
                              {u.avatar ? (
                                <img src={u.avatar} alt={u.name} className="w-8 h-8 rounded-full border border-[#0F1C1A]/12 dark:border-white/10" />
                              ) : (
                                <div className="w-8 h-8 bg-[#E8F0EE] dark:bg-[#1A2B27] text-[#1E40AF] dark:text-[#60A5FA] rounded-full flex items-center justify-center font-semibold text-xs uppercase">
                                  {u.name.charAt(0)}
                                </div>
                              )}
                              <div>
                                <p className="font-semibold text-[#0F1C1A] dark:text-[#EDEDED]">{u.name}</p>
                                <p className="text-[11px] text-[#6B7C77] dark:text-[#85858B]">{u.email}</p>
                              </div>
                            </div>
                          </td>
                          <td className="py-4 px-6 text-center font-mono tabular text-[#4A5C58] dark:text-[#A1A1A6]">{u.participations}</td>
                          <td className="py-4 px-6 text-center">
                            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30 px-2 py-0.5 rounded text-[11px] font-mono font-medium tabular">
                              <Award className="w-3 h-3" strokeWidth={1.5} /> {u.wins}
                            </span>
                          </td>
                          <td className="py-4 px-6 text-right font-mono font-semibold text-[#1E40AF] dark:text-[#60A5FA] text-sm tabular">
                            {u.points} <span className="text-[10px] text-[#6B7C77] dark:text-[#85858B] ml-0.5">pts</span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Competitor History Modal */}
      {selectedUser && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#FFFFFF] dark:bg-[#12201D] border border-[#0F1C1A]/15 dark:border-white/12 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl">
            <div className="p-6 border-b border-[#0F1C1A]/10 dark:border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-3">
                {selectedUser.avatar ? (
                  <img src={selectedUser.avatar} alt={selectedUser.name} className="w-11 h-11 rounded-full border border-[#0F1C1A]/12 dark:border-white/10" />
                ) : (
                  <div className="w-11 h-11 bg-[#E8F0EE] dark:bg-[#1A2B27] text-[#1E40AF] dark:text-[#60A5FA] rounded-full flex items-center justify-center font-semibold text-base uppercase">
                    {selectedUser.name.charAt(0)}
                  </div>
                )}
                <div>
                  <h3 className="font-display text-xl font-medium text-[#0F1C1A] dark:text-[#EDEDED]">{selectedUser.name}</h3>
                  <p className="text-xs text-[#6B7C77] dark:text-[#85858B]">{selectedUser.email}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                className="p-1.5 hover:bg-[#E8F0EE] dark:hover:bg-[#1A2B27] text-[#4A5C58] dark:text-[#A1A1A6] rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" strokeWidth={1.5} />
              </button>
            </div>

            <div className="p-6 space-y-6 max-h-[60vh] overflow-y-auto">
              <div className="grid grid-cols-3 gap-4 text-center">
                <div className="bg-[#F3F7F6] dark:bg-[#0B1614] p-3 rounded-xl border border-[#0F1C1A]/10 dark:border-white/10">
                  <span className="text-xs text-[#6B7C77] dark:text-[#85858B] block">Points</span>
                  <span className="font-mono text-xl font-semibold text-[#1E40AF] dark:text-[#60A5FA] tabular">{selectedUser.points}</span>
                </div>
                <div className="bg-[#F3F7F6] dark:bg-[#0B1614] p-3 rounded-xl border border-[#0F1C1A]/10 dark:border-white/10">
                  <span className="text-xs text-[#6B7C77] dark:text-[#85858B] block">Joined</span>
                  <span className="font-mono text-xl font-semibold text-[#0F1C1A] dark:text-[#EDEDED] tabular">{selectedUser.participations}</span>
                </div>
                <div className="bg-[#F3F7F6] dark:bg-[#0B1614] p-3 rounded-xl border border-[#0F1C1A]/10 dark:border-white/10">
                  <span className="text-xs text-[#6B7C77] dark:text-[#85858B] block">Wins</span>
                  <span className="font-mono text-xl font-semibold text-emerald-700 dark:text-emerald-400 tabular">{selectedUser.wins}</span>
                </div>
              </div>

              <div className="space-y-3">
                <h4 className="text-xs font-medium text-[#6B7C77] dark:text-[#85858B]">Challenge participation history</h4>

                {selectedUser.history.length === 0 ? (
                  <p className="text-xs text-[#6B7C77] dark:text-[#85858B]">No registrations found for this user.</p>
                ) : (
                  <div className="space-y-2">
                    {selectedUser.history.map((hist, index) => {
                      const isWin = hist.status === 'winner' || hist.status === 'runner_up';
                      return (
                        <div
                          key={index}
                          className="flex items-center justify-between p-3 bg-[#F3F7F6] dark:bg-[#0B1614] border border-[#0F1C1A]/10 dark:border-white/10 rounded-lg"
                        >
                          <div className="min-w-0 flex-1 pr-3">
                            <p className="text-xs font-semibold text-[#0F1C1A] dark:text-[#EDEDED] truncate">{hist.compTitle}</p>
                            <p className="text-[11px] text-[#6B7C77] dark:text-[#85858B] mt-0.5 capitalize">Status: {hist.status.replace('_', ' ')}</p>
                          </div>
                          {isWin ? (
                            <span className="inline-flex items-center gap-1 text-[11px] bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 px-2 py-0.5 rounded font-medium shrink-0 tabular">
                              <Award className="w-3.5 h-3.5" strokeWidth={1.5} /> Rank {hist.placement}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] bg-[#E8F0EE] dark:bg-[#1A2B27] text-[#4A5C58] dark:text-[#A1A1A6] px-2 py-0.5 rounded font-medium shrink-0">
                              Participant
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <div className="p-4 bg-[#F3F7F6] dark:bg-[#0B1614] border-t border-[#0F1C1A]/10 dark:border-white/10 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                className="px-4 py-2 bg-[#E8F0EE] hover:bg-[#E5DEC9] dark:bg-[#1A2B27] dark:hover:bg-[#2E2E32] text-[#0F1C1A] dark:text-[#EDEDED] text-xs font-medium rounded-lg transition-colors cursor-pointer"
              >
                Close profile
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
