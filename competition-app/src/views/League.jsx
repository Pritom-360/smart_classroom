import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../portal/client';
import RankingsHub from './RankingsHub';
import ProfileProgress from '../components/ProfileProgress';
import PeopleCard from '../components/PeopleCard';
import { isActiveProfile } from '../components/SocialButtons';

const TABS = ['people', 'squads', 'feed', 'proposals', 'rankings'];

async function compressToWebp(file) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext('2d');
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  let quality = 0.82;
  let blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', quality));
  while (blob && blob.size > 250 * 1024 && quality > 0.45) {
    quality -= 0.08;
    blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', quality));
  }
  if (!blob || blob.size > 250 * 1024) throw new Error('That image is still over 250KB after compression. Try a smaller photo.');
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Could not read that image'));
    reader.readAsDataURL(blob);
  });
}
const FLAIRS = ['Project Showcase', 'Looking for Team', 'Idea / Startup', 'Campus Life & Thoughts', 'Content & Creative', 'Career & Internships'];

function ContactBits({ contact }) {
  const links = Object.entries(contact.socials || {}).filter(([, url]) => /^https?:\/\//.test(url));
  return (
    <div className="text-sm space-y-1">
      <p className="font-medium">{contact.displayName}</p>
      {contact.email && <p>{contact.email}</p>}
      <div className="flex flex-wrap gap-2">
        {links.map(([key, url]) => <a key={key} className="underline" href={url} target="_blank" rel="noreferrer">{key}</a>)}
        {!links.length && !contact.email && <span className="text-[#6B7C77]">No public contact links yet.</span>}
      </div>
    </div>
  );
}

export default function League() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = TABS.includes(params.get('tab')) ? params.get('tab') : 'people';
  const [people, setPeople] = useState([]);
  const [squads, setSquads] = useState([]);
  const [posts, setPosts] = useState([]);
  const [query, setQuery] = useState('');
  const [university, setUniversity] = useState('');
  const [openTo, setOpenTo] = useState('');
  const [sort, setSort] = useState('complete');
  const [matchText, setMatchText] = useState('');
  const [matches, setMatches] = useState([]);
  const [msg, setMsg] = useState('');
  const [collab, setCollab] = useState(null);
  const [postForm, setPostForm] = useState({ title: '', body: '', flair: FLAIRS[0], linkUrl: '' });
  const [images, setImages] = useState([]);
  const [zoom, setZoom] = useState('');
  const [proposals, setProposals] = useState([]);
  const [unread, setUnread] = useState(0);
  const [squadForm, setSquadForm] = useState({ name: '', description: '', category: '', visibility: 'open' });

  const load = async () => {
    const [p, s, f] = await Promise.all([
      api('/api/league?view=people'),
      api('/api/league?view=squads'),
      api('/api/league?view=feed'),
    ]);
    setPeople(p.people || []);
    setSquads(s.squads || []);
    setPosts(f.posts || []);
    if (user) {
      const inbox = await api('/api/league?view=collabs', { auth: true });
      setProposals(inbox.inbox || []);
      setUnread(inbox.unread || 0);
    }
  };

  useEffect(() => {
    load().catch((error) => setMsg(error.message));
  }, [user]);

  const visiblePeople = useMemo(() => {
    const q = query.toLowerCase();
    const rows = people.filter((person) => {
      const hay = `${person.displayName} ${person.headline} ${person.university} ${person.department} ${person.city} ${(person.skills || []).join(' ')} ${(person.interests || []).join(' ')} ${(person.openTo || []).join(' ')}`.toLowerCase();
      if (q && !hay.includes(q)) return false;
      if (university && person.university !== university) return false;
      if (openTo && !(person.openTo || []).includes(openTo)) return false;
      return true;
    });
    return rows.sort((a, b) => {
      const active = Number(isActiveProfile(b)) - Number(isActiveProfile(a));
      if (active) return active;
      if (sort === 'name') return String(a.displayName).localeCompare(String(b.displayName));
      if (sort === 'verified') return Number(b.verified) - Number(a.verified) || b.profileCompleteness - a.profileCompleteness;
      return b.profileCompleteness - a.profileCompleteness || Number(b.createdAt || 0) - Number(a.createdAt || 0);
    });
  }, [people, query, university, openTo, sort]);

  const activePeople = visiblePeople.filter(isActiveProfile);
  const newPeople = visiblePeople.filter((person) => !isActiveProfile(person));

  const universities = [...new Set(people.map((person) => person.university).filter(Boolean))];
  const openOptions = [...new Set(people.flatMap((person) => person.openTo || []))];
  const me = people.find((person) => person.userId === user?.$id);

  const setTab = (next) => setParams({ tab: next });

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-5 overflow-x-hidden">
      <div>
        <p className="text-xs uppercase tracking-wide text-[#0F766E]">SRLeague Network</p>
        <h1 className="font-display text-4xl">League</h1>
        <p className="text-sm text-[#4A5C58] mt-1">Find classmates, join a squad, and share what you are building.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {TABS.map((item) => (
          <button key={item} type="button" onClick={() => setTab(item)} className={`h-9 px-3 rounded-lg text-sm capitalize ${tab === item ? 'bg-[#0F766E] text-white' : 'border border-[#0F1C1A]/10 dark:border-white/10'}`}>
            {item}{item === 'proposals' && unread > 0 ? ` (${unread})` : ''}
          </button>
        ))}
        {user && <Link to="/profile/edit" className="h-9 px-3 rounded-lg border border-[#0F1C1A]/10 dark:border-white/10 inline-flex items-center text-sm">Edit profile</Link>}
      </div>
      {msg && <p className="text-sm text-[#DC2626]">{msg}</p>}

      {tab === 'people' && (
        <div className="space-y-4">
          {user && <ProfileProgress compact />}
          <div className="rounded-2xl border border-[#0F1C1A]/8 dark:border-white/10 bg-[#FFFFFF] dark:bg-[#12201D] p-3 space-y-2">
            <div className="flex flex-col sm:flex-row gap-2">
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name, skill, university, interest" className="min-w-0 flex-1 h-10 rounded-lg border border-[#0F1C1A]/10 dark:border-white/10 px-3 bg-transparent" />
              <button type="button" onClick={() => document.getElementById('ai-match')?.focus()} className="h-10 px-4 rounded-lg bg-[#0F766E] text-white text-sm shrink-0">AI Match</button>
            </div>
            <form id="ai-match-form" className="flex flex-col sm:flex-row gap-2" onSubmit={async (event) => {
              event.preventDefault();
              if (!user) {
                setMsg('Sign in to use AI Match.');
                return;
              }
              try {
                const data = await api('/api/league-match', { auth: true, method: 'POST', body: { query: matchText } });
                setMatches(data.matches || []);
                if (data.fallback) setMsg('Showing the closest profiles. AI match is resting for today.');
              } catch (error) {
                setMsg(error.message);
              }
            }}>
              <input id="ai-match" value={matchText} onChange={(event) => setMatchText(event.target.value)} placeholder="Describe who you need, Bangla, Banglish, or English" className="min-w-0 flex-1 h-10 rounded-lg border border-[#0F1C1A]/10 dark:border-white/10 px-3 bg-transparent" />
              <button className="h-10 px-4 rounded-lg border border-[#0F766E] text-[#0F766E] text-sm shrink-0">Find matches</button>
            </form>
          </div>
          <div className="flex flex-wrap gap-2">
            <select value={university} onChange={(event) => setUniversity(event.target.value)} className="h-10 w-full sm:w-auto max-w-full rounded-lg border border-[#0F1C1A]/10 dark:border-white/10 px-3 bg-transparent">
              <option value="">All universities</option>
              {universities.map((item) => <option key={item}>{item}</option>)}
            </select>
            <select value={openTo} onChange={(event) => setOpenTo(event.target.value)} className="h-10 w-full sm:w-auto max-w-full rounded-lg border border-[#0F1C1A]/10 dark:border-white/10 px-3 bg-transparent">
              <option value="">Open to anything</option>
              {openOptions.map((item) => <option key={item}>{item}</option>)}
            </select>
            <select value={sort} onChange={(event) => setSort(event.target.value)} className="h-10 w-full sm:w-auto max-w-full rounded-lg border border-[#0F1C1A]/10 dark:border-white/10 px-3 bg-transparent">
              <option value="complete">Most complete</option>
              <option value="name">Name</option>
              <option value="verified">Verified first</option>
            </select>
          </div>
          <p className="text-xs text-[#6B7C77]">{visiblePeople.length} students in League</p>
          {matches.length > 0 && (
            <div className="rounded-2xl border border-[#0F1C1A]/8 dark:border-white/10 p-4 space-y-2">
              <h2 className="font-medium">Suggested matches</h2>
              {matches.map((item) => (
                <p key={item.userId} className="text-sm"><Link className="underline" to={`/u/${item.userId}`}>{item.displayName || item.userId}</Link> — {item.reason} {item.pitch}</p>
              ))}
            </div>
          )}
          {activePeople.length > 0 && (
            <div className="grid md:grid-cols-2 gap-3">
              {activePeople.map((person) => <PeopleCard key={person.userId} person={person} user={user} onCollab={setCollab} />)}
            </div>
          )}
          {newPeople.length > 0 && (
            <section className="space-y-2">
              <h2 className="font-medium">New members</h2>
              <p className="text-xs text-[#6B7C77]">Recently joined students. Their cards fill in as they add skills and projects.</p>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {newPeople.map((person) => <PeopleCard key={person.userId} person={person} user={user} onCollab={setCollab} compact />)}
              </div>
            </section>
          )}
        </div>
      )}

      {tab === 'squads' && (
        <div className="space-y-4">
          {user && (
            <form className="rounded-2xl border p-4 grid sm:grid-cols-2 gap-2" onSubmit={async (event) => {
              event.preventDefault();
              await api('/api/league', { auth: true, method: 'POST', body: { op: 'squad.create', ...squadForm } });
              setSquadForm({ name: '', description: '', category: '', visibility: 'open' });
              load();
            }}>
              <input required value={squadForm.name} onChange={(event) => setSquadForm({ ...squadForm, name: event.target.value })} placeholder="Squad name" className="h-10 rounded-lg border px-3 bg-transparent" />
              <input value={squadForm.category} onChange={(event) => setSquadForm({ ...squadForm, category: event.target.value })} placeholder="Category" className="h-10 rounded-lg border px-3 bg-transparent" />
              <textarea value={squadForm.description} onChange={(event) => setSquadForm({ ...squadForm, description: event.target.value })} placeholder="What is this squad for?" className="sm:col-span-2 min-h-20 rounded-lg border p-3 bg-transparent" />
              <button className="h-10 px-4 rounded-lg bg-[#0F766E] text-white">Create squad</button>
            </form>
          )}
          <div className="grid md:grid-cols-2 gap-3">
            {squads.map((squad) => (
              <article key={squad.id} className="rounded-2xl border bg-[#FFFFFF] dark:bg-[#12201D] p-4 space-y-2">
                <h2 className="font-medium">{squad.name}</h2>
                <p className="text-sm text-[#4A5C58]">{squad.description}</p>
                <p className="text-xs text-[#6B7C77]">{squad.category} · {squad.memberCount} members · {squad.visibility}</p>
                <div className="flex gap-3 text-sm">
                  <Link className="underline" to={`/league/squad/${squad.id}`}>Open chat</Link>
                  {user && <button type="button" className="underline" onClick={async () => { await api('/api/quick-register', { auth: true, method: 'POST', body: { kind: 'squad', id: squad.id } }); setMsg(`Joined ${squad.name}.`); load(); }}>Join</button>}
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {tab === 'feed' && (
        <div className="space-y-4">
          {user && (
            <form className="rounded-2xl border p-4 space-y-2" onSubmit={async (event) => {
              event.preventDefault();
              await api('/api/league', { auth: true, method: 'POST', body: { op: 'post.create', ...postForm, images } });
              setPostForm({ title: '', body: '', flair: FLAIRS[0], linkUrl: '' });
              setImages([]);
              load();
            }}>
              <input required value={postForm.title} onChange={(event) => setPostForm({ ...postForm, title: event.target.value })} placeholder="Title" className="w-full h-10 rounded-lg border px-3 bg-transparent" />
              <select value={postForm.flair} onChange={(event) => setPostForm({ ...postForm, flair: event.target.value })} className="w-full h-10 rounded-lg border px-3 bg-transparent">
                {FLAIRS.map((item) => <option key={item}>{item}</option>)}
              </select>
              <textarea value={postForm.body} onChange={(event) => setPostForm({ ...postForm, body: event.target.value })} placeholder="What do you want to share?" className="w-full min-h-24 rounded-lg border p-3 bg-transparent" />
              <input value={postForm.linkUrl} onChange={(event) => setPostForm({ ...postForm, linkUrl: event.target.value })} placeholder="Optional https link" className="w-full h-10 rounded-lg border px-3 bg-transparent" />
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                className="block text-sm"
                onChange={async (event) => {
                  const files = [...(event.target.files || [])];
                  event.target.value = '';
                  if (files.some((file) => file.type.startsWith('video/'))) {
                    setMsg('Videos are not allowed—share a link or up to 2 images');
                    return;
                  }
                  if (images.length + files.length > 2) {
                    setMsg('A post can include up to 2 images.');
                    return;
                  }
                  try {
                    const next = [];
                    for (const file of files) {
                      if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
                        setMsg('Use a JPEG, PNG, or WebP image.');
                        return;
                      }
                      next.push(await compressToWebp(file));
                    }
                    setImages((prev) => [...prev, ...next].slice(0, 2));
                    setMsg('');
                  } catch (error) {
                    setMsg(error.message);
                  }
                }}
              />
              {images.length > 0 && (
                <div className="flex gap-2">
                  {images.map((src) => (
                    <button key={src.slice(0, 40)} type="button" className="relative" onClick={() => setImages((prev) => prev.filter((item) => item !== src))}>
                      <img src={src} alt="" className="h-20 w-20 object-cover rounded-lg" />
                      <span className="absolute -top-2 -right-2 h-5 w-5 rounded-full bg-[#0F1C1A] text-white text-xs">×</span>
                    </button>
                  ))}
                </div>
              )}
              <button className="h-10 px-4 rounded-lg bg-[#0F766E] text-white">Publish</button>
            </form>
          )}
          {posts.map((post) => (
            <article key={post.id} className="rounded-2xl border bg-[#FFFFFF] dark:bg-[#12201D] p-4 space-y-2">
              <p className="text-xs text-[#0F766E]">{post.flair}</p>
              <h2 className="font-medium text-lg">{post.title}</h2>
              <p className="text-sm whitespace-pre-wrap">{post.body}</p>
              {post.linkUrl && <a className="text-sm underline" href={post.linkUrl} target="_blank" rel="noreferrer">Open link</a>}
              {(post.imageUrls || []).length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {post.imageUrls.map((src) => (
                    <button key={src} type="button" onClick={() => setZoom(src)}>
                      <img src={src} alt="" className="h-28 rounded-lg object-cover" />
                    </button>
                  ))}
                </div>
              )}
              <div className="flex gap-3 text-sm">
                <button type="button" disabled={!user} onClick={async () => { await api('/api/league', { auth: true, method: 'POST', body: { op: 'post.vote', postId: post.id } }); load(); }}>Upvote {post.score}</button>
                <span>{post.commentCount} comments</span>
                {user && <button type="button" onClick={async () => {
                  const body = window.prompt('Comment');
                  if (!body) return;
                  await api('/api/league', { auth: true, method: 'POST', body: { op: 'comment.create', postId: post.id, body } });
                  load();
                }}>Comment</button>}
              </div>
            </article>
          ))}
        </div>
      )}

      {tab === 'proposals' && (
        <div className="space-y-5">
          {!user && <p className="text-sm">Sign in to see proposals.</p>}
          {user && (
            <>
              <section className="space-y-2">
                <h2 className="font-medium">Incoming</h2>
                {proposals.filter((row) => row.incoming).map((row) => (
                  <article key={row.id} className="rounded-2xl border bg-[#FFFFFF] dark:bg-[#12201D] p-4 space-y-2">
                    <div className="flex flex-wrap gap-2 items-center">
                      <Link className="underline" to={`/u/${row.fromUserId}`}>{row.fromName || 'Student'}</Link>
                      <span className="text-xs px-2 py-1 rounded-full bg-[#E8F0EE]">{row.type}</span>
                      {row.squadName && <span className="text-xs text-[#6B7C77]">Squad: {row.squadName}</span>}
                    </div>
                    <p className="text-sm">{row.message}</p>
                    {row.status === 'pending' && (
                      <div className="flex gap-2">
                        <button type="button" className="h-9 px-3 rounded-lg bg-[#0F766E] text-white text-sm" onClick={async () => { await api('/api/league', { auth: true, method: 'POST', body: { op: 'collab.decide', id: row.id, status: 'accepted' } }); load(); }}>Accept</button>
                        <button type="button" className="h-9 px-3 rounded-lg border text-sm" onClick={async () => { await api('/api/league', { auth: true, method: 'POST', body: { op: 'collab.decide', id: row.id, status: 'declined' } }); load(); }}>Decline</button>
                      </div>
                    )}
                    {row.status === 'accepted' && row.contact && <ContactBits contact={row.contact} />}
                    {row.status !== 'pending' && <p className="text-xs capitalize text-[#6B7C77]">{row.status}</p>}
                  </article>
                ))}
                {!proposals.some((row) => row.incoming) && <p className="text-sm text-[#6B7C77]">No incoming proposals.</p>}
              </section>
              <section className="space-y-2">
                <h2 className="font-medium">Sent</h2>
                {proposals.filter((row) => !row.incoming).map((row) => (
                  <article key={row.id} className="rounded-2xl border bg-[#FFFFFF] dark:bg-[#12201D] p-4 space-y-2">
                    <div className="flex flex-wrap gap-2 items-center">
                      <Link className="underline" to={`/u/${row.toUserId}`}>{row.toName || 'Student'}</Link>
                      <span className="text-xs px-2 py-1 rounded-full bg-[#E8F0EE] capitalize">{row.status}</span>
                      <span className="text-xs">{row.type}</span>
                    </div>
                    <p className="text-sm">{row.message}</p>
                    {row.status === 'pending' && <button type="button" className="text-sm underline" onClick={async () => { await api('/api/league', { auth: true, method: 'POST', body: { op: 'collab.cancel', id: row.id } }); load(); }}>Cancel</button>}
                    {row.status === 'accepted' && row.contact && <ContactBits contact={row.contact} />}
                  </article>
                ))}
                {!proposals.some((row) => !row.incoming) && <p className="text-sm text-[#6B7C77]">No sent proposals.</p>}
              </section>
            </>
          )}
        </div>
      )}

      {tab === 'rankings' && <RankingsHub />}

      {zoom && (
        <button type="button" className="fixed inset-0 z-[80] bg-black/80 flex items-center justify-center p-4" onClick={() => setZoom('')}>
          <img src={zoom} alt="" className="max-h-full max-w-full rounded-lg" />
        </button>
      )}

      {collab && (
        <div className="fixed inset-0 z-[70] bg-black/40 flex items-center justify-center p-4">
          <form className="w-full max-w-md rounded-2xl bg-[#FFFFFF] dark:bg-[#12201D] p-4 space-y-3" onSubmit={async (event) => {
            event.preventDefault();
            const message = event.target.message.value;
            const type = event.target.type.value;
            await api('/api/league', { auth: true, method: 'POST', body: { op: 'collab.create', toUserId: collab.userId, toName: collab.displayName, type, message } });
            setCollab(null);
            setMsg('Proposal sent.');
          }}>
            <h2 className="font-medium">Propose collab with {collab.displayName}</h2>
            <select name="type" className="w-full h-10 rounded-lg border px-3 bg-transparent">
              {['Project', 'Hackathon', 'Study Group', 'Content / Vlog', 'Job / Referral', 'Invite to Squad'].map((item) => <option key={item}>{item}</option>)}
            </select>
            <textarea name="message" maxLength={300} className="w-full min-h-24 rounded-lg border p-3 bg-transparent" placeholder="Short message" />
            <div className="flex gap-2">
              <button className="h-10 px-4 rounded-lg bg-[#0F766E] text-white">Send</button>
              <button type="button" className="h-10 px-4 rounded-lg border" onClick={() => setCollab(null)}>Cancel</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
