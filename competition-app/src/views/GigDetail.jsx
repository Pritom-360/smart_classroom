import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api, taka } from '../portal/client';
import { rememberReturn } from '../portal/returnTo';
import { CardSkeletons } from '../components/Skeleton';

export default function GigDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [thread, setThread] = useState([]);
  const [pitch, setPitch] = useState('I can deliver this well and on time.');
  const [turnaround, setTurnaround] = useState('3 days');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [message, setMessage] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [stars, setStars] = useState(5);
  const [review, setReview] = useState('');
  const [msg, setMsg] = useState('');

  const load = async () => {
    const payload = await fetch(`/api/gigs?view=detail&id=${encodeURIComponent(id)}`).then((res) => res.json());
    setData(payload);
    if (user) {
      api(`/api/gigs?view=thread&id=${encodeURIComponent(id)}`, { auth: true }).then((row) => setThread(row.messages || [])).catch(() => setThread([]));
      api('/api/league?view=me', { auth: true }).then((row) => {
        if (row.profile?.cvUrl) setPortfolioUrl(row.profile.cvUrl);
      }).catch(() => {});
    }
  };

  useEffect(() => { load().catch((err) => setMsg(err.message)); }, [id, user]);

  if (!data?.gig) return <div className="max-w-3xl mx-auto px-4 py-8"><CardSkeletons count={2} /></div>;
  const gig = data.gig;
  const mine = user && user.$id === gig.posterId;

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-5">
      <div className="flex flex-wrap gap-3 text-sm">
        <Link to="/microjobs" className="underline">Back to Microjobs</Link>
        <button type="button" className="underline" onClick={() => navigator.clipboard.writeText(`${window.location.origin}/gigs/${gig.slug || gig.id}`)}>Copy public link</button>
      </div>
      <div>
        <p className="text-xs text-[#0F766E]">{gig.category}</p>
        <h1 className="font-display text-3xl">{gig.title}</h1>
        <p className="text-sm mt-2 whitespace-pre-wrap">{gig.scope}</p>
        <p className="text-sm mt-2">{taka(gig.budget)} {gig.budgetType} · {gig.urgency} · {gig.deadline || 'No deadline'}</p>
        <p className="text-xs text-[#6B7C77] mt-1">{gig.posterName} {gig.posterTrust?.verifiedStudent ? '· Verified Student' : ''} · Trust {gig.posterTrust?.trustScore}</p>
      </div>
      <p className="text-sm rounded-xl border p-3 bg-[#FFF7ED] dark:bg-[#1A2B27]">Keep payment talk and delivery proof in this workspace. Do not send a blind advance.</p>
      {msg && <p className="text-sm">{msg}</p>}

      {user && !mine && gig.status === 'open' && (
        <form className="rounded-2xl border p-4 space-y-2" onSubmit={async (event) => {
          event.preventDefault();
          try {
            await api('/api/gigs', { auth: true, method: 'POST', body: { op: 'apply', gigId: gig.id, pitch, turnaround, portfolioUrl } });
            setMsg('Applied. The client can see your pitch now.');
            load();
          } catch (err) {
            setMsg(err.message);
          }
        }}>
          <h2 className="font-medium">Apply in one step</h2>
          <textarea value={pitch} onChange={(event) => setPitch(event.target.value)} className="w-full min-h-20 rounded-lg border p-3 bg-transparent" />
          <input value={turnaround} onChange={(event) => setTurnaround(event.target.value)} className="w-full h-10 rounded-lg border px-3 bg-transparent" />
          <input value={portfolioUrl} onChange={(event) => setPortfolioUrl(event.target.value)} placeholder="Portfolio or CV link" className="w-full h-10 rounded-lg border px-3 bg-transparent" />
          <button className="h-10 px-4 rounded-lg bg-[#0F766E] text-white">Apply</button>
        </form>
      )}
      {!user && <button type="button" className="underline" onClick={() => { rememberReturn(`/microjobs/${id}`); navigate('/login'); }}>Sign in to apply</button>}

      {mine && (
        <section className="space-y-2">
          <h2 className="font-medium">Applicants</h2>
          {(data.applications || []).map((row) => (
            <article key={row.id} className="rounded-2xl border p-4 space-y-1">
              <p className="font-medium">{row.displayName} {row.trust?.verifiedStudent ? '· Verified' : ''} {row.trust?.pro ? '· Pro' : ''}</p>
              <p className="text-sm">{row.pitch}</p>
              <p className="text-xs text-[#6B7C77]">{row.turnaround} · {row.trust?.gigsCompleted || 0} gigs · {row.trust?.ratingAvg || 0}★</p>
              {row.portfolioUrl && <a className="text-sm underline" href={row.portfolioUrl} target="_blank" rel="noreferrer">Portfolio</a>}
              {gig.status === 'open' && <button type="button" className="text-sm underline" onClick={async () => { await api('/api/gigs', { auth: true, method: 'POST', body: { op: 'hire', gigId: gig.id, applicationId: row.id } }); load(); }}>Hire</button>}
            </article>
          ))}
          {gig.status === 'open' && <Link to={`/pro?boost=${gig.id}`} className="text-sm underline">Boost this gig</Link>}
        </section>
      )}

      {user && (
        <section className="space-y-2">
          <h2 className="font-medium">Workspace</h2>
          {thread.map((row) => (
            <article key={row.$id} className="rounded-xl border p-3 text-sm">
              <p className="font-medium">{row.displayName}</p>
              <p>{row.body}</p>
              {row.linkUrl && <a className="underline" href={row.linkUrl} target="_blank" rel="noreferrer">Open deliverable</a>}
              {row.imageUrl && <img src={row.imageUrl} alt="" className="mt-2 max-h-48 rounded-lg" />}
            </article>
          ))}
          <form className="space-y-2" onSubmit={async (event) => {
            event.preventDefault();
            await api('/api/gigs', { auth: true, method: 'POST', body: { op: 'message', gigId: gig.id, body: message, linkUrl } });
            setMessage('');
            load();
          }}>
            <textarea value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Message or delivery note" className="w-full min-h-16 rounded-lg border p-3 bg-transparent" />
            <input value={linkUrl} onChange={(event) => setLinkUrl(event.target.value)} placeholder="Optional https deliverable link" className="w-full h-10 rounded-lg border px-3 bg-transparent" />
            <button className="h-10 px-4 rounded-lg border">Send</button>
          </form>
        </section>
      )}

      {user && (gig.status === 'hired' || gig.status === 'completed') && (mine || user.$id === gig.hiredUserId) && (
        <div className="flex flex-wrap gap-2">
          {gig.status === 'hired' && <button type="button" className="h-10 px-4 rounded-lg bg-[#0F766E] text-white" onClick={async () => { await api('/api/gigs', { auth: true, method: 'POST', body: { op: 'complete', gigId: gig.id } }); load(); }}>Mark completed</button>}
          {gig.status === 'completed' && (
            <form className="flex flex-wrap gap-2" onSubmit={async (event) => {
              event.preventDefault();
              await api('/api/gigs', { auth: true, method: 'POST', body: { op: 'review', gigId: gig.id, stars, body: review } });
              setMsg('Review saved.');
            }}>
              <select value={stars} onChange={(event) => setStars(Number(event.target.value))} className="h-10 rounded-lg border px-3 bg-transparent">{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} stars</option>)}</select>
              <input value={review} onChange={(event) => setReview(event.target.value)} placeholder="Short review" className="h-10 rounded-lg border px-3 bg-transparent" />
              <button className="h-10 px-4 rounded-lg border">Leave review</button>
            </form>
          )}
        </div>
      )}

      {user && (
        <button type="button" className="text-sm underline text-[#DC2626]" onClick={async () => {
          const reason = window.prompt('Why are you reporting this gig?');
          if (!reason) return;
          await api('/api/gigs', { auth: true, method: 'POST', body: { op: 'report', targetType: 'gig', targetId: gig.id, reason } });
          setMsg('Report sent to admin.');
        }}>Report this gig</button>
      )}
    </div>
  );
}
