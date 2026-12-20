import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';

export default function GlobalSearch() {
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    const onKey = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        if (location.pathname.startsWith('/admin')) return;
        event.preventDefault();
        setOpen(true);
      }
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [location.pathname]);

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 20);
  }, [open]);

  useEffect(() => {
    setOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!open || query.trim().length < 2) {
      setResults([]);
      return undefined;
    }
    const timer = setTimeout(() => {
      setBusy(true);
      fetch(`/api/search?q=${encodeURIComponent(query.trim())}`)
        .then((res) => res.json())
        .then((data) => setResults(data.results || []))
        .catch(() => setResults([]))
        .finally(() => setBusy(false));
    }, 180);
    return () => clearTimeout(timer);
  }, [query, open]);

  const go = (item) => {
    setOpen(false);
    setQuery('');
    if (item.external) window.location.href = item.href;
    else navigate(item.href);
  };

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="h-8 px-2.5 rounded-[8px] bg-[#E8F0EE] dark:bg-[#1A2B27] flex items-center gap-1.5 text-[12px] text-[#4A5C58]" aria-label="Search SRLeague">
        <Search className="w-4 h-4" />
        <span className="hidden 2xl:inline">Search</span>
        <span className="hidden 2xl:inline text-[10px] opacity-70">Ctrl K</span>
      </button>
      {open && (
        <div className="fixed inset-0 z-[95] bg-black/40 p-4 flex items-start justify-center pt-[12vh]" onClick={() => setOpen(false)}>
          <div className="w-full max-w-xl rounded-2xl bg-[#FFFFFF] dark:bg-[#12201D] border border-[#0F1C1A]/10 shadow-xl overflow-hidden" onClick={(event) => event.stopPropagation()}>
            <input
              ref={inputRef}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search notes, labs, Learn, workshops, competitions, people, squads, gigs"
              className="w-full h-12 px-4 bg-transparent outline-none border-b border-[#0F1C1A]/10"
            />
            <div className="max-h-80 overflow-y-auto">
              {busy && <p className="px-4 py-3 text-sm text-[#6B7C77]">Searching…</p>}
              {!busy && query.trim().length >= 2 && !results.length && <p className="px-4 py-3 text-sm text-[#6B7C77]">No matches.</p>}
              {results.map((item, index) => (
                <button key={`${item.kind}-${item.title}-${index}`} type="button" onClick={() => go(item)} className="w-full text-left px-4 py-3 hover:bg-[#E8F0EE] dark:hover:bg-[#1A2B27] flex justify-between gap-3">
                  <span className="truncate">{item.title}</span>
                  <span className="text-xs text-[#0F766E] shrink-0">{item.kind}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
