import React, { useEffect, useState } from 'react';
import { api } from '../portal/client';

export default function BroadcastPopup() {
  const [item, setItem] = useState(null);

  useEffect(() => {
    if (sessionStorage.getItem('announcement_shown')) return;
    api('/api/announcements')
      .then((data) => {
        if (data.announcement) setItem(data.announcement);
      })
      .catch(() => {});
  }, []);

  if (!item) return null;
  const close = () => {
    sessionStorage.setItem('announcement_shown', 'true');
    setItem(null);
  };

  return (
    <div className="fixed inset-0 z-[80] bg-black/45 flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-[#FDFBF7] dark:bg-[#19191B] rounded-2xl overflow-hidden border border-[#1F1B16]/10">
        {item.imageUrl && <img src={item.imageUrl} alt="" className="w-full aspect-video object-cover" />}
        <div className="p-5 space-y-3">
          <p className="text-xs uppercase tracking-wide text-[#0F766E]">Announcement</p>
          <h2 className="font-display text-2xl">{item.title}</h2>
          <p className="whitespace-pre-wrap text-sm text-[#5E554A] dark:text-[#A1A1A6]">{item.message}</p>
          <div className="flex gap-2">
            {item.actionUrl && (
              <a href={item.actionUrl} className="h-10 px-4 rounded-lg bg-[#0F766E] text-white dark:bg-[#EDEDED] dark:text-[#141415] inline-flex items-center" onClick={close}>
                Learn more
              </a>
            )}
            <button type="button" onClick={close} className="h-10 px-4 rounded-lg border border-[#1F1B16]/15">Dismiss</button>
          </div>
        </div>
      </div>
    </div>
  );
}
