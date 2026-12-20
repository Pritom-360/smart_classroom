import { Link } from 'react-router-dom';
import AdminDrawer from './AdminDrawer';

export const adminField = 'w-full h-10 rounded-lg border border-[#0F1C1A]/8 dark:border-white/10 px-3 bg-transparent text-sm outline-none focus:ring-2 focus:ring-[#0F766E]/30';
export const adminArea = 'w-full min-h-24 rounded-lg border border-[#0F1C1A]/8 dark:border-white/10 p-3 bg-transparent text-sm outline-none focus:ring-2 focus:ring-[#0F766E]/30';
export const adminPrimary = 'inline-flex items-center justify-center h-10 px-4 rounded-lg bg-[#0F766E] text-white text-sm font-medium hover:bg-[#0D9488] disabled:opacity-50 disabled:cursor-wait';
export const adminGhost = 'inline-flex items-center justify-center h-9 px-3 rounded-lg border border-[#0F1C1A]/8 dark:border-white/10 text-sm hover:bg-[#E8F0EE] dark:hover:bg-[#1A2B27] disabled:opacity-50';
export const adminDanger = 'inline-flex items-center justify-center h-9 px-3 rounded-lg border border-[#DC2626]/20 text-sm text-[#DC2626] hover:bg-[#DC2626]/10 disabled:opacity-50';
export const adminCard = 'rounded-2xl border border-[#0F1C1A]/8 dark:border-white/10 bg-[#FFFFFF] dark:bg-[#12201D]';

export function AdminPage({ title, hint, actions, children }) {
  return (
    <div className="space-y-5 min-w-0">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-2xl sm:text-3xl tracking-tight">{title}</h1>
          {hint && <p className="text-sm text-[#4A5C58] dark:text-[#A1A1A6] mt-1">{hint}</p>}
        </div>
        {actions}
      </div>
      {children}
    </div>
  );
}

export function AdminCard({ label, value, hint, children }) {
  return (
    <div className={`${adminCard} p-4 min-w-0`}>
      {label && <p className="text-xs text-[#6B7C77]">{label}</p>}
      {value != null && <p className="text-2xl font-semibold mt-1 break-words">{value}</p>}
      {hint && <p className="text-xs text-[#6B7C77] mt-1">{hint}</p>}
      {children}
    </div>
  );
}

