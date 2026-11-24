import React, { useEffect, useState } from 'react';
import { supabase } from '../utils/supabase';
import { Award, Search } from 'lucide-react';
import useDocumentMetadata from '../hooks/useDocumentMetadata';

export default function GlobalLeaderboard() {
  useDocumentMetadata({
    title: 'Global Leaderboard - Catalyst Challenges',
    description: 'Track candidate scores and rankings based on completed academic research and robotics segments.',
    canonicalUrl: 'https://www.catalyst-smart-classroom.me/competition.html#/leaderboard'
  });

  const [leaderboard, setLeaderboard] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  useEffect(() => {
    async function calculateScores() {
      try {
        setLoading(true);

        const { data: allProfiles, error: profErr } = await supabase
          .from('profiles')
          .select('id, full_name, email, avatar_url');

        if (profErr) throw profErr;

        const { data: regs, error: regsErr } = await supabase
          .from('registrations')
          .select(`
            id,
            status,
            placement,
            user_id,
            team_name,
            profiles (
              full_name,
              avatar_url,
              email
            ),
            competitions (
              type,
              ranking_structure
            ),
            team_members (
              member_name,
              member_email
            )
          `);

        if (regsErr) throw regsErr;

        const userScores = {};

        const addPoints = (userId, name, email, avatar, isWin, placementVal, compObj) => {
          if (!userId) return;
          if (!userScores[userId]) {
            userScores[userId] = {
              name: name || email?.split('@')[0] || 'Anonymous User',
              avatar: avatar || null,
              email: email || '',
              participations: 0,
              wins: 0,
              points: 0
            };
          }

          userScores[userId].participations += 1;
          userScores[userId].points += 10;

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
              if (placementVal === 1) userScores[userId].points += 100;
              else if (placementVal === 2) userScores[userId].points += 60;
              else if (placementVal === 3) userScores[userId].points += 40;
            }
          }
        };

        regs.forEach(reg => {
          const isWin = reg.status === 'winner' || reg.status === 'runner_up';
          const placementVal = reg.placement;

          const leaderProfile = reg.profiles;
          if (leaderProfile) {
            addPoints(
              reg.user_id,
              leaderProfile.full_name,
              leaderProfile.email,
              leaderProfile.avatar_url,
              isWin,
              placementVal,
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
                    reg.competitions
                  );
                }
              }
            });
          }
        });

        const sorted = Object.values(userScores)
          .map(({ email, ...rest }) => rest)
          .sort((a, b) => b.points - a.points);
        setLeaderboard(sorted);
      } catch (err) {
        console.error('Error calculating leaderboard:', err.message);
      } finally {
        setLoading(false);
      }
    }

    calculateScores();
  }, []);

  const filteredLeaderboard = leaderboard.filter(user =>
    user.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm]);

  const totalPages = Math.ceil(filteredLeaderboard.length / ITEMS_PER_PAGE);
  const paginatedLeaderboard = filteredLeaderboard.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="w-7 h-7 border-2 border-[#1E40AF] dark:border-[#60A5FA] border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      {/* Page header */}
      <div className="space-y-2 border-b border-[#1F1B16]/10 dark:border-[#EDEDED]/10 pb-6">
        <h1 className="font-display text-[32px] sm:text-[40px] text-[#1F1B16] dark:text-[#EDEDED] leading-tight tracking-[-0.02em]">
          Global leaderboard
        </h1>
        <p className="text-[14px] text-[#5E554A] dark:text-[#A1A1A6] max-w-2xl">
          Scores are tallied from completed challenges: participation (+10 pts), champion (+100 pts), 1st runner up (+60 pts), and 2nd runner up (+40 pts).
        </p>
      </div>

      {/* Control bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="w-full sm:max-w-xs relative">
          <Search className="w-4 h-4 text-[#7B7266] dark:text-[#85858B] absolute left-3 top-1/2 -translate-y-1/2" strokeWidth={1.5} />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search participants"
            className="w-full h-10 bg-[#FDFBF7] dark:bg-[#19191B] border border-[#1F1B16]/10 dark:border-[#EDEDED]/10 rounded-[8px] pl-9 pr-3 text-[14px] outline-none focus:border-[#1E40AF] dark:focus:border-[#60A5FA] text-[#1F1B16] dark:text-[#EDEDED]"
          />
        </div>
        <div className="font-mono text-[12px] text-[#7B7266] dark:text-[#85858B] tabular">
          Total competitors: {leaderboard.length}
        </div>
      </div>

      {/* Leaderboard table */}
      <div className="bg-[#FDFBF7] dark:bg-[#19191B] border border-[#1F1B16]/10 dark:border-[#EDEDED]/10 rounded-[12px] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#EFE9DF]/70 dark:bg-[#232325] border-b border-[#1F1B16]/10 dark:border-[#EDEDED]/10 text-[13px] font-medium text-[#5E554A] dark:text-[#A1A1A6]">
                <th className="px-5 py-3 text-center w-16">Rank</th>
                <th className="px-5 py-3">Competitor</th>
                <th className="px-5 py-3 text-right w-32">Participations</th>
                <th className="px-5 py-3 text-right w-24">Wins</th>
                <th className="px-5 py-3 text-right w-32 pr-6">Points</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1F1B16]/8 dark:divide-[#EDEDED]/8 text-[14px]">
              {paginatedLeaderboard.length === 0 ? (
                <tr>
                  <td colSpan="5" className="px-5 py-10 text-center text-[#7B7266] dark:text-[#85858B]">
                    No competitors matched your search
                  </td>
                </tr>
              ) : (
                paginatedLeaderboard.map((user, idx) => {
                  const rank = (currentPage - 1) * ITEMS_PER_PAGE + idx + 1;
                  const isTopThree = rank <= 3;
                  return (
                    <tr key={idx} className="hover:bg-[#F7F4EE] dark:hover:bg-[#232325]/60 transition-colors">
                      <td className="px-5 py-3.5 text-center">
                        <span className={`inline-flex items-center justify-center min-w-[28px] h-7 px-1.5 rounded-[6px] font-mono text-[12px] font-medium tabular ${
                          rank === 1
                            ? 'bg-[#B45309]/15 text-[#B45309] dark:bg-[#D97706]/20 dark:text-[#D97706]'
                            : isTopThree
                            ? 'bg-[#EFE9DF] text-[#1F1B16] dark:bg-[#232325] dark:text-[#EDEDED]'
                            : 'text-[#7B7266] dark:text-[#85858B]'
                        }`}>
                          {String(rank).padStart(2, '0')}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          {user.avatar ? (
                            <img src={user.avatar} alt={user.name} className="w-8 h-8 rounded-full border border-[#1F1B16]/10 dark:border-[#EDEDED]/10 object-cover" />
                          ) : (
                            <div className="w-8 h-8 bg-[#1E40AF]/10 dark:bg-[#60A5FA]/15 text-[#1E40AF] dark:text-[#60A5FA] rounded-full flex items-center justify-center font-medium text-[12px] uppercase">
                              {user.name.charAt(0)}
                            </div>
                          )}
                          <span className="font-medium text-[#1F1B16] dark:text-[#EDEDED]">{user.name}</span>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono text-[13px] text-[#5E554A] dark:text-[#A1A1A6] tabular">
                        {user.participations}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <span className="inline-flex items-center gap-1 font-mono text-[12px] text-[#16A34A] dark:text-[#4CC38A] bg-[#16A34A]/10 dark:bg-[#4CC38A]/15 px-2 py-0.5 rounded-[4px] tabular">
                          <Award className="w-3.5 h-3.5" strokeWidth={1.5} /> {user.wins}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right pr-6 font-mono font-medium text-[#1E40AF] dark:text-[#60A5FA] tabular">
                        {user.points}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-[#1F1B16]/10 dark:border-[#EDEDED]/10 px-5 py-3.5 bg-[#F7F4EE]/60 dark:bg-[#141415]">
            <button
              onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
              disabled={currentPage === 1}
              className="h-8 px-3 bg-[#FDFBF7] dark:bg-[#19191B] border border-[#1F1B16]/10 dark:border-[#EDEDED]/10 text-[13px] font-medium rounded-[6px] text-[#5E554A] dark:text-[#A1A1A6] hover:text-[#1F1B16] dark:hover:text-[#EDEDED] disabled:opacity-40 transition-colors cursor-pointer"
            >
              Previous
            </button>
            <span className="font-mono text-[12px] text-[#7B7266] dark:text-[#85858B] tabular">
              Page {currentPage} of {totalPages}
            </span>
            <button
              onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
              disabled={currentPage === totalPages}
              className="h-8 px-3 bg-[#FDFBF7] dark:bg-[#19191B] border border-[#1F1B16]/10 dark:border-[#EDEDED]/10 text-[13px] font-medium rounded-[6px] text-[#5E554A] dark:text-[#A1A1A6] hover:text-[#1F1B16] dark:hover:text-[#EDEDED] disabled:opacity-40 transition-colors cursor-pointer"
            >
              Next
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
