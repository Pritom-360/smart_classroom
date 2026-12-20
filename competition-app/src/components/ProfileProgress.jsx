import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../portal/client';
import { profileProgress } from '../portal/profileProgress';

export default function ProfileProgress() {
  const [profile, setProfile] = useState(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    api('/api/league?view=me', { auth: true }).then((data) => setProfile(data.profile)).catch(() => {});
  }, []);

  if (!profile) return null;
  const progress = profileProgress(profile);
  if (progress.complete && progress.unlocks.every((item) => item.ready || item.id === 'verified')) return null;

  return (
    <section className="rounded-2xl border border-[#0F1C1A]/10 bg-[#FFFFFF] dark:bg-[#12201D] px-4 py-3 space-y-2">
      <button type="button" className="w-full flex items-center gap-3 text-left" onClick={() => setOpen((value) => !value)}>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="font-medium">Profile {progress.percent}% complete</span>
            <span className="text-xs text-[#6B7C77]">{open ? 'Hide unlocks' : 'Show unlocks'}</span>
          </div>
          <div className="mt-2 h-1.5 rounded-full bg-[#E8F0EE] dark:bg-[#1A2B27] overflow-hidden">
            <div className="h-full bg-[#0F766E]" style={{ width: `${progress.percent}%` }} />
          </div>
        </div>
      </button>
      {open && (
        <div className="space-y-2 pt-1">
          {progress.next && <p className="text-sm text-[#4A5C58]">Next unlock: {progress.next.label}. {progress.next.hint}</p>}
          <ul className="grid gap-2 text-sm sm:grid-cols-2">
            {progress.unlocks.map((item) => (
              <li key={item.id} className={`rounded-xl border p-3 ${item.ready ? 'border-[#0F766E]/30' : ''}`}>
                <p className="font-medium">{item.ready ? 'Unlocked' : 'Locked'} · {item.label}</p>
                <p className="text-xs text-[#6B7C77] mt-1">{item.hint}</p>
              </li>
            ))}
          </ul>
          <Link to="/profile/edit" className="text-sm underline">Open profile</Link>
        </div>
      )}
    </section>
  );
}
