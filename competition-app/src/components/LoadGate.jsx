import { useEffect, useState } from 'react';

export default function LoadGate({ active, label = 'Loading' }) {
  const [pct, setPct] = useState(8);
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    if (!active) return undefined;
    setPct(8);
    setSlow(false);
    const timer = setInterval(() => {
      setPct((current) => (current >= 92 ? current : current + Math.max(1, Math.round((92 - current) / 7))));
    }, 160);
    const wait = setTimeout(() => setSlow(true), 12000);
    return () => {
      clearInterval(timer);
      clearTimeout(wait);
    };
  }, [active]);

  if (!active) return null;

  return (
    <div className="fixed inset-0 z-[90] bg-[#F3F7F6]/80 dark:bg-[#0B1614]/75 backdrop-blur-[2px] flex items-center justify-center px-4">
      <div className="w-full max-w-xs rounded-2xl border border-[#0F1C1A]/10 dark:border-white/10 bg-[#FFFFFF] dark:bg-[#12201D] p-5 space-y-3 shadow-lg">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full border-2 border-[#0F766E] border-t-transparent animate-spin" />
          <p className="text-sm font-medium">{label}</p>
        </div>
        <div className="h-2 rounded-full bg-[#E8F0EE] dark:bg-[#1A2B27] overflow-hidden">
          <div className="h-full bg-[#0F766E] transition-[width] duration-150" style={{ width: `${pct}%` }} />
        </div>
        <p className="text-xs tabular text-[#4A5C58] dark:text-[#A1A1A6]">{pct}%</p>
        {slow && <p className="text-xs text-[#4A5C58]">Still working. If this stays here, refresh or check your connection.</p>}
      </div>
    </div>
  );
}

export function PageBar({ page, pages, onPage }) {
  if (pages <= 1) return null;
  return (
    <div className="flex items-center justify-between gap-2 text-sm pt-2">
      <button type="button" className="h-8 px-3 rounded-lg border border-[#0F1C1A]/15 cursor-pointer hover:bg-[#E8F0EE] dark:hover:bg-[#1A2B27] disabled:opacity-40 disabled:cursor-not-allowed" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
      <span className="tabular text-[#4A5C58]">{page} / {pages}</span>
      <button type="button" className="h-8 px-3 rounded-lg border border-[#0F1C1A]/15 cursor-pointer hover:bg-[#E8F0EE] dark:hover:bg-[#1A2B27] disabled:opacity-40 disabled:cursor-not-allowed" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
    </div>
  );
}
