import React, { useEffect, useState, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import { supabase } from '../utils/supabase';
import {
  Trophy,
  Award,
  Medal,
  ArrowLeft,
  Search,
  Filter,
  Users,
  User,
  FileText,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Clock,
  AlertCircle,
  X,
  RotateCcw,
  Eye
} from 'lucide-react';

export default function AdminResults() {
  const { id } = useParams();
  const [comp, setComp] = useState(null);
  const [regs, setRegs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);
  const [error, setError] = useState('');
  const [toastMessage, setToastMessage] = useState(null);

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('default');

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Modal Detail State
  const [activeInspectReg, setActiveInspectReg] = useState(null);

  useEffect(() => {
    async function fetchData() {
      try {
        setLoading(true);
        const { data: compData, error: compErr } = await supabase
          .from('competitions')
          .select('*')
          .eq('id', id)
          .maybeSingle();

        if (compErr) throw compErr;
        setComp(compData);

        const { data: regsData, error: regsErr } = await supabase
          .from('registrations')
          .select(`
            *,
            profiles (
              full_name,
              avatar_url
            )
          `)
          .eq('competition_id', id)
          .order('created_at', { ascending: false });

        if (regsErr) throw regsErr;
        setRegs(regsData || []);
      } catch (err) {
        console.error('Error fetching data:', err.message);
        setError('Could not load participants list.');
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, [id]);

  const showToast = (msg, type = 'success') => {
    setToastMessage({ msg, type });
    setTimeout(() => {
      setToastMessage(null);
    }, 3500);
  };

  const getRanks = useMemo(() => {
    if (comp && comp.ranking_structure && Array.isArray(comp.ranking_structure) && comp.ranking_structure.length > 0) {
      return comp.ranking_structure;
    }
    return [
      { placement: 1, title: 'Champion', points: 100 },
      { placement: 2, title: '1st Runner Up', points: 60 },
      { placement: 3, title: '2nd Runner Up', points: 40 }
    ];
  }, [comp]);

  const declareWinner = async (regId, placement) => {
    setUpdatingId(regId);
    try {
      const targetPlacement = Number(placement);
      const rankObj = getRanks.find(r => r.placement === targetPlacement);
      const statusMap = targetPlacement === 1 ? 'winner' : 'runner_up';

      const { error: resetErr } = await supabase
        .from('registrations')
        .update({
          status: 'submitted',
          placement: null
        })
        .eq('competition_id', id)
        .eq('placement', targetPlacement);

      if (resetErr) throw resetErr;

      const { error: updateErr } = await supabase
        .from('registrations')
        .update({
          status: statusMap,
          placement: targetPlacement
        })
        .eq('id', regId);

      if (updateErr) throw updateErr;

      setRegs(prev => prev.map(r => {
        if (r.id === regId) {
          return { ...r, status: statusMap, placement: targetPlacement };
        }
        if (r.placement === targetPlacement && r.id !== regId) {
          return { ...r, status: 'submitted', placement: null };
        }
        return r;
      }));

      showToast(`Assigned ${rankObj?.title || `Rank #${targetPlacement}`}`);
    } catch (err) {
      showToast(err.message || 'Failed to update result.', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  const resetResult = async (regId) => {
    setUpdatingId(regId);
    try {
      const { error } = await supabase
        .from('registrations')
        .update({
          status: 'submitted',
          placement: null
        })
        .eq('id', regId);

      if (error) throw error;
      setRegs(prev => prev.map(r => r.id === regId ? { ...r, status: 'submitted', placement: null } : r));
      showToast('Rank removed.');
    } catch (err) {
      showToast(err.message || 'Failed to reset result.', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  const totalCount = regs.length;
  const submittedCount = regs.filter(r => Boolean(r.submission_url)).length;
  const rankedCount = regs.filter(r => r.placement != null).length;
  const unrankedCount = totalCount - rankedCount;
  const pendingCount = totalCount - submittedCount;

  const filteredRegs = useMemo(() => {
    return regs.filter(reg => {
      if (statusFilter === 'submitted' && !reg.submission_url) return false;
      if (statusFilter === 'ranked' && reg.placement == null) return false;
      if (statusFilter === 'unranked' && reg.placement != null) return false;
      if (statusFilter === 'pending' && Boolean(reg.submission_url)) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const teamName = (reg.team_name || '').toLowerCase();
        const leaderName = (reg.profiles?.full_name || '').toLowerCase();
        const memberNames = Array.isArray(reg.team_members)
          ? reg.team_members.map(m => (m.name || '') + ' ' + (m.email || '')).join(' ').toLowerCase()
          : '';

        if (!teamName.includes(q) && !leaderName.includes(q) && !memberNames.includes(q)) {
          return false;
        }
      }

      return true;
    }).sort((a, b) => {
      if (sortBy === 'placement') {
        if (a.placement != null && b.placement != null) return a.placement - b.placement;
        if (a.placement != null) return -1;
        if (b.placement != null) return 1;
        return 0;
      }
      if (sortBy === 'name_asc') {
        const nameA = comp?.type === 'team' ? (a.team_name || '') : (a.profiles?.full_name || '');
        const nameB = comp?.type === 'team' ? (b.team_name || '') : (b.profiles?.full_name || '');
        return nameA.localeCompare(nameB);
      }
      if (sortBy === 'newest') {
        return new Date(b.created_at || 0) - new Date(a.created_at || 0);
      }
      if (sortBy === 'oldest') {
        return new Date(a.created_at || 0) - new Date(b.created_at || 0);
      }
      if (a.placement != null && b.placement != null) return a.placement - b.placement;
      if (a.placement != null) return -1;
      if (b.placement != null) return 1;
      return new Date(b.created_at || 0) - new Date(a.created_at || 0);
    });
  }, [regs, statusFilter, searchQuery, sortBy, comp]);

  const totalPages = pageSize === 'all' ? 1 : Math.max(1, Math.ceil(filteredRegs.length / (typeof pageSize === 'number' ? pageSize : 10)));
  const paginatedRegs = useMemo(() => {
    if (pageSize === 'all') return filteredRegs;
    const start = (currentPage - 1) * pageSize;
    return filteredRegs.slice(start, start + pageSize);
  }, [filteredRegs, currentPage, pageSize]);

  const handlePageChange = (newPage) => {
    if (newPage >= 1 && newPage <= totalPages) {
      setCurrentPage(newPage);
      window.scrollTo({ top: 200, behavior: 'smooth' });
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3">
        <div className="w-8 h-8 border-2 border-[#1E40AF] dark:border-[#60A5FA] border-t-transparent rounded-full animate-spin" />
        <p className="text-xs font-medium text-[#7B7266] dark:text-[#85858B]">Loading challenge entries...</p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Toast Notification */}
      {toastMessage && (
        <div className={`fixed bottom-6 right-6 z-50 flex items-center gap-2 px-4 py-2.5 rounded-lg shadow-lg border text-xs font-medium ${
          toastMessage.type === 'error'
            ? 'bg-red-600 text-white border-red-700'
            : 'bg-[#1F1B16] text-[#FDFBF7] dark:bg-[#EDEDED] dark:text-[#141415] border-transparent'
        }`}>
          {toastMessage.type === 'error'
            ? <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.5} />
            : <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400 dark:text-emerald-600" strokeWidth={1.5} />}
          <span>{toastMessage.msg}</span>
        </div>
      )}

      {/* Header & Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#1F1B16]/12 dark:border-white/10 pb-6">
        <div className="space-y-1.5">
          <Link
            to="/admin"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1E40AF] dark:text-[#60A5FA] hover:underline mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} /> Back to console
          </Link>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="font-display text-2xl sm:text-3xl font-medium text-[#1F1B16] dark:text-[#EDEDED] tracking-tight">
              Declare challenge results
            </h1>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-medium bg-[#EFE9DF] dark:bg-[#232325] text-[#1F1B16] dark:text-[#EDEDED]">
              {comp?.type === 'team' ? <Users className="w-3.5 h-3.5" strokeWidth={1.5} /> : <User className="w-3.5 h-3.5" strokeWidth={1.5} />}
              {comp?.type === 'team' ? 'Team challenge' : 'Solo challenge'}
            </span>
            <span className={`px-2.5 py-0.5 rounded-md text-xs font-medium capitalize ${
              comp?.status === 'completed'
                ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400'
                : 'bg-amber-50 dark:bg-amber-950/30 text-[#B45309] dark:text-[#FBBF24]'
            }`}>
              {comp?.status || 'active'}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-[#5E554A] dark:text-[#A1A1A6]">
            Review submitted project PDF files and assign final standings for <strong className="text-[#1F1B16] dark:text-[#EDEDED] font-semibold">{comp?.title}</strong>.
          </p>
        </div>

        <Link
          to={`/${id}`}
          target="_blank"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#FDFBF7] dark:bg-[#19191B] border border-[#1F1B16]/15 dark:border-white/12 hover:border-[#1E40AF] dark:hover:border-[#60A5FA] rounded-lg text-xs font-medium text-[#1F1B16] dark:text-[#EDEDED] transition-colors shrink-0"
        >
          <ExternalLink className="w-3.5 h-3.5 text-[#1E40AF] dark:text-[#60A5FA]" strokeWidth={1.5} />
          <span>Public challenge page</span>
        </Link>
      </div>

      {error && (
        <div className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-red-700 dark:text-red-400 rounded-lg p-3.5 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.5} />
          <span>{error}</span>
        </div>
      )}

      {/* Overview Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#FDFBF7] dark:bg-[#19191B] border border-[#1F1B16]/12 dark:border-white/10 rounded-xl p-4 sm:p-5 space-y-1.5">
          <div className="flex items-center justify-between text-[#7B7266] dark:text-[#85858B]">
            <span className="text-xs font-medium">Total enrolled</span>
            <Users className="w-4 h-4 text-[#1E40AF] dark:text-[#60A5FA]" strokeWidth={1.5} />
          </div>
          <p className="text-2xl sm:text-3xl font-semibold tabular text-[#1F1B16] dark:text-[#EDEDED]">{totalCount}</p>
          <p className="text-xs text-[#7B7266] dark:text-[#85858B]">Participants & teams</p>
        </div>

        <div className="bg-[#FDFBF7] dark:bg-[#19191B] border border-[#1F1B16]/12 dark:border-white/10 rounded-xl p-4 sm:p-5 space-y-1.5">
          <div className="flex items-center justify-between text-[#7B7266] dark:text-[#85858B]">
            <span className="text-xs font-medium">Reports submitted</span>
            <FileText className="w-4 h-4 text-emerald-700 dark:text-emerald-400" strokeWidth={1.5} />
          </div>
          <p className="text-2xl sm:text-3xl font-semibold tabular text-emerald-700 dark:text-emerald-400">
            {submittedCount}{' '}
            <span className="text-xs text-[#7B7266] dark:text-[#85858B] font-mono">
              ({totalCount > 0 ? Math.round((submittedCount / totalCount) * 100) : 0}%)
            </span>
          </p>
          <p className="text-xs text-[#7B7266] dark:text-[#85858B] tabular">{pendingCount} pending submission</p>
        </div>

        <div className="bg-[#FDFBF7] dark:bg-[#19191B] border border-[#1F1B16]/12 dark:border-white/10 rounded-xl p-4 sm:p-5 space-y-1.5">
          <div className="flex items-center justify-between text-[#7B7266] dark:text-[#85858B]">
            <span className="text-xs font-medium">Ranks assigned</span>
            <Trophy className="w-4 h-4 text-[#B45309] dark:text-[#D97706]" strokeWidth={1.5} />
          </div>
          <p className="text-2xl sm:text-3xl font-semibold tabular text-[#B45309] dark:text-[#FBBF24]">
            {rankedCount} <span className="text-xs text-[#7B7266] dark:text-[#85858B] font-mono">/ {getRanks.length}</span>
          </p>
          <p className="text-xs text-[#7B7266] dark:text-[#85858B] tabular">
            {getRanks.length - rankedCount > 0 ? `${getRanks.length - rankedCount} ranks remaining` : 'All ranks assigned'}
          </p>
        </div>

        <div className="bg-[#FDFBF7] dark:bg-[#19191B] border border-[#1F1B16]/12 dark:border-white/10 rounded-xl p-4 sm:p-5 space-y-1.5">
          <div className="flex items-center justify-between text-[#7B7266] dark:text-[#85858B]">
            <span className="text-xs font-medium">Unranked pool</span>
            <Medal className="w-4 h-4 text-[#5E554A] dark:text-[#A1A1A6]" strokeWidth={1.5} />
          </div>
          <p className="text-2xl sm:text-3xl font-semibold tabular text-[#1F1B16] dark:text-[#EDEDED]">{unrankedCount}</p>
          <p className="text-xs text-[#7B7266] dark:text-[#85858B]">Eligible for placement</p>
        </div>
      </div>

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Sticky Sidebar */}
        <aside className="lg:col-span-4 space-y-4 lg:sticky lg:top-24">
          <div className="bg-[#FDFBF7] dark:bg-[#19191B] border border-[#1F1B16]/12 dark:border-white/10 rounded-xl p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-[#1F1B16]/10 dark:border-white/10 pb-3.5">
              <div className="flex items-center gap-2">
                <Trophy className="w-4 h-4 text-[#B45309] dark:text-[#D97706]" strokeWidth={1.5} />
                <h2 className="font-semibold text-sm text-[#1F1B16] dark:text-[#EDEDED]">Rankings standings</h2>
              </div>
              <span className="font-mono text-xs font-medium px-2 py-0.5 rounded bg-[#EFE9DF] dark:bg-[#232325] text-[#5E554A] dark:text-[#A1A1A6] tabular">
                {rankedCount}/{getRanks.length}
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="w-full bg-[#EFE9DF] dark:bg-[#232325] rounded-full h-1.5 overflow-hidden">
                <div
                  className="bg-[#1E40AF] dark:bg-[#60A5FA] h-full transition-all duration-500"
                  style={{ width: `${getRanks.length > 0 ? (rankedCount / getRanks.length) * 100 : 0}%` }}
                />
              </div>
              <p className="text-[11px] font-mono text-[#7B7266] dark:text-[#85858B] text-right tabular">
                {Math.round(getRanks.length > 0 ? (rankedCount / getRanks.length) * 100 : 0)}% completed
              </p>
            </div>

            <div className="space-y-2.5 max-h-[500px] overflow-y-auto pr-1 custom-scrollbar">
              {getRanks.map((rank) => {
                const winner = regs.find(r => r.placement === rank.placement);
                const isChampion = rank.placement === 1;

                return (
                  <div
                    key={rank.placement}
                    className={`p-3 rounded-lg border transition-colors flex items-center justify-between gap-3 ${
                      winner
                        ? isChampion
                          ? 'bg-amber-50/70 dark:bg-amber-950/20 border-amber-300/70 dark:border-amber-800/50'
                          : 'bg-[#1E40AF]/[0.04] dark:bg-[#60A5FA]/[0.06] border-[#1E40AF]/25 dark:border-[#60A5FA]/25'
                        : 'bg-[#F7F4EE] dark:bg-[#141415] border-[#1F1B16]/15 dark:border-white/10 border-dashed'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className={`w-7 h-7 rounded-md flex items-center justify-center font-mono font-semibold text-xs shrink-0 tabular ${
                        winner
                          ? isChampion
                            ? 'bg-[#B45309] text-white'
                            : 'bg-[#1E40AF] dark:bg-[#60A5FA] text-white dark:text-[#141415]'
                          : 'bg-[#EFE9DF] dark:bg-[#232325] text-[#7B7266] dark:text-[#85858B]'
                      }`}>
                        #{rank.placement}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-semibold text-[#1F1B16] dark:text-[#EDEDED] truncate">
                            {rank.title}
                          </span>
                          <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#EFE9DF] dark:bg-[#232325] text-[#5E554A] dark:text-[#A1A1A6] tabular">
                            +{rank.points} pts
                          </span>
                        </div>
                        <p className={`text-xs truncate mt-0.5 ${
                          winner ? 'font-medium text-[#1F1B16] dark:text-[#EDEDED]' : 'text-[#7B7266] dark:text-[#85858B]'
                        }`}>
                          {winner
                            ? (comp?.type === 'team' ? winner.team_name : winner.profiles?.full_name || 'Participant')
                            : 'Not declared'}
                        </p>
                      </div>
                    </div>

                    {winner && (
                      <button
                        type="button"
                        disabled={updatingId === winner.id}
                        onClick={() => resetResult(winner.id)}
                        className="p-1.5 text-[#7B7266] hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg transition-colors cursor-pointer shrink-0"
                        title="Unassign rank"
                      >
                        <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="p-3 bg-[#F7F4EE] dark:bg-[#141415] rounded-lg border border-[#1F1B16]/10 dark:border-white/10 text-xs text-[#5E554A] dark:text-[#A1A1A6] space-y-1">
              <p className="font-semibold text-[#1F1B16] dark:text-[#EDEDED]">Standing updates</p>
              <p>
                Assigning a rank immediately updates the public leaderboard and participant certificate records.
              </p>
            </div>
          </div>
        </aside>

        {/* Right Section: Toolbar, Participants List & Pagination */}
        <main className="lg:col-span-8 space-y-6">
          <div className="bg-[#FDFBF7] dark:bg-[#19191B] border border-[#1F1B16]/12 dark:border-white/10 rounded-xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#7B7266] dark:text-[#85858B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" strokeWidth={1.5} />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Search participant, team, or member..."
                  className="w-full bg-[#F7F4EE] dark:bg-[#141415] border border-[#1F1B16]/15 dark:border-white/12 rounded-lg pl-9 pr-8 py-2 text-xs sm:text-sm outline-none focus:ring-2 focus:ring-[#1E40AF] dark:focus:ring-[#60A5FA] text-[#1F1B16] dark:text-[#EDEDED]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#7B7266] hover:text-[#1F1B16] dark:hover:text-[#EDEDED] cursor-pointer"
                  >
                    <X className="w-4 h-4" strokeWidth={1.5} />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <select
                  value={sortBy}
                  onChange={(e) => {
                    setSortBy(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="bg-[#F7F4EE] dark:bg-[#141415] border border-[#1F1B16]/15 dark:border-white/12 rounded-lg px-3 py-2 text-xs font-medium outline-none focus:ring-2 focus:ring-[#1E40AF] dark:focus:ring-[#60A5FA] text-[#1F1B16] dark:text-[#EDEDED] cursor-pointer"
                >
                  <option value="default">Sort: Ranked first</option>
                  <option value="placement">Sort: Placement</option>
                  <option value="name_asc">Sort: Name (A-Z)</option>
                  <option value="newest">Sort: Newest first</option>
                  <option value="oldest">Sort: Oldest first</option>
                </select>

                <select
                  value={pageSize}
                  onChange={(e) => {
                    const val = e.target.value === 'all' ? 'all' : Number(e.target.value);
                    setPageSize(val);
                    setCurrentPage(1);
                  }}
                  className="bg-[#F7F4EE] dark:bg-[#141415] border border-[#1F1B16]/15 dark:border-white/12 rounded-lg px-3 py-2 text-xs font-medium outline-none focus:ring-2 focus:ring-[#1E40AF] dark:focus:ring-[#60A5FA] text-[#1F1B16] dark:text-[#EDEDED] cursor-pointer"
                >
                  <option value={10}>10 per page</option>
                  <option value={25}>25 per page</option>
                  <option value={50}>50 per page</option>
                  <option value="all">Show all</option>
                </select>
              </div>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap pt-2 border-t border-[#1F1B16]/10 dark:border-white/10">
              <span className="text-xs font-medium text-[#7B7266] dark:text-[#85858B] mr-1 flex items-center gap-1">
                <Filter className="w-3.5 h-3.5" strokeWidth={1.5} /> Filter:
              </span>
              {[
                { id: 'all', label: 'All', count: totalCount },
                { id: 'submitted', label: 'Submitted', count: submittedCount },
                { id: 'ranked', label: 'Ranked', count: rankedCount },
                { id: 'unranked', label: 'Unranked', count: unrankedCount },
                { id: 'pending', label: 'Pending report', count: pendingCount }
              ].map(f => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    setStatusFilter(f.id);
                    setCurrentPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer ${
                    statusFilter === f.id
                      ? 'bg-[#1E40AF] dark:bg-[#EDEDED] text-[#FDFBF7] dark:text-[#141415]'
                      : 'bg-[#EFE9DF]/70 hover:bg-[#EFE9DF] dark:bg-[#232325] dark:hover:bg-[#2E2E32] text-[#5E554A] dark:text-[#A1A1A6]'
                  }`}
                >
                  <span>{f.label}</span>
                  <span className={`font-mono text-[11px] px-1.5 py-0.5 rounded tabular ${
                    statusFilter === f.id
                      ? 'bg-white/20 dark:bg-black/15'
                      : 'bg-[#FDFBF7] dark:bg-[#19191B] text-[#5E554A] dark:text-[#A1A1A6]'
                  }`}>
                    {f.count}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between px-1 text-xs font-medium text-[#5E554A] dark:text-[#A1A1A6]">
            <span className="font-mono tabular">
              Showing {filteredRegs.length === 0 ? 0 : (currentPage - 1) * (typeof pageSize === 'number' ? pageSize : filteredRegs.length) + 1} -{' '}
              {pageSize === 'all' ? filteredRegs.length : Math.min(currentPage * pageSize, filteredRegs.length)} of {filteredRegs.length} matching entries
            </span>
            {(searchQuery || statusFilter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setStatusFilter('all');
                  setCurrentPage(1);
                }}
                className="text-[#1E40AF] dark:text-[#60A5FA] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" strokeWidth={1.5} /> Reset filters
              </button>
            )}
          </div>

          {filteredRegs.length === 0 ? (
            <div className="bg-[#FDFBF7] dark:bg-[#19191B] border border-[#1F1B16]/12 dark:border-white/10 rounded-xl p-12 text-center space-y-3">
              <div className="w-11 h-11 rounded-lg bg-[#EFE9DF] dark:bg-[#232325] flex items-center justify-center mx-auto text-[#7B7266] dark:text-[#85858B]">
                <Search className="w-5 h-5" strokeWidth={1.5} />
              </div>
              <h3 className="font-display text-lg font-medium text-[#1F1B16] dark:text-[#EDEDED]">No matching participants</h3>
              <p className="text-xs text-[#5E554A] dark:text-[#A1A1A6] max-w-sm mx-auto">
                Try another search term or clear active filters.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setStatusFilter('all');
                  setCurrentPage(1);
                }}
                className="px-4 py-2 bg-[#1E40AF] hover:bg-[#1E3A8A] text-[#FDFBF7] dark:bg-[#EDEDED] dark:hover:bg-[#E0DDD5] dark:text-[#141415] rounded-lg text-xs font-medium transition-colors cursor-pointer"
              >
                View all participants
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {paginatedRegs.map((reg) => {
                const isRanked = reg.placement != null;
                const assignedRankObj = getRanks.find(r => r.placement === reg.placement);
                const isChampion = reg.placement === 1;

                return (
                  <div
                    key={reg.id}
                    className={`bg-[#FDFBF7] dark:bg-[#19191B] border rounded-xl p-5 sm:p-6 transition-colors space-y-4 ${
                      isRanked
                        ? isChampion
                          ? 'border-amber-300 dark:border-amber-700/60'
                          : 'border-[#1E40AF]/35 dark:border-[#60A5FA]/35'
                        : 'border-[#1F1B16]/12 dark:border-white/10'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#1F1B16]/10 dark:border-white/10 pb-3.5">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`w-10 h-10 rounded-lg flex items-center justify-center font-mono font-semibold text-sm shrink-0 tabular ${
                          isRanked
                            ? isChampion
                              ? 'bg-[#B45309] text-white'
                              : 'bg-[#1E40AF] dark:bg-[#60A5FA] text-white dark:text-[#141415]'
                            : 'bg-[#EFE9DF] dark:bg-[#232325] text-[#5E554A] dark:text-[#A1A1A6]'
                        }`}>
                          {isRanked ? (
                            `#${reg.placement}`
                          ) : comp?.type === 'team' ? (
                            <Users className="w-4 h-4" strokeWidth={1.5} />
                          ) : (
                            reg.profiles?.full_name?.charAt(0)?.toUpperCase() || 'P'
                          )}
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-base font-semibold text-[#1F1B16] dark:text-[#EDEDED] truncate">
                              {comp?.type === 'team' ? reg.team_name : reg.profiles?.full_name}
                            </h3>
                            {isRanked && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded font-mono text-[11px] font-semibold bg-[#B45309]/15 dark:bg-[#D97706]/20 text-[#92400E] dark:text-[#FBBF24] tabular">
                                <Trophy className="w-3 h-3" strokeWidth={1.5} />
                                {assignedRankObj?.title || `Rank #${reg.placement}`} (+{assignedRankObj?.points || 0} pts)
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#5E554A] dark:text-[#A1A1A6] truncate mt-0.5">
                            {comp?.type === 'team' ? (
                              <>Lead: <strong className="text-[#1F1B16] dark:text-[#EDEDED] font-medium">{reg.profiles?.full_name}</strong></>
                            ) : (
                              reg.profiles?.full_name || 'Participant'
                            )}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
                        {reg.submission_url ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.5} /> Report submitted
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-[#EFE9DF] dark:bg-[#232325] text-[#7B7266] dark:text-[#85858B]">
                            <Clock className="w-3.5 h-3.5" strokeWidth={1.5} /> No report yet
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      {comp?.type === 'team' && reg.team_members && Array.isArray(reg.team_members) && reg.team_members.length > 0 && (
                        <div className="space-y-1.5">
                          <span className="text-xs font-medium text-[#7B7266] dark:text-[#85858B]">
                            Team roster ({reg.team_members.length + 1} members):
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            <span className="px-2 py-0.5 bg-[#EFE9DF] dark:bg-[#232325] rounded text-xs font-medium text-[#1F1B16] dark:text-[#EDEDED]">
                              {reg.profiles?.full_name} (Lead)
                            </span>
                            {reg.team_members.map((m, idx) => (
                              <span key={idx} className="px-2 py-0.5 bg-[#F7F4EE] dark:bg-[#141415] border border-[#1F1B16]/10 dark:border-white/10 rounded text-xs text-[#5E554A] dark:text-[#A1A1A6]">
                                {m.name || `Member #${idx + 2}`}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="flex items-center gap-3 flex-wrap self-center">
                        {reg.submission_url ? (
                          <a
                            href={reg.submission_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#1E40AF]/10 hover:bg-[#1E40AF]/15 dark:bg-[#60A5FA]/15 dark:hover:bg-[#60A5FA]/20 text-[#1E40AF] dark:text-[#60A5FA] rounded-lg text-xs font-medium transition-colors"
                          >
                            <FileText className="w-3.5 h-3.5" strokeWidth={1.5} />
                            <span>View submitted PDF</span>
                            <ExternalLink className="w-3 h-3 opacity-75" strokeWidth={1.5} />
                          </a>
                        ) : (
                          <span className="text-xs text-[#7B7266] dark:text-[#85858B]">No report file uploaded.</span>
                        )}

                        <button
                          type="button"
                          onClick={() => setActiveInspectReg(reg)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[#5E554A] dark:text-[#A1A1A6] hover:text-[#1E40AF] dark:hover:text-[#60A5FA] font-medium hover:underline cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" strokeWidth={1.5} /> Inspect answers
                        </button>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#1F1B16]/10 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#F7F4EE] dark:bg-[#141415] p-3 rounded-lg">
                      <div className="flex items-center gap-2">
                        <Award className="w-4 h-4 text-[#1E40AF] dark:text-[#60A5FA] shrink-0" strokeWidth={1.5} />
                        <span className="text-xs font-semibold text-[#1F1B16] dark:text-[#EDEDED]">
                          {isRanked ? 'Standing action:' : 'Assign placement:'}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        {isRanked ? (
                          <>
                            <select
                              disabled={updatingId === reg.id}
                              value={reg.placement}
                              onChange={(e) => declareWinner(reg.id, e.target.value)}
                              className="bg-[#FDFBF7] dark:bg-[#19191B] border border-[#1F1B16]/15 dark:border-white/12 rounded-lg px-3 py-1.5 text-xs font-medium text-[#1F1B16] dark:text-[#EDEDED] outline-none focus:ring-2 focus:ring-[#1E40AF] dark:focus:ring-[#60A5FA] cursor-pointer"
                            >
                              {getRanks.map(rank => {
                                const currentOccupant = regs.find(r => r.placement === rank.placement && r.id !== reg.id);
                                return (
                                  <option key={rank.placement} value={rank.placement}>
                                    #{rank.placement} {rank.title} ({rank.points} pts) {currentOccupant ? `[replaces ${comp?.type === 'team' ? currentOccupant.team_name : currentOccupant.profiles?.full_name}]` : ''}
                                  </option>
                                );
                              })}
                            </select>

                            <button
                              type="button"
                              disabled={updatingId === reg.id}
                              onClick={() => resetResult(reg.id)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 bg-red-50 hover:bg-red-100 dark:bg-red-950/30 dark:hover:bg-red-950/50 text-red-700 dark:text-red-400 rounded-lg text-xs font-medium border border-red-200 dark:border-red-900/40 transition-colors cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} /> Remove rank
                            </button>
                          </>
                        ) : (
                          <>
                            <select
                              disabled={updatingId === reg.id}
                              defaultValue=""
                              onChange={(e) => {
                                if (e.target.value) {
                                  declareWinner(reg.id, e.target.value);
                                }
                              }}
                              className="bg-[#FDFBF7] dark:bg-[#19191B] border border-[#1F1B16]/15 dark:border-white/12 hover:border-[#1E40AF] dark:hover:border-[#60A5FA] rounded-lg px-3 py-1.5 text-xs font-medium text-[#1E40AF] dark:text-[#60A5FA] outline-none focus:ring-2 focus:ring-[#1E40AF] dark:focus:ring-[#60A5FA] cursor-pointer"
                            >
                              <option value="" disabled>Select placement to award</option>
                              {getRanks.map(rank => {
                                const currentOccupant = regs.find(r => r.placement === rank.placement);
                                return (
                                  <option key={rank.placement} value={rank.placement}>
                                    #{rank.placement} {rank.title} (+{rank.points} pts) {currentOccupant ? `[replaces ${comp?.type === 'team' ? currentOccupant.team_name : currentOccupant.profiles?.full_name}]` : '(available)'}
                                  </option>
                                );
                              })}
                            </select>

                            <div className="hidden sm:flex items-center gap-1.5">
                              {getRanks.slice(0, 3).map((rank) => {
                                const isTaken = regs.some(r => r.placement === rank.placement);
                                return (
                                  <button
                                    key={rank.placement}
                                    type="button"
                                    disabled={updatingId === reg.id}
                                    onClick={() => declareWinner(reg.id, rank.placement)}
                                    className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                                      rank.placement === 1
                                        ? 'bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/30 text-[#92400E] dark:text-[#FBBF24] border-amber-300/70 dark:border-amber-800/50'
                                        : 'bg-[#FDFBF7] hover:bg-[#EFE9DF] dark:bg-[#19191B] dark:hover:bg-[#232325] text-[#1E40AF] dark:text-[#60A5FA] border-[#1F1B16]/15 dark:border-white/12'
                                    }`}
                                    title={isTaken ? `Assign ${rank.title} (replaces current holder)` : `Assign ${rank.title}`}
                                  >
                                    #{rank.placement} {rank.title}
                                  </button>
                                );
                              })}
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {pageSize !== 'all' && totalPages > 1 && (
            <div className="bg-[#FDFBF7] dark:bg-[#19191B] border border-[#1F1B16]/12 dark:border-white/10 rounded-xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
              <span className="font-mono text-xs text-[#5E554A] dark:text-[#A1A1A6] tabular">
                Page {currentPage} of {totalPages}
              </span>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={currentPage === 1}
                  onClick={() => handlePageChange(currentPage - 1)}
                  className="px-3 py-1.5 rounded-lg border border-[#1F1B16]/12 dark:border-white/10 bg-[#F7F4EE] hover:bg-[#EFE9DF] dark:bg-[#141415] dark:hover:bg-[#232325] text-xs font-medium text-[#1F1B16] dark:text-[#EDEDED] disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center gap-1 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" strokeWidth={1.5} /> Previous
                </button>

                {Array.from({ length: totalPages }, (_, i) => i + 1)
                  .filter(p => p === 1 || p === totalPages || Math.abs(p - currentPage) <= 1)
                  .map((p, idx, arr) => (
                    <React.Fragment key={p}>
                      {idx > 0 && arr[idx - 1] !== p - 1 && (
                        <span className="text-xs text-[#7B7266] px-1">...</span>
                      )}
                      <button
                        type="button"
                        onClick={() => handlePageChange(p)}
                        className={`w-8 h-8 rounded-lg font-mono text-xs font-medium transition-colors cursor-pointer tabular ${
                          currentPage === p
                            ? 'bg-[#1E40AF] dark:bg-[#EDEDED] text-[#FDFBF7] dark:text-[#141415]'
                            : 'bg-[#F7F4EE] hover:bg-[#EFE9DF] dark:bg-[#141415] dark:hover:bg-[#232325] text-[#5E554A] dark:text-[#A1A1A6] border border-[#1F1B16]/12 dark:border-white/10'
                        }`}
                      >
                        {p}
                      </button>
                    </React.Fragment>
                  ))}

                <button
                  type="button"
                  disabled={currentPage === totalPages}
                  onClick={() => handlePageChange(currentPage + 1)}
                  className="px-3 py-1.5 rounded-lg border border-[#1F1B16]/12 dark:border-white/10 bg-[#F7F4EE] hover:bg-[#EFE9DF] dark:bg-[#141415] dark:hover:bg-[#232325] text-xs font-medium text-[#1F1B16] dark:text-[#EDEDED] disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center gap-1 cursor-pointer"
                >
                  Next <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                </button>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Inspect Registration Details Modal */}
      {activeInspectReg && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#FDFBF7] dark:bg-[#19191B] border border-[#1F1B16]/15 dark:border-white/12 rounded-2xl max-w-2xl w-full p-6 sm:p-8 space-y-6 shadow-2xl relative max-h-[90vh] overflow-y-auto">
            <button
              type="button"
              onClick={() => setActiveInspectReg(null)}
              className="absolute top-5 right-5 p-2 rounded-lg text-[#7B7266] hover:text-[#1F1B16] dark:hover:text-[#EDEDED] hover:bg-[#EFE9DF] dark:hover:bg-[#232325] transition-colors cursor-pointer"
              aria-label="Close"
            >
              <X className="w-5 h-5" strokeWidth={1.5} />
            </button>

            <div className="space-y-1">
              <span className="font-mono text-[11px] font-medium px-2 py-0.5 rounded bg-[#EFE9DF] dark:bg-[#232325] text-[#1E40AF] dark:text-[#60A5FA]">
                Entry inspection
              </span>
              <h2 className="font-display text-2xl font-medium text-[#1F1B16] dark:text-[#EDEDED]">
                {comp?.type === 'team' ? activeInspectReg.team_name : activeInspectReg.profiles?.full_name}
              </h2>
              <p className="text-xs font-mono text-[#7B7266] dark:text-[#85858B] tabular">
                Enrolled on {new Date(activeInspectReg.created_at).toLocaleString()}
              </p>
            </div>

            <div className="bg-[#F7F4EE] dark:bg-[#141415] p-4 rounded-xl border border-[#1F1B16]/10 dark:border-white/10 space-y-1.5 text-xs">
              <h3 className="font-semibold text-[#5E554A] dark:text-[#A1A1A6]">Leader / participant details</h3>
              <div className="text-[#1F1B16] dark:text-[#EDEDED]">
                <p><strong>Name:</strong> {activeInspectReg.profiles?.full_name}</p>
              </div>
            </div>

            {comp?.type === 'team' && activeInspectReg.team_members && Array.isArray(activeInspectReg.team_members) && activeInspectReg.team_members.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-[#5E554A] dark:text-[#A1A1A6]">Team members</h3>
                <div className="space-y-1.5">
                  {activeInspectReg.team_members.map((m, idx) => (
                    <div key={idx} className="p-2.5 bg-[#F7F4EE] dark:bg-[#141415] rounded-lg border border-[#1F1B16]/10 dark:border-white/10 flex items-center justify-between text-xs">
                      <span className="font-medium text-[#1F1B16] dark:text-[#EDEDED]">#{idx + 2}: {m.name || 'Unnamed'}</span>
                      <span className="text-[#7B7266] dark:text-[#85858B]">{m.email || 'No email'}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeInspectReg.form_data && typeof activeInspectReg.form_data === 'object' && Object.keys(activeInspectReg.form_data).length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-[#5E554A] dark:text-[#A1A1A6]">Custom form answers</h3>
                <div className="bg-[#F7F4EE] dark:bg-[#141415] p-4 rounded-xl border border-[#1F1B16]/10 dark:border-white/10 space-y-2 text-xs">
                  {Object.entries(activeInspectReg.form_data).map(([k, v]) => (
                    <div key={k} className="border-b border-[#1F1B16]/10 dark:border-white/10 pb-1.5 last:border-b-0 last:pb-0">
                      <span className="font-semibold text-[#5E554A] dark:text-[#A1A1A6] capitalize">{k.replace(/_/g, ' ')}: </span>
                      <span className="text-[#1F1B16] dark:text-[#EDEDED] break-words">{String(v)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-2">
              {activeInspectReg.submission_url ? (
                <a
                  href={activeInspectReg.submission_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2.5 bg-[#1E40AF] hover:bg-[#1E3A8A] text-[#FDFBF7] dark:bg-[#EDEDED] dark:hover:bg-[#E0DDD5] dark:text-[#141415] font-medium rounded-lg text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors"
                >
                  <FileText className="w-4 h-4" strokeWidth={1.5} />
                  <span>Open submitted PDF document</span>
                  <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.5} />
                </a>
              ) : (
                <div className="p-3 bg-amber-50 dark:bg-amber-950/20 text-[#92400E] dark:text-[#FBBF24] rounded-lg text-xs font-medium text-center border border-amber-200 dark:border-amber-800">
                  No project PDF submission uploaded yet.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
