import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../portal/client';
import { profileProgress } from '../portal/profileProgress';

export default function ProfileProgress({ compact = false }) {
  const [profile, setProfile] = useState(null);

  useEffect(() => {
    api('/api/league?view=me', { auth: true }).then((data) => setProfile(data.profile)).catch(() => {});
  }, []);

  if (!profile) return null;
  const progress = profileProgress(profile);
  if (progress.complete && progress.unlocks.every((item) => item.ready || item.id === 'verified')) return null;

  return (
    <section className="rounded-2xl border border-[#0F1C1A]/10 bg-[#FFFFFF] dark:bg-[#12201D] p-4 space-y-3">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-wide text-[#0F766E]">Profile progress</p>
          <h2 className="font-medium">{progress.percent}% complete</h2>
        </div>
        <Link to="/profile/edit" className="text-sm underline">Open profile</Link>
      </div>
      <div className="h-2 rounded-full bg-[#E8F0EE] dark:bg-[#1A2B27] overflow-hidden">
        <div className="h-full bg-[#0F766E]" style={{ width: `${progress.percent}%` }} />
      </div>
      {progress.next && <p className="text-sm text-[#4A5C58]">Next unlock: {progress.next.label}. {progress.next.hint}</p>}
      <ul className={`grid gap-2 text-sm ${compact ? 'sm:grid-cols-2' : 'sm:grid-cols-2'}`}>
        {progress.unlocks.map((item) => (
          <li key={item.id} className={`rounded-xl border p-3 ${item.ready ? 'border-[#0F766E]/30' : ''}`}>
            <p className="font-medium">{item.ready ? 'Unlocked' : 'Locked'} · {item.label}</p>
            <p className="text-xs text-[#6B7C77] mt-1">{item.hint}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
