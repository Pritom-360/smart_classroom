import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Menu, Search, X } from 'lucide-react';
import { api } from '../portal/client';

const items = [
  ['/admin', 'Overview'],
  ['/admin/courses', 'Notes & Subjects'],
  ['/admin/portal', 'Learn & Workshops'],
  ['/admin/competitions', 'Competitions'],
  ['/admin/revenue', 'Gigs & Revenue'],
  ['/admin/users', 'Users & Surveys'],
  ['/admin/community', 'Community & Tools'],
  ['/admin/comms', 'Communications'],
  ['/admin/ops', 'AI, SEO & Security'],
  ['/admin/settings', 'Site Settings'],
];

function isActivePath(pathname, to) {
  if (to === '/admin') return pathname === '/admin';
  if (to === '/admin/revenue') return pathname.startsWith('/admin/revenue') || pathname.startsWith('/admin/gigs');
  if (to === '/admin/users') return pathname.startsWith('/admin/users') || pathname.startsWith('/admin/surveys');
  if (to === '/admin/community') return ['/admin/community', '/admin/resources', '/admin/contributions'].some((path) => pathname.startsWith(path));
  if (to === '/admin/comms') return ['/admin/comms', '/admin/broadcasts', '/admin/mail', '/admin/mail-ops'].some((path) => pathname.startsWith(path));
  if (to === '/admin/ops') return ['/admin/ops', '/admin/mentor', '/admin/seo', '/admin/security'].some((path) => pathname.startsWith(path));
  if (to === '/admin/competitions') return pathname.startsWith('/admin/competitions') || pathname.startsWith('/admin/create') || pathname.startsWith('/admin/edit') || pathname.startsWith('/admin/results');
  return pathname === to || pathname.startsWith(`${to}/`);
}

export default function AdminLayout() {
  const [open, setOpen] = useState(false);
  const [jump, setJump] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const navigate = useNavigate();
  const location = useLocation();
  const current = items.find(([to]) => isActivePath(location.pathname, to))?.[1] || 'Admin';

  useEffect(() => {
    document.documentElement.setAttribute('data-admin-os', '1');
    return () => document.documentElement.removeAttribute('data-admin-os');
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onKey = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        event.stopPropagation();
        setJump(true);
      }
      if (event.key === 'Escape') {
        setJump(false);
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  useEffect(() => {
    if (!jump || query.trim().length < 2) {
      setResults([]);
      return undefined;
    }
    const timer = setTimeout(() => {
      api(`/api/admin-search?q=${encodeURIComponent(query.trim())}`, { auth: true })
        .then((data) => setResults(data.results || []))
        .catch(() => setResults([]));
    }, 180);
    return () => clearTimeout(timer);
  }, [jump, query]);

  const nav = (
    <nav className="space-y-1">
      {items.map(([to, label]) => (
        <NavLink
          key={to}
          to={to}
          end={to === '/admin'}
          onClick={() => setOpen(false)}
          className={() => `block px-3 py-2.5 rounded-xl text-sm ${isActivePath(location.pathname, to) ? 'bg-[#0F766E] text-white' : 'text-[#4A5C58] dark:text-[#A1A1A6] hover:bg-[#E8F0EE] dark:hover:bg-[#1A2B27]'}`}
        >
          {label}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div data-admin-os="1" className="min-h-[calc(100vh-4rem)]">
      <div className="lg:hidden sticky top-16 z-40 border-b border-[#0F1C1A]/8 dark:border-white/10 bg-[#F3F7F6]/95 dark:bg-[#0B1614]/95 backdrop-blur-md px-4 py-3 flex items-center gap-2">
        <button type="button" className="h-10 w-10 rounded-xl bg-[#FFFFFF] dark:bg-[#12201D] border border-[#0F1C1A]/8 dark:border-white/10 flex items-center justify-center" onClick={() => setOpen(true)} aria-label="Open admin menu">
          <Menu className="w-4 h-4" />
        </button>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] uppercase tracking-wide text-[#6B7C77]">Founder OS</p>
          <p className="text-sm font-medium truncate">{current}</p>
        </div>
        <button type="button" className="h-10 px-3 rounded-xl bg-[#FFFFFF] dark:bg-[#12201D] border border-[#0F1C1A]/8 dark:border-white/10 text-sm inline-flex items-center gap-1.5" onClick={() => setJump(true)}>
          <Search className="w-4 h-4" />
          Jump
        </button>
      </div>

      {open && (
        <div className="lg:hidden fixed inset-0 z-[70]">
          <button type="button" className="absolute inset-0 bg-black/40" aria-label="Close admin menu" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-[min(20rem,88vw)] bg-[#FFFFFF] dark:bg-[#12201D] border-r border-[#0F1C1A]/8 dark:border-white/10 p-4 overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <div>
                <p className="text-[11px] uppercase tracking-wide text-[#6B7C77]">SRLeague</p>
                <p className="font-medium">Admin OS</p>
              </div>
              <button type="button" className="h-9 w-9 rounded-lg border border-[#0F1C1A]/8 dark:border-white/10 flex items-center justify-center" onClick={() => setOpen(false)} aria-label="Close admin menu">
                <X className="w-4 h-4" />
              </button>
            </div>
            {nav}
          </aside>
        </div>
      )}

      <div className="max-w-7xl mx-auto px-4 py-5 lg:grid lg:grid-cols-[240px_1fr] gap-6 overflow-x-hidden">
        <aside className="hidden lg:block rounded-2xl border border-[#0F1C1A]/8 dark:border-white/10 bg-[#FFFFFF] dark:bg-[#12201D] p-3 h-fit lg:sticky lg:top-20">
          <p className="px-3 pb-3 text-[11px] uppercase tracking-wide text-[#6B7C77]">Founder OS</p>
          {nav}
        </aside>
        <div className="min-w-0">
          <div className="hidden lg:flex justify-end mb-4">
            <button type="button" className="h-9 px-3 rounded-lg border border-[#0F1C1A]/8 dark:border-white/10 text-sm inline-flex items-center gap-2 text-[#4A5C58]" onClick={() => setJump(true)}>
              <Search className="w-4 h-4" />
              Search admin
              <span className="text-[10px] opacity-70">Ctrl K</span>
            </button>
          </div>
          <Outlet />
        </div>
      </div>

      {jump && (
        <div className="fixed inset-0 z-[85] bg-black/30 flex items-start justify-center p-4 pt-24" onClick={() => setJump(false)}>
          <div className="w-full max-w-lg rounded-2xl bg-[#FFFFFF] dark:bg-[#12201D] border border-[#0F1C1A]/8 dark:border-white/10 p-3 space-y-2 shadow-xl" onClick={(event) => event.stopPropagation()}>
            <input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="User, TrxID, CSE103, gig, or section" className="w-full h-11 rounded-lg border border-[#0F1C1A]/8 dark:border-white/10 px-3 bg-transparent" />
            <div className="max-h-72 overflow-y-auto">
              {results.map((item) => (
                <button key={`${item.type}-${item.label}`} type="button" className="w-full text-left px-3 py-2 rounded-lg hover:bg-[#E8F0EE] dark:hover:bg-[#1A2B27] text-sm" onClick={() => { setJump(false); setQuery(''); navigate(item.href); }}>
                  <span className="text-xs text-[#6B7C77] mr-2">{item.type}</span>{item.label}
                </button>
              ))}
              {query.trim().length >= 2 && !results.length && <p className="px-3 py-2 text-sm text-[#6B7C77]">No matches.</p>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
