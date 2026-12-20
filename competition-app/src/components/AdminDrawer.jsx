import { useEffect } from 'react';

export default function AdminDrawer({ open, title, dirty, onClose, onSave, onDelete, saving, children }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') requestClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const requestClose = () => {
    if (dirty && !window.confirm('You have unsaved changes. Close anyway?')) return;
    onClose();
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[80] flex justify-end">
      <button type="button" className="absolute inset-0 bg-black/40" aria-label="Close editor" onClick={requestClose} />
      <aside className="relative h-full w-full sm:w-[min(520px,100%)] bg-[#FFFFFF] dark:bg-[#12201D] border-l border-[#0F1C1A]/8 dark:border-white/10 flex flex-col shadow-2xl">
        <div className="px-5 py-4 border-b border-[#0F1C1A]/8 dark:border-white/10 flex items-center justify-between gap-3">
          <h2 className="font-display text-xl">{title}</h2>
          <button type="button" className="h-9 px-3 rounded-lg border border-[#0F1C1A]/8 dark:border-white/10 text-sm" onClick={requestClose}>Close</button>
        </div>
        <div className="flex-1 overflow-y-auto p-5 space-y-3">{children}</div>
        {(onSave || onDelete) && (
          <div className="px-5 py-4 border-t border-[#0F1C1A]/8 dark:border-white/10 flex flex-wrap gap-2">
            {onSave && <button type="button" disabled={saving} onClick={onSave} className="h-10 px-4 rounded-lg bg-[#0F766E] text-white text-sm disabled:opacity-50">{saving ? 'Saving…' : 'Save'}</button>}
            {onDelete && <button type="button" disabled={saving} onClick={onDelete} className="h-10 px-4 rounded-lg border border-[#DC2626]/20 text-[#DC2626] text-sm">Delete</button>}
          </div>
        )}
      </aside>
    </div>
  );
}
