import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api, taka } from '../portal/client';
import { rememberReturn } from '../portal/returnTo';
import { CardSkeletons } from '../components/Skeleton';

export default function Gigs() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [category, setCategory] = useState('');
  const [sort, setSort] = useState('new');
  const [error, setError] = useState('');
  const [form, setForm] = useState({ title: '', category: '', scope: '', budgetType: 'fixed', budget: 500, deadline: '', urgency: 'normal', skills: '', referenceUrl: '' });
  const [msg, setMsg] = useState('');

  const load = () => {
    const params = new URLSearchParams();
    if (category) params.set('category', category);
    if (sort) params.set('sort', sort);
    fetch(`/api/gigs?${params}`)
      .then((res) => res.json())
      .then(setData)
      .catch(() => setError('Microjobs could not be loaded.'));
  };

  useEffect(() => { load(); }, [category, sort]);

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-wrap justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-wide text-[#0F766E]">Campus work</p>
          <h1 className="font-display text-4xl">SRLeague Microjobs</h1>
          <p className="text-sm text-[#4A5C58] mt-1">Earn safely during university, or hire campus talent fast. Exam help and ghostwriting are not allowed.</p>
        </div>
        <Link to="/pro" className="h-10 px-4 rounded-lg border inline-flex items-center text-sm">Pro Pass & credits</Link>
      </div>

      <div className="rounded-2xl border bg-[#FFF7ED] dark:bg-[#1A2B27] p-4 text-sm">
        Do not send a blind advance to an unverified account. Keep the brief, preview, and delivery inside the Microjobs workspace. Report anything unsafe.
      </div>

      {user && (
        <form className="rounded-2xl border bg-[#FFFFFF] dark:bg-[#12201D] p-4 grid sm:grid-cols-2 gap-2" onSubmit={async (event) => {
          event.preventDefault();
          setMsg('');
          try {
            const created = await api('/api/gigs', { auth: true, method: 'POST', body: { op: 'create', ...form } });
            setMsg(created.warning || 'Microjob posted. Matching students were notified in the app.');
            navigate(`/microjobs/${created.id}`);
          } catch (err) {
            setMsg(err.message);
          }
        }}>
          <h2 className="sm:col-span-2 font-medium">Post a Microjob</h2>
          <input required value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="Title" className="h-10 rounded-lg border px-3 bg-transparent" />
          <select required value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} className="h-10 rounded-lg border px-3 bg-transparent">
            <option value="">Category</option>
            {(data?.categories || []).map((item) => <option key={item}>{item}</option>)}
          </select>
          <textarea required value={form.scope} onChange={(event) => setForm({ ...form, scope: event.target.value })} placeholder="Clear scope" className="sm:col-span-2 min-h-24 rounded-lg border p-3 bg-transparent" />
          <select value={form.budgetType} onChange={(event) => setForm({ ...form, budgetType: event.target.value })} className="h-10 rounded-lg border px-3 bg-transparent">
            <option value="fixed">Fixed BDT</option>
            <option value="hourly">Hourly BDT</option>
          </select>
          <input type="number" min="0" value={form.budget} onChange={(event) => setForm({ ...form, budget: event.target.value })} className="h-10 rounded-lg border px-3 bg-transparent" />
          <input type="date" value={form.deadline} onChange={(event) => setForm({ ...form, deadline: event.target.value })} className="h-10 rounded-lg border px-3 bg-transparent" />
          <select value={form.urgency} onChange={(event) => setForm({ ...form, urgency: event.target.value })} className="h-10 rounded-lg border px-3 bg-transparent">
            <option value="normal">Normal</option>
            <option value="soon">Soon</option>
            <option value="urgent">Urgent</option>
          </select>
          <input value={form.skills} onChange={(event) => setForm({ ...form, skills: event.target.value })} placeholder="Skills, comma separated" className="h-10 rounded-lg border px-3 bg-transparent" />
          <input value={form.referenceUrl} onChange={(event) => setForm({ ...form, referenceUrl: event.target.value })} placeholder="Optional https reference" className="h-10 rounded-lg border px-3 bg-transparent" />
          <button className="h-10 px-4 rounded-lg bg-[#0F766E] text-white">Post Microjob</button>
        </form>
      )}
      {!user && <button type="button" className="underline text-sm" onClick={() => { rememberReturn('/microjobs'); navigate('/login'); }}>Sign in to post or apply</button>}
      {msg && <p className="text-sm">{msg}</p>}
      {error && <p className="text-sm text-[#DC2626]">{error}</p>}

      <div className="flex flex-wrap gap-2">
        <select value={category} onChange={(event) => setCategory(event.target.value)} className="h-10 rounded-lg border px-3 bg-transparent">
          <option value="">All categories</option>
          {(data?.categories || []).map((item) => <option key={item}>{item}</option>)}
        </select>
        <select value={sort} onChange={(event) => setSort(event.target.value)} className="h-10 rounded-lg border px-3 bg-transparent">
          <option value="new">Newest</option>
          <option value="budget">Budget</option>
          <option value="deadline">Deadline</option>
        </select>
      </div>

      {!data && <CardSkeletons />}
      <div className="grid md:grid-cols-2 gap-3">
        {(data?.gigs || []).map((gig) => (
          <Link key={gig.id} to={`/microjobs/${gig.id}`} className="srl-card rounded-2xl border bg-[#FFFFFF] dark:bg-[#12201D] p-4 space-y-2">
            <div className="flex justify-between gap-2">
              <h2 className="font-medium">{gig.title}</h2>
              {gig.boosted && <span className="text-xs px-2 py-1 rounded-full bg-[#B45309]/10 text-[#B45309]">Boosted</span>}
            </div>
            <p className="text-sm text-[#4A5C58] line-clamp-2">{gig.scope}</p>
            <p className="text-xs text-[#6B7C77]">{gig.category} · {taka(gig.budget)} {gig.budgetType} · {gig.urgency}</p>
            <p className="text-xs">{gig.posterName} {gig.posterTrust?.verifiedStudent ? '· Verified' : ''} · {gig.applicantCount} applicants</p>
          </Link>
        ))}
      </div>
      {data && !data.gigs?.length && <p className="text-sm text-[#6B7C77]">No open Microjobs yet.</p>}
    </div>
  );
}
