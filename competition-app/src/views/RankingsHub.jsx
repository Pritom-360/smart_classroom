import { useEffect, useState } from 'react';
import { Award } from 'lucide-react';
import { CardSkeletons } from '../components/Skeleton';

export default function RankingsHub({ competitionId = '' }) {
  const [mode, setMode] = useState(competitionId ? 'competition' : 'competition');
  const [selected, setSelected] = useState(competitionId);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const params = new URLSearchParams();
    if (mode === 'hall') params.set('view', 'hall');
    else if (selected) params.set('competitionId', selected);
    fetch(`/api/leaderboard?${params}`)
      .then((res) => res.json())
      .then((payload) => {
        setData(payload);
        if (!selected && payload.competitionId) setSelected(payload.competitionId);
      })
      .catch(() => setError('Rankings could not be loaded.'));
  }, [mode, selected]);

  if (error) return <p className="text-sm text-[#DC2626]">{error}</p>;
  if (!data) return <CardSkeletons count={2} />;

  const rows = data.leaderboard || [];
  const podium = data.podium || rows.filter((row) => row.placement && row.placement <= 3);

  return (
    <div className="space-y-5">
      {!competitionId && (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setMode('competition')} className={`h-9 px-3 rounded-lg text-sm ${mode === 'competition' ? 'bg-[#0F766E] text-white' : 'border'}`}>Competition rankings</button>
          <button type="button" onClick={() => setMode('hall')} className={`h-9 px-3 rounded-lg text-sm ${mode === 'hall' ? 'bg-[#0F766E] text-white' : 'border'}`}>Overall Hall of Fame</button>
        </div>
      )}
      {mode === 'competition' && !competitionId && (
        <select value={selected} onChange={(event) => setSelected(event.target.value)} className="w-full sm:w-80 h-10 rounded-lg border px-3 bg-transparent">
          {(data.competitions || []).map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
        </select>
      )}
      <div>
        <h2 className="font-display text-2xl">{mode === 'hall' ? 'SRLeague Hall of Fame' : (data.competition?.title || 'Competition leaderboard')}</h2>
        <p className="text-sm text-[#4A5C58] mt-1">
          {mode === 'hall'
            ? 'Overall reputation from competition badges, approved contributions, and verified gigs.'
            : 'This board belongs to one competition only.'}
        </p>
      </div>
      {mode === 'competition' && podium.length > 0 && (
        <div className="grid sm:grid-cols-3 gap-3">
          {podium.map((row) => (
            <article key={row.userId || row.name} className="srl-card rounded-2xl border bg-[#FFFFFF] dark:bg-[#12201D] p-4 text-center">
              <Award className="w-6 h-6 mx-auto text-[#B45309]" />
              <p className="text-xs mt-2">Place {row.placement}</p>
              <p className="font-medium">{row.name}</p>
              <p className="text-sm text-[#0F766E]">{row.points} pts</p>
            </article>
          ))}
        </div>
      )}
      <div className="rounded-2xl border overflow-hidden bg-[#FFFFFF] dark:bg-[#12201D]">
        <table className="w-full text-sm">
          <thead className="bg-[#E8F0EE] dark:bg-[#1A2B27] text-left">
            <tr>
              <th className="px-4 py-2">Rank</th>
              <th className="px-4 py-2">Student</th>
              <th className="px-4 py-2 text-right">Points</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={row.userId || `${row.name}-${index}`} className="border-t border-[#0F1C1A]/8">
                <td className="px-4 py-2 tabular">{row.placement || index + 1}</td>
                <td className="px-4 py-2">{row.name}</td>
                <td className="px-4 py-2 text-right tabular">{row.points}</td>
              </tr>
            ))}
            {!rows.length && (
              <tr><td colSpan="3" className="px-4 py-8 text-center text-[#6B7C77]">No results yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