export function AdminSection({ title, actions, children }) {
  return (
    <section className={`${adminCard} p-4 space-y-3`}>
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          {title && <h2 className="font-medium">{title}</h2>}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

export function AdminBars({ rows = [] }) {
  const max = Math.max(1, ...rows.map((row) => Number(row.count || row.value || 0)));
  return (
    <div className="space-y-2">
      {rows.map((row) => {
        const value = Number(row.count || row.value || 0);
        return (
          <div key={row.label || row.day} className="grid grid-cols-[7rem_1fr_2.5rem] gap-2 items-center text-sm">
            <span className="truncate text-[#4A5C58] dark:text-[#A1A1A6]">{row.label || row.day}</span>
            <div className="h-2 rounded-full bg-[#E8F0EE] dark:bg-[#1A2B27] overflow-hidden">
              <div className="h-full bg-[#0F766E]" style={{ width: `${Math.round((value / max) * 100)}%` }} />
            </div>
            <span className="text-right tabular">{value}</span>
          </div>
        );
      })}
      {!rows.length && <p className="text-sm text-[#6B7C77]">No data in this range.</p>}
    </div>
  );
}

export function AdminGauge({ label, value, max, note }) {
  const pct = Math.min(100, Math.round((Number(value || 0) / Math.max(1, Number(max || 1))) * 100));
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-sm"><span>{label}</span><span>{value}/{max}</span></div>
      <div className="h-2 rounded-full bg-[#E8F0EE] dark:bg-[#1A2B27] overflow-hidden">
        <div className={`h-full ${pct > 85 ? 'bg-[#EA580C]' : 'bg-[#0F766E]'}`} style={{ width: `${pct}%` }} />
      </div>
      {note && <p className="text-xs text-[#6B7C77]">{note}</p>}
    </div>
  );
}

export function AdminMeter({ value = 0 }) {
  const pct = Math.max(0, Math.min(100, Number(value) || 0));
  const tone = pct >= 65 ? 'bg-[#0F766E]' : pct >= 35 ? 'bg-[#B45309]' : 'bg-[#94A3A0]';
  const label = pct >= 65 ? 'Complete' : pct >= 35 ? 'In progress' : 'Starter';
  return (
    <div className="min-w-[7.5rem]">
      <div className="flex items-center justify-between gap-2 text-[11px] text-[#6B7C77]">
        <span>{label}</span>
        <span className="tabular">{pct}%</span>
      </div>
      <div className="mt-1 h-1.5 rounded-full bg-[#E8F0EE] dark:bg-[#1A2B27] overflow-hidden">
        <div className={`h-full ${tone}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function AdminToggle({ checked, onChange, label, disabled }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={Boolean(checked)}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="inline-flex items-center gap-2 disabled:opacity-50"
    >
      <span className={`relative w-10 h-6 rounded-full transition-colors ${checked ? 'bg-[#0F766E]' : 'bg-[#D5E0DD] dark:bg-[#243833]'}`}>
        <span className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${checked ? 'translate-x-4' : ''}`} />
      </span>
      {label && <span className="text-sm">{label}</span>}
    </button>
  );
}

export function AdminBadge({ children, tone = 'muted' }) {
  const tones = {
    muted: 'bg-[#E8F0EE] text-[#4A5C58] dark:bg-[#1A2B27] dark:text-[#A1A1A6]',
    teal: 'bg-[#0F766E]/10 text-[#0F766E]',
    amber: 'bg-[#B45309]/10 text-[#B45309]',
    red: 'bg-[#DC2626]/10 text-[#DC2626]',
    green: 'bg-[#047857]/10 text-[#047857]',
  };
  return <span className={`inline-flex items-center h-6 px-2 rounded-full text-[11px] font-medium ${tones[tone] || tones.muted}`}>{children}</span>;
}

export function AdminTabs({ tabs, value, onChange }) {
  return (
    <div className="flex flex-wrap gap-1 p-1 rounded-xl bg-[#E8F0EE] dark:bg-[#1A2B27] w-fit max-w-full">
      {tabs.map(([id, label]) => (
        <button
          key={id}
          type="button"
          onClick={() => onChange(id)}
          className={`h-8 px-3 rounded-lg text-sm whitespace-nowrap ${value === id ? 'bg-[#FFFFFF] dark:bg-[#12201D] text-[#0F1C1A] dark:text-[#EDEDED] shadow-sm' : 'text-[#4A5C58] dark:text-[#A1A1A6]'}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export function AdminBreadcrumb({ items }) {
  return (
    <nav className="flex flex-wrap items-center gap-1 text-sm text-[#6B7C77]">
      {items.map((item, index) => (
        <span key={`${item.label}-${index}`} className="inline-flex items-center gap-1">
          {index > 0 && <span>/</span>}
          {item.to ? <Link to={item.to} className="hover:text-[#0F766E]">{item.label}</Link> : <span className="text-[#0F1C1A] dark:text-[#EDEDED]">{item.label}</span>}
        </span>
      ))}
    </nav>
  );
}

export function AdminEmpty({ children }) {
  return <p className="text-sm text-[#6B7C77] py-6 text-center">{children}</p>;
}

export function AdminRow({ children, className = '' }) {
  return <div className={`${adminCard} px-3 py-3 flex flex-wrap items-center justify-between gap-3 ${className}`}>{children}</div>;
}

export function AdminNotice({ children, tone = 'info' }) {
  const tones = {
    info: 'border-[#0F766E]/20 bg-[#0F766E]/8 text-[#0F1C1A] dark:text-[#EDEDED]',
    warn: 'border-[#EA580C]/30 bg-[#EA580C]/10',
    error: 'border-[#DC2626]/30 bg-[#DC2626]/10 text-[#DC2626]',
  };
  return <p className={`text-sm rounded-xl border px-3 py-2 ${tones[tone] || tones.info}`}>{children}</p>;
}

export { AdminDrawer };
