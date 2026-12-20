import React, { useEffect, useState } from 'react';
import { Award, Search } from 'lucide-react';
import useDocumentMetadata from '../hooks/useDocumentMetadata';

export default function GlobalLeaderboard() {
  useDocumentMetadata({
    title: 'Leaderboard',
    description: 'Track scores and rankings from SRLeague student challenges.',
    canonicalUrl: 'https://www.catalyst-smart-classroom.me/competition.html#/leaderboard'
  });

  const [leaderboard, setLeaderboard] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  useEffect(() => {
    async function loadLeaderboard() {
      try {
        setLoading(true);
        const res = await fetch('/api/leaderboard');
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Leaderboard could not be loaded');
        setLeaderboard(Array.isArray(data.leaderboard) ? data.leaderboard : []);
      } catch (err) {
        console.error('Error calculating leaderboard:', err.message);
      } finally {
        setLoading(false);
      }
    }

    loadLeaderboard();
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
        <div className="w-7 h-7 border-2 border-[#0F766E] dark:border-[#2DD4BF] border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      {/* Page header */}
      <div className="space-y-2 border-b border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 pb-6">
        <h1 className="font-display text-[32px] sm:text-[40px] text-[#0F1C1A] dark:text-[#EDEDED] leading-tight tracking-[-0.02em]">
          Global leaderboard
        </h1>
        <p className="text-[14px] text-[#4A5C58] dark:text-[#A1A1A6] max-w-2xl">
          Scores are tallied from completed challenges: participation (+10 pts), champion (+100 pts), 1st runner up (+60 pts), and 2nd runner up (+40 pts).
        </p>
      </div>

      {/* Control bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="w-full sm:max-w-xs relative">
          <Search className="w-4 h-4 text-[#6B7C77] dark:text-[#85858B] absolute left-3 top-1/2 -translate-y-1/2" strokeWidth={1.5} />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search participants"
            className="w-full h-10 bg-[#FFFFFF] dark:bg-[#12201D] border border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 rounded-[8px] pl-9 pr-3 text-[14px] outline-none focus:border-[#0F766E] dark:focus:border-[#2DD4BF] text-[#0F1C1A] dark:text-[#EDEDED]"
          />
        </div>
        <div className="font-mono text-[12px] text-[#6B7C77] dark:text-[#85858B] tabular">
          Total competitors: {leaderboard.length}
        </div>
      </div>

      {/* Leaderboard table */}
      <div className="bg-[#FFFFFF] dark:bg-[#12201D] border border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 rounded-[12px] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#E8F0EE]/70 dark:bg-[#1A2B27] border-b border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 text-[13px] font-medium text-[#4A5C58] dark:text-[#A1A1A6]">
                <th className="px-5 py-3 text-center w-16">Rank</th>
                <th className="px-5 py-3">Competitor</th>
                <th className="px-5 py-3 text-right w-32">Participations</th>
                <th className="px-5 py-3 text-right w-24">Wins</th>
                <th className="px-5 py-3 text-right w-32 pr-6">Points</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#0F1C1A]/8 dark:divide-[#EDEDED]/8 text-[14px]">
              {paginatedLeaderboard.length === 0 ? (
                <tr>
                  <td colSpan="5" className="px-5 py-10 text-center text-[#6B7C77] dark:text-[#85858B]">
                    No competitors matched your search
                  </td>
                </tr>
              ) : (
                paginatedLeaderboard.map((user, idx) => {
                  const rank = (currentPage - 1) * ITEMS_PER_PAGE + idx + 1;
                  const isTopThree = rank <= 3;
                  return (
                    <tr key={idx} className="hover:bg-[#F3F7F6] dark:hover:bg-[#1A2B27]/60 transition-colors">
                      <td className="px-5 py-3.5 text-center">
                        <span className={`inline-flex items-center justify-center min-w-[28px] h-7 px-1.5 rounded-[6px] font-mono text-[12px] font-medium tabular ${
                          rank === 1
                            ? 'bg-[#B45309]/15 text-[#B45309] dark:bg-[#D97706]/20 dark:text-[#D97706]'
                            : isTopThree
                            ? 'bg-[#E8F0EE] text-[#0F1C1A] dark:bg-[#1A2B27] dark:text-[#EDEDED]'
                            : 'text-[#6B7C77] dark:text-[#85858B]'
                        }`}>
                          {String(rank).padStart(2, '0')}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          {user.avatar ? (
                            <img src={user.avatar} alt={user.name} className="w-8 h-8 rounded-full border border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 object-cover" />
                          ) : (
                            <div className="w-8 h-8 bg-[#0F766E]/10 dark:bg-[#2DD4BF]/15 text-[#0F766E] dark:text-[#2DD4BF] rounded-full flex items-center justify-center font-medium text-[12px] uppercase">
                              {user.name.charAt(0)}
                            </div>
                          )}
                          <span className="font-medium text-[#0F1C1A] dark:text-[#EDEDED]">{user.name}</span>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono text-[13px] text-[#4A5C58] dark:text-[#A1A1A6] tabular">
                        {user.participations}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <span className="inline-flex items-center gap-1 font-mono text-[12px] text-[#16A34A] dark:text-[#4CC38A] bg-[#16A34A]/10 dark:bg-[#4CC38A]/15 px-2 py-0.5 rounded-[4px] tabular">
                          <Award className="w-3.5 h-3.5" strokeWidth={1.5} /> {user.wins}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right pr-6 font-mono font-medium text-[#0F766E] dark:text-[#2DD4BF] tabular">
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
          <div className="flex items-center justify-between border-t border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 px-5 py-3.5 bg-[#F3F7F6]/60 dark:bg-[#0B1614]">
            <button
              onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
              disabled={currentPage === 1}
              className="h-8 px-3 bg-[#FFFFFF] dark:bg-[#12201D] border border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 text-[13px] font-medium rounded-[6px] text-[#4A5C58] dark:text-[#A1A1A6] hover:text-[#0F1C1A] dark:hover:text-[#EDEDED] disabled:opacity-40 transition-colors cursor-pointer"
            >
              Previous
            </button>
            <span className="font-mono text-[12px] text-[#6B7C77] dark:text-[#85858B] tabular">
              Page {currentPage} of {totalPages}
            </span>
            <button
              onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
              disabled={currentPage === totalPages}
              className="h-8 px-3 bg-[#FFFFFF] dark:bg-[#12201D] border border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 text-[13px] font-medium rounded-[6px] text-[#4A5C58] dark:text-[#A1A1A6] hover:text-[#0F1C1A] dark:hover:text-[#EDEDED] disabled:opacity-40 transition-colors cursor-pointer"
            >
              Next
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
