import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../portal/client';
import { readCache, writeCache } from '../portal/cache';
import { rememberReturn } from '../portal/returnTo';
import { PageBar } from '../components/LoadGate';
import { CardSkeletons } from '../components/Skeleton';

function youtubeFrom(url) {
  const raw = String(url || '');
  if (/^[\w-]{11}$/.test(raw)) return raw;
  const match = raw.match(/(?:v=|youtu\.be\/|embed\/)([\w-]{11})/);
  return match ? match[1] : '';
}

function Countdown({ workshop }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  if (!workshop) return null;
  const start = Date.parse(workshop.workshopDate);
  const delta = start - now;
  if (delta < -2 * 60 * 60 * 1000) return null;
  const live = delta <= 0;
  const total = Math.max(0, delta);
  const days = Math.floor(total / 86400000);
  const hours = Math.floor((total % 86400000) / 3600000);
  const mins = Math.floor((total % 3600000) / 60000);
  const secs = Math.floor((total % 60000) / 1000);
  return (
    <a href="#live-workshops" className="block rounded-2xl border border-[#0F766E]/30 bg-[#0F766E]/10 p-4">
      <p className="text-xs uppercase tracking-wide">Next workshop</p>
      <p className="font-medium">{workshop.title}</p>
      <p className="font-mono text-lg">{live ? 'Session is LIVE' : `${days}d : ${hours}h : ${mins}m : ${secs}s`}</p>
    </a>
  );
}

export default function Workshops() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const cached = readCache('workshops');
  const [rows, setRows] = useState(cached?.workshops || []);
  const [detail, setDetail] = useState(null);
  const [cinema, setCinema] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(!cached);
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState('');

  useEffect(() => {
    api('/api/workshops')
      .then((data) => {
        setRows(data.workshops || []);
        writeCache('workshops', data);
      })
      .catch(() => { if (!cached) setError('Workshop list could not be loaded. Start the local server with npm run dev, then open http://localhost:3000.'); })
      .finally(() => setLoading(false));
  }, []);

  const liveAll = rows.filter((row) => row.status === 'active');
  const archivedAll = rows.filter((row) => row.status === 'archived');
  const live = liveAll.slice((page - 1) * 4, page * 4);
  const archived = archivedAll.slice((page - 1) * 4, page * 4);
  const pages = Math.max(1, Math.ceil(Math.max(liveAll.length, archivedAll.length) / 4));
  const next = useMemo(() => liveAll.slice().sort((a, b) => Date.parse(a.workshopDate) - Date.parse(b.workshopDate))[0], [liveAll]);

  const access = async (workshop) => {
    if (!user) {
      rememberReturn('/workshops');
      navigate('/login');
      return;
    }
    setBusy(true);
    try {
      const data = await api('/api/quick-register', { auth: true, method: 'POST', body: { kind: 'workshop', id: workshop.id } });
      setConfirm(data.already ? `Already registered for ${data.title}.` : `Registered for ${data.title}.`);
      const accessData = await api('/api/workshops', { auth: true, method: 'POST', body: { workshopId: workshop.id } });
      if (workshop.status === 'active' && accessData.meetingLink) {
        window.open(accessData.meetingLink, '_blank', 'noopener,noreferrer');
        return;
      }
      if (accessData.recordingUrl) setCinema(accessData);
    } finally {
      setBusy(false);
    }
  };

  const Card = ({ workshop, archivedCard }) => (
    <article className="border border-[#0F1C1A]/10 rounded-2xl overflow-hidden bg-[#FFFFFF] dark:bg-[#12201D]">
      <div className="aspect-video bg-[#E8F0EE] dark:bg-[#1A2B27] relative">
        {workshop.imageUrl && <img src={workshop.imageUrl} alt="" className="w-full h-full object-cover" />}
        <span className={`absolute top-3 left-3 text-xs px-2 py-1 rounded-full ${archivedCard ? 'bg-black/70 text-white' : 'bg-[#DC2626] text-white'}`}>
          {archivedCard ? 'Archived' : 'Live'}
        </span>
      </div>
      <div className="p-4 space-y-2">
        <p className="text-xs text-[#6B7C77]">{workshop.workshopDate ? new Date(workshop.workshopDate).toLocaleString() : ''}</p>
        <h2 className="font-medium">{workshop.title}</h2>
        <p className="text-sm line-clamp-3 text-[#4A5C58] dark:text-[#A1A1A6]">{workshop.description}</p>
        <div className="flex gap-3 text-sm">
          <button type="button" className="underline cursor-pointer" onClick={() => setDetail(workshop)}>Details</button>
          <button type="button" className="font-medium text-[#0F766E] cursor-pointer disabled:cursor-wait" disabled={busy} onClick={() => access(workshop)}>{archivedCard ? 'Watch recording' : 'Join live'}</button>
        </div>
      </div>
    </article>
  );

  return (
    <div className="max-w-6xl mx-auto px-4 py-10 space-y-8">
      <Countdown workshop={next} />
      <div>
        <p className="text-xs uppercase tracking-wide text-[#0F766E]">SRLeague</p>
        <h1 className="font-display text-4xl">Workshops</h1>
      </div>
      {loading && !rows.length && <CardSkeletons />}
      {confirm && <p className="text-sm text-[#16A34A] font-medium">{confirm}</p>}
      {error && <p className="text-sm text-[#DC2626]">{error}</p>}
      <section id="live-workshops" className="space-y-3">
        <h2 className="font-display text-2xl">Live and upcoming</h2>
        <div className="grid md:grid-cols-2 gap-4">{live.map((workshop) => <Card key={workshop.id} workshop={workshop} />)}</div>
        {!live.length && <p className="text-sm text-[#6B7C77]">No live workshops.</p>}
      </section>
      <section className="space-y-3">
        <h2 className="font-display text-2xl">Archives</h2>
        <div className="grid md:grid-cols-2 gap-4">{archived.map((workshop) => <Card key={workshop.id} workshop={workshop} archivedCard />)}</div>
        <PageBar page={page} pages={pages} onPage={setPage} />
      </section>
      {detail && (
        <div className="fixed inset-0 z-[70] bg-black/40 flex items-center justify-center p-4" onClick={() => setDetail(null)}>
          <div className="bg-[#FFFFFF] dark:bg-[#12201D] rounded-2xl max-w-lg w-full overflow-hidden" onClick={(event) => event.stopPropagation()}>
            {detail.imageUrl && <img src={detail.imageUrl} alt="" className="w-full aspect-video object-cover" />}
            <div className="p-5 space-y-3">
              <h3 className="font-display text-2xl">{detail.title}</h3>
              <p className="text-sm whitespace-pre-wrap">{detail.description}</p>
              <button type="button" className="h-10 px-4 rounded-lg bg-[#0F766E] text-white" onClick={() => access(detail)}>
                {detail.status === 'archived' ? 'Watch recording' : 'Join live'}
              </button>
            </div>
          </div>
        </div>
      )}
      {cinema && (
        <div className="fixed inset-0 z-[80] bg-black flex flex-col">
          <div className="flex justify-between text-white p-3">
            <p>{cinema.title}</p>
            <div className="flex gap-3">
              <a href={cinema.recordingUrl} target="_blank" rel="noreferrer" className="underline">Open</a>
              <button type="button" onClick={() => setCinema(null)}>Close</button>
            </div>
          </div>
          <iframe title={cinema.title} className="flex-1 w-full" src={`https://www.youtube.com/embed/${youtubeFrom(cinema.recordingUrl)}?rel=0`} allowFullScreen />
        </div>
      )}
    </div>
  );
}
