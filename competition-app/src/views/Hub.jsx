import React, { useEffect, useState } from 'react';
import { supabase } from '../utils/supabase';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Calendar, Users, Award, ShieldAlert, ChevronRight, Mail, X, Trophy } from 'lucide-react';
import useDocumentMetadata from '../hooks/useDocumentMetadata';

export default function Hub() {
  useDocumentMetadata({
    title: 'SRLeague Compete',
    description: 'Browse open student challenges, register a team, and download your participant badge.',
    canonicalUrl: 'https://www.catalyst-smart-classroom.me/competition.html',
    ogImage: 'https://www.catalyst-smart-classroom.me/assets/icon/srleague.png?v=2'
  });

  const [competitions, setCompetitions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showArrangeModal, setShowArrangeModal] = useState(false);
  const [userCount, setUserCount] = useState(null);
  const { user } = useAuth();

  useEffect(() => {
    let isMounted = true;
    // Drop stale Supabase-era cache (wrong document ids broke detail pages)
    try {
      localStorage.removeItem('catalyst_cached_competitions');
    } catch {
      /* ignore */
    }

    async function fetchCompetitions() {
      try {
        const { data, error } = await supabase
          .from('competitions')
          .select('*')
          .order('created_at', { ascending: false });

        if (error) throw error;
        if (isMounted && data) {
          setCompetitions(data);
        }
      } catch (err) {
        console.warn('Competitions fetch fallback:', err.message);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    fetchCompetitions();

    fetch('/api/stats')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (isMounted && data && typeof data.users === 'number') setUserCount(data.users);
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, []);

  const activeComps = competitions.filter(c => c.status === 'active');
  const completedComps = competitions.filter(c => c.status === 'completed');

  const allSponsorsMap = {};
  competitions.forEach(c => {
    if (c.sponsors && Array.isArray(c.sponsors)) {
      c.sponsors.forEach(s => {
        if (s && s.name) {
          allSponsorsMap[s.name.toLowerCase()] = s;
        }
      });
    }
  });
  const uniqueSponsors = Object.values(allSponsorsMap);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="w-7 h-7 border-2 border-[#1E40AF] dark:border-[#60A5FA] border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-12">
      {/* Architectural Header Block */}
      <section className="bg-[#FFFFFF] dark:bg-[#12201D] border border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 rounded-[16px] p-6 sm:p-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-8">
        <div className="space-y-4 max-w-2xl">
          <div className="inline-flex items-center gap-2 font-mono text-[12px] text-[#6B7C77] dark:text-[#85858B]">
            <span className="w-4 h-[2px] bg-[#1E40AF] dark:bg-[#60A5FA]" aria-hidden="true"></span>
            <span>SRLeague Compete</span>
          </div>
          <h1 className="font-display text-[36px] sm:text-[48px] leading-[1.08] tracking-[-0.025em] text-[#0F1C1A] dark:text-[#EDEDED]">
            Open challenges
          </h1>
          <p className="text-[16px] leading-[24px] text-[#4A5C58] dark:text-[#A1A1A6] max-w-xl">
            {activeComps.length
              ? `${activeComps.length} challenge${activeComps.length === 1 ? '' : 's'} open now. Register, build a team, and download your badge.`
              : 'No challenge is open right now. Finished ones stay in the archive below.'}
          </p>
          {userCount != null && userCount > 0 && (
            <p className="font-mono text-[12px] text-[#6B7C77] dark:text-[#85858B] tabular">
              {userCount} learners in SRLeague
            </p>
          )}
          {uniqueSponsors.length > 0 && (
            <p className="font-mono text-[12px] text-[#6B7C77] dark:text-[#85858B] tabular">
              {uniqueSponsors.length} {uniqueSponsors.length === 1 ? 'partner' : 'partners'}
            </p>
          )}
          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => document.getElementById('active-challenges')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
              className="inline-flex items-center h-10 px-4 rounded-[8px] bg-[#1E40AF] hover:bg-[#1E3A8A] dark:bg-[#EDEDED] dark:hover:bg-[#D4D4D8] text-[#FFFFFF] dark:text-[#0B1614] text-[14px] font-medium transition-colors cursor-pointer"
            >
              View active challenges
            </button>
            {user ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center h-10 px-4 rounded-[8px] bg-[#F3F7F6] dark:bg-[#1A2B27] hover:bg-[#E8F0EE] dark:hover:bg-[#2C2C30] text-[#0F1C1A] dark:text-[#EDEDED] border border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 text-[14px] font-medium transition-colors"
              >
                Your account
              </Link>
            ) : (
              <Link
                to="/register"
                className="inline-flex items-center h-10 px-4 rounded-[8px] bg-[#F3F7F6] dark:bg-[#1A2B27] hover:bg-[#E8F0EE] dark:hover:bg-[#2C2C30] text-[#0F1C1A] dark:text-[#EDEDED] border border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 text-[14px] font-medium transition-colors"
              >
                Join free
              </Link>
            )}
            <button
              onClick={() => setShowArrangeModal(true)}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-[8px] bg-[#F3F7F6] dark:bg-[#1A2B27] hover:bg-[#E8F0EE] dark:hover:bg-[#2C2C30] text-[#0F1C1A] dark:text-[#EDEDED] border border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 text-[14px] font-medium transition-colors cursor-pointer"
            >
              Host a competition
            </button>
          </div>
        </div>

        {/* Summary Ledger Block */}
        <div className="grid grid-cols-3 lg:grid-cols-1 gap-3 lg:w-64 shrink-0">
          <div className="bg-[#F3F7F6] dark:bg-[#0B1614] border border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 rounded-[12px] p-4">
            <span className="block font-mono text-[24px] font-medium leading-none text-[#0F1C1A] dark:text-[#EDEDED] tabular">
              {String(activeComps.length).padStart(2, '0')}
            </span>
            <span className="block text-[12px] text-[#6B7C77] dark:text-[#85858B] mt-1.5">Active challenges</span>
          </div>
          <div className="bg-[#F3F7F6] dark:bg-[#0B1614] border border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 rounded-[12px] p-4">
            <span className="block font-mono text-[24px] font-medium leading-none text-[#0F1C1A] dark:text-[#EDEDED] tabular">
              {String(completedComps.length).padStart(2, '0')}
            </span>
            <span className="block text-[12px] text-[#6B7C77] dark:text-[#85858B] mt-1.5">Completed archive</span>
          </div>
          <div className="bg-[#F3F7F6] dark:bg-[#0B1614] border border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 rounded-[12px] p-4">
            <span className="block font-mono text-[24px] font-medium leading-none text-[#0F1C1A] dark:text-[#EDEDED] tabular">
              {String(uniqueSponsors.length).padStart(2, '0')}
            </span>
            <span className="block text-[12px] text-[#6B7C77] dark:text-[#85858B] mt-1.5">Partner sponsors</span>
          </div>
        </div>
      </section>

      {/* Active Challenges */}
      <section id="active-challenges" className="space-y-5">
        <div className="flex items-baseline justify-between border-b border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 pb-3">
          <h2 className="font-display text-[26px] text-[#0F1C1A] dark:text-[#EDEDED]">Active challenges</h2>
          <span className="font-mono text-[12px] text-[#6B7C77] dark:text-[#85858B] tabular">
            {activeComps.length} open
          </span>
        </div>

        {activeComps.length === 0 ? (
          <div className="bg-[#FFFFFF] dark:bg-[#12201D] border border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 rounded-[12px] p-8 text-center">
            <ShieldAlert className="w-6 h-6 text-[#6B7C77] dark:text-[#85858B] mx-auto mb-2" strokeWidth={1.5} />
            <p className="text-[14px] text-[#4A5C58] dark:text-[#A1A1A6]">No active competitions currently running.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {activeComps.map(comp => (
              <Link
                key={comp.id}
                to={`/compete/${comp.id}`}
                className="group bg-[#FFFFFF] dark:bg-[#12201D] border border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 rounded-[12px] p-5 hover:border-[#1E40AF] dark:hover:border-[#60A5FA] transition-colors flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[12px] text-[#16A34A] dark:text-[#4CC38A]">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A] dark:bg-[#4CC38A]" aria-hidden="true"></span>
                      Active
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-mono text-[12px] text-[#6B7C77] dark:text-[#85858B]">
                      <Users className="w-4 h-4" strokeWidth={1.5} />
                      {comp.type === 'team' ? `Team (max ${comp.max_team_size || 4})` : 'Solo'}
                    </span>
                  </div>
                  <h3 className="text-[18px] font-medium text-[#0F1C1A] dark:text-[#EDEDED] group-hover:text-[#1E40AF] dark:group-hover:text-[#60A5FA] transition-colors">
                    {comp.title}
                  </h3>
                  <p className="text-[14px] text-[#4A5C58] dark:text-[#A1A1A6] line-clamp-2 leading-relaxed">
                    {comp.description}
                  </p>
                </div>
                <div className="mt-5 pt-3 border-t border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 flex items-center justify-between text-[13px]">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[12px] text-[#6B7C77] dark:text-[#85858B] tabular">
                    <Calendar className="w-4 h-4" strokeWidth={1.5} />
                    Ends {new Date(comp.deadline).toLocaleDateString()}
                  </span>
                  <span className="inline-flex items-center gap-1 font-medium text-[#1E40AF] dark:text-[#60A5FA]">
                    View details <ChevronRight className="w-4 h-4" strokeWidth={1.5} />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Previous Challenges (Hall of Fame) */}
      <section className="space-y-5">
        <div className="flex items-baseline justify-between border-b border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 pb-3">
          <h2 className="font-display text-[26px] text-[#0F1C1A] dark:text-[#EDEDED]">Completed challenges</h2>
          <span className="font-mono text-[12px] text-[#6B7C77] dark:text-[#85858B] tabular">
            {completedComps.length} archived
          </span>
        </div>

        {completedComps.length === 0 ? (
          <div className="bg-[#FFFFFF] dark:bg-[#12201D] border border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 rounded-[12px] p-8 text-center">
            <ShieldAlert className="w-6 h-6 text-[#6B7C77] dark:text-[#85858B] mx-auto mb-2" strokeWidth={1.5} />
            <p className="text-[14px] text-[#4A5C58] dark:text-[#A1A1A6]">No completed challenges recorded yet.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {completedComps.map(comp => (
              <Link
                key={comp.id}
                to={`/compete/${comp.id}`}
                className="group bg-[#FFFFFF] dark:bg-[#12201D] border border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 rounded-[12px] p-5 hover:border-[#B45309] dark:hover:border-[#D97706] transition-colors flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] px-2 py-0.5 rounded-[4px] bg-[#B45309]/10 dark:bg-[#D97706]/15 text-[#B45309] dark:text-[#D97706]">
                    <Award className="w-3.5 h-3.5" strokeWidth={1.5} /> Completed
                  </span>
                  <h3 className="text-[16px] font-medium text-[#0F1C1A] dark:text-[#EDEDED] group-hover:text-[#B45309] dark:group-hover:text-[#D97706] transition-colors">
                    {comp.title}
                  </h3>
                  <p className="text-[13px] text-[#4A5C58] dark:text-[#A1A1A6] line-clamp-2 leading-relaxed">
                    {comp.description}
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 flex items-center justify-between text-[12px] text-[#6B7C77] dark:text-[#85858B]">
                  <span className="font-mono tabular">Ended {new Date(comp.deadline).toLocaleDateString()}</span>
                  <span className="font-medium text-[#0F1C1A] dark:text-[#EDEDED]">Winners</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Sponsors & Partners Section */}
      <section className="bg-[#FFFFFF] dark:bg-[#12201D] border border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 rounded-[16px] p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2 border-b border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 pb-4">
          <div>
            <h2 className="font-display text-[24px] text-[#0F1C1A] dark:text-[#EDEDED]">Sponsors and partners</h2>
            <p className="text-[14px] text-[#4A5C58] dark:text-[#A1A1A6] mt-1">
              Academic departments and partner organizations supporting competition awards and mentoring
            </p>
          </div>
          {uniqueSponsors.length > 0 && (
            <span className="font-mono text-[12px] text-[#6B7C77] dark:text-[#85858B] tabular shrink-0">
              {uniqueSponsors.length} partners
            </span>
          )}
        </div>

        {uniqueSponsors.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
            {uniqueSponsors.map((sp, idx) => (
              <div key={idx}>
                {sp.website_url ? (
                  <a
                    href={sp.website_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center p-4 bg-[#F3F7F6] dark:bg-[#0B1614] border border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 rounded-[12px] hover:border-[#1E40AF] dark:hover:border-[#60A5FA] transition-colors h-24"
                  >
                    {sp.logo_url ? (
                      <img
                        src={sp.logo_url}
                        alt={sp.name}
                        className="max-h-14 w-auto max-w-[90%] object-contain"
                      />
                    ) : (
                      <span className="font-medium text-[14px] text-[#0F1C1A] dark:text-[#EDEDED] text-center">
                        {sp.name}
                      </span>
                    )}
                  </a>
                ) : (
                  <div className="flex items-center justify-center p-4 bg-[#F3F7F6] dark:bg-[#0B1614] border border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 rounded-[12px] h-24">
                    {sp.logo_url ? (
                      <img
                        src={sp.logo_url}
                        alt={sp.name}
                        className="max-h-14 w-auto max-w-[90%] object-contain"
                      />
                    ) : (
                      <span className="font-medium text-[14px] text-[#0F1C1A] dark:text-[#EDEDED] text-center">
                        {sp.name}
                      </span>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="p-6 bg-[#F3F7F6] dark:bg-[#0B1614] border border-dashed border-[#0F1C1A]/15 dark:border-[#EDEDED]/15 rounded-[12px] text-center">
            <p className="text-[13px] text-[#6B7C77] dark:text-[#85858B]">
              No sponsors configured yet. Organizers can add segment sponsors from the Admin Console.
            </p>
          </div>
        )}
      </section>

      {/* Arrange Competition Modal */}
      {showArrangeModal && (
        <div className="fixed inset-0 z-50 bg-[#0F0F10]/55 flex items-center justify-center p-4">
          <div className="bg-[#FFFFFF] dark:bg-[#12201D] border border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 rounded-[16px] p-6 sm:p-8 max-w-md w-full space-y-5 shadow-xl relative">
            <button
              onClick={() => setShowArrangeModal(false)}
              className="absolute top-4 right-4 w-8 h-8 rounded-[6px] hover:bg-[#E8F0EE] dark:hover:bg-[#1A2B27] text-[#6B7C77] dark:text-[#85858B] hover:text-[#0F1C1A] dark:hover:text-[#EDEDED] flex items-center justify-center cursor-pointer"
              aria-label="Close"
            >
              <X className="w-4 h-4" strokeWidth={1.5} />
            </button>
            <div className="w-10 h-10 bg-[#1E40AF]/10 dark:bg-[#60A5FA]/15 text-[#1E40AF] dark:text-[#60A5FA] rounded-[8px] flex items-center justify-center">
              <Trophy className="w-5 h-5" strokeWidth={1.5} />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-[18px] font-medium text-[#0F1C1A] dark:text-[#EDEDED]">Host a competition</h3>
              <p className="text-[14px] text-[#4A5C58] dark:text-[#A1A1A6] leading-relaxed">
                To organize a university segment or sponsor an academic challenge, contact Arup Bhowmik Pritom directly.
              </p>
            </div>
            <div className="flex flex-col gap-2.5 pt-1">
              <a
                href="https://wa.me/8801737697736"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full h-10 bg-[#1E40AF] hover:bg-[#1E3A8A] dark:bg-[#EDEDED] dark:hover:bg-[#D4D4D8] text-[#FFFFFF] dark:text-[#0B1614] font-medium rounded-[8px] text-[14px] flex items-center justify-center gap-2 transition-colors"
              >
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                  <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946C.06 5.348 5.397.01 12.008.01c3.202.001 6.212 1.246 8.477 3.514 2.266 2.268 3.507 5.28 3.505 8.484-.004 6.657-5.34 11.997-11.953 11.997-2.005-.001-3.973-.502-5.724-1.457L0 24zm6.59-4.846c1.6.95 3.188 1.449 4.825 1.451 5.436 0 9.859-4.407 9.862-9.83.001-2.628-1.02-5.1-2.875-6.958C16.604 1.97 14.148 1.95 11.53 1.95c-5.438 0-9.863 4.41-9.866 9.833-.001 2.028.528 4.017 1.53 5.781l-.992 3.624 3.73-.978L6.647 19.15z"/>
                </svg>
                Message on WhatsApp
              </a>
              <a
                href="mailto:pritombhowmik360@gmail.com?subject=Arrange%20Competition%20Inquiry"
                className="w-full h-10 bg-[#F3F7F6] dark:bg-[#1A2B27] hover:bg-[#E8F0EE] dark:hover:bg-[#2C2C30] border border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 text-[#0F1C1A] dark:text-[#EDEDED] font-medium rounded-[8px] text-[14px] flex items-center justify-center gap-2 transition-colors"
              >
                <Mail className="w-4 h-4" strokeWidth={1.5} />
                Send email
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
