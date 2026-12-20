import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../portal/client';
import AdminContributions from './AdminContributions';
import AdminResources from './AdminResources';
import LoadGate from '../components/LoadGate';
import {
  AdminBadge,
  AdminDrawer,
  AdminEmpty,
  AdminNotice,
  AdminPage,
  AdminRow,
  AdminTabs,
  AdminMeter,
  AdminToggle,
  adminArea,
  adminDanger,
  adminField,
  adminGhost,
  adminPrimary,
} from '../components/AdminKit';

const blankSquad = { id: '', name: '', description: '', category: '', university: '', inviteUrl: '', visibility: 'open' };

export default function AdminCommunity() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'squads';
  const [data, setData] = useState(null);
  const [msg, setMsg] = useState('');
  const [query, setQuery] = useState('');
  const [squadDraft, setSquadDraft] = useState(null);
  const [membersFor, setMembersFor] = useState(null);
  const [postView, setPostView] = useState(null);
  const [profileQuery, setProfileQuery] = useState('');
  const [profileUniversity, setProfileUniversity] = useState('');
  const [profileCompleteness, setProfileCompleteness] = useState('');
  const [profileVerified, setProfileVerified] = useState('');
  const [profileFeatured, setProfileFeatured] = useState('');
  const [profileDraft, setProfileDraft] = useState(null);

  const load = () => api('/api/admin-league?view=community', { auth: true }).then(setData).catch((error) => setMsg(error.message));
  useEffect(() => { load(); }, []);

  const act = async (body) => {
    setMsg('');
    try {
      await api('/api/admin-league', { auth: true, method: 'POST', body });
      setMsg('Saved');
      await load();
    } catch (error) {
      setMsg(error.message);
    }
  };

  const setTab = (next) => {
    const copy = new URLSearchParams(params);
    if (next === 'squads') copy.delete('tab');
    else copy.set('tab', next);
    setParams(copy);
  };

  const squads = (data?.squads || []).filter((row) => `${row.name} ${row.university} ${row.category}`.toLowerCase().includes(query.toLowerCase()));
  const posts = (data?.posts || []).filter((row) => `${row.title} ${row.body} ${row.displayName}`.toLowerCase().includes(query.toLowerCase()));
  const reports = data?.reports || [];
  const profiles = useMemo(() => (data?.profiles || []).filter((row) => {
    const hay = `${row.displayName} ${row.university} ${row.headline}`.toLowerCase();
    if (profileQuery && !hay.includes(profileQuery.toLowerCase())) return false;
    if (profileUniversity && row.university !== profileUniversity) return false;
    if (profileCompleteness === 'low' && Number(row.profileCompleteness || 0) >= 50) return false;
    if (profileCompleteness === 'high' && Number(row.profileCompleteness || 0) < 50) return false;
    if (profileVerified === '1' && !row.verified) return false;
    if (profileFeatured === '1' && !row.featured) return false;
    return true;
  }), [data, profileQuery, profileUniversity, profileCompleteness, profileVerified, profileFeatured]);
  const profileUniversities = [...new Set((data?.profiles || []).map((row) => row.university).filter(Boolean))];
  const members = (data?.members || []).filter((row) => row.squadId === membersFor?.$id);

  return (
    <AdminPage title="Community & Tools" hint="Squads, feed, reports, proposals, and Tools & Labs in one desk.">
      <AdminTabs
        tabs={[['squads', 'Squads'], ['feed', 'Feed'], ['reports', 'Reports'], ['profiles', 'Profiles'], ['proposals', 'Proposals'], ['tools', 'Tools & Labs']]}
        value={tab}
        onChange={setTab}
      />
      {msg && <AdminNotice>{msg}</AdminNotice>}
      {tab === 'proposals' && <AdminContributions embedded />}
      {tab === 'tools' && <AdminResources embedded />}
      {tab !== 'proposals' && tab !== 'tools' && <LoadGate active={!data && !msg} label="Loading community" />}

      {data && tab === 'squads' && (
        <>
          <div className="flex flex-wrap gap-2">
            <input className={`${adminField} max-w-sm`} placeholder="Search squads" value={query} onChange={(event) => setQuery(event.target.value)} />
            <button type="button" className={adminPrimary} onClick={() => setSquadDraft({ ...blankSquad })}>+ Create Squad</button>
          </div>
          {squads.map((row) => (
            <AdminRow key={row.$id}>
              <div>
                <p className="font-medium">{row.name}</p>
                <p className="text-xs text-[#6B7C77]">{row.university || 'Any university'} · {row.memberCount || 0} members · {row.visibility || 'open'}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {row.official && <AdminBadge tone="teal">Official</AdminBadge>}
                <button type="button" className={adminGhost} onClick={() => setSquadDraft({ id: row.$id, name: row.name || '', description: row.description || '', category: row.category || '', university: row.university || '', inviteUrl: row.inviteUrl || '', visibility: row.visibility || 'open' })}>Edit</button>
                <button type="button" className={adminGhost} onClick={() => setMembersFor(row)}>Members</button>
                {!row.official && <button type="button" className={adminDanger} onClick={() => { if (window.confirm(`Delete ${row.name}?`)) act({ op: 'squad.delete', id: row.$id }); }}>Delete</button>}
              </div>
            </AdminRow>
          ))}
          {!squads.length && <AdminEmpty>No squads yet.</AdminEmpty>}
        </>
      )}

      {data && tab === 'feed' && (
        <>
          <input className={`${adminField} max-w-sm`} placeholder="Search posts" value={query} onChange={(event) => setQuery(event.target.value)} />
          {posts.map((row) => (
            <AdminRow key={row.$id}>
              <div className="min-w-0">
                <p className="font-medium truncate">{row.title || 'Untitled post'}</p>
                <p className="text-xs text-[#6B7C77]">{row.displayName || 'Student'} · {row.status}</p>
              </div>
              <div className="flex gap-2">
                <button type="button" className={adminGhost} onClick={() => setPostView(row)}>View</button>
                <button type="button" className={adminDanger} onClick={() => { if (window.confirm('Remove this post?')) act({ op: 'post.delete', id: row.$id }); }}>Delete</button>
              </div>
            </AdminRow>
          ))}
          {!posts.length && <AdminEmpty>No feed posts.</AdminEmpty>}
        </>
      )}

      {data && tab === 'reports' && (
        <>
          {reports.map((row) => (
            <AdminRow key={row.$id}>
              <div>
                <p className="font-medium">{row.targetType} · {row.reason}</p>
                <p className="text-xs text-[#6B7C77]">{row.status}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" className={adminGhost} onClick={() => act({ op: 'report.close', id: row.$id, status: 'dismissed' })}>Dismiss</button>
                <button type="button" className={adminPrimary} onClick={() => act({ op: 'report.close', id: row.$id, status: 'closed' })}>Resolve</button>
              </div>
            </AdminRow>
          ))}
          {!reports.length && <AdminEmpty>No reports.</AdminEmpty>}
        </>
      )}

      {data && tab === 'profiles' && (
        <>
          <div className="flex flex-wrap gap-2">
            <input className={`${adminField} max-w-sm`} placeholder="Search profiles" value={profileQuery} onChange={(event) => setProfileQuery(event.target.value)} />
            <select className={`${adminField} max-w-[12rem]`} value={profileUniversity} onChange={(event) => setProfileUniversity(event.target.value)}>
              <option value="">All universities</option>
              {profileUniversities.map((item) => <option key={item}>{item}</option>)}
            </select>
            <select className={`${adminField} max-w-[12rem]`} value={profileCompleteness} onChange={(event) => setProfileCompleteness(event.target.value)}>
              <option value="">Any completeness</option>
              <option value="low">Starter / under 50%</option>
              <option value="high">50% or more</option>
            </select>
            <select className={`${adminField} max-w-[10rem]`} value={profileVerified} onChange={(event) => setProfileVerified(event.target.value)}>
              <option value="">Verified any</option>
              <option value="1">Verified only</option>
            </select>
            <select className={`${adminField} max-w-[10rem]`} value={profileFeatured} onChange={(event) => setProfileFeatured(event.target.value)}>
              <option value="">Featured any</option>
              <option value="1">Featured only</option>
            </select>
          </div>
          {profiles.map((row) => (
            <AdminRow key={row.$id}>
              <div className="min-w-0">
                <p className="font-medium">{row.displayName || 'Student'}</p>
                <p className="text-xs text-[#6B7C77]">{row.university || 'No university'}{row.headline ? ` · ${row.headline}` : ''}</p>
              </div>
              <AdminMeter value={row.profileCompleteness || 0} />
              <div className="flex flex-wrap items-center gap-2">
                {row.verified && <AdminBadge tone="green">Verified</AdminBadge>}
                <AdminToggle checked={Boolean(row.featured)} onChange={() => act({ op: 'profile.feature', id: row.$id, featured: !row.featured, verified: row.verified })} label="Featured" />
                <button type="button" className={adminGhost} onClick={() => setProfileDraft({ id: row.$id, displayName: row.displayName || '', university: row.university || '', headline: row.headline || '' })}>Edit</button>
              </div>
            </AdminRow>
          ))}
          {!profiles.length && <AdminEmpty>No profiles match these filters.</AdminEmpty>}
        </>
      )}

      <AdminDrawer open={Boolean(squadDraft)} title={squadDraft?.id ? 'Edit squad' : 'Create squad'} dirty onClose={() => setSquadDraft(null)} saving={false} onSave={() => act({ op: squadDraft.id ? 'squad.save' : 'squad.create', ...squadDraft }).then(() => setSquadDraft(null))}>
        {squadDraft && (
          <>
            <input className={adminField} placeholder="Name" value={squadDraft.name} onChange={(event) => setSquadDraft({ ...squadDraft, name: event.target.value })} />
            <textarea className={adminArea} placeholder="Description" value={squadDraft.description} onChange={(event) => setSquadDraft({ ...squadDraft, description: event.target.value })} />
            <input className={adminField} placeholder="Category" value={squadDraft.category} onChange={(event) => setSquadDraft({ ...squadDraft, category: event.target.value })} />
            <input className={adminField} placeholder="University" value={squadDraft.university} onChange={(event) => setSquadDraft({ ...squadDraft, university: event.target.value })} />
            <input className={adminField} placeholder="Invite URL" value={squadDraft.inviteUrl} onChange={(event) => setSquadDraft({ ...squadDraft, inviteUrl: event.target.value })} />
            <select className={adminField} value={squadDraft.visibility} onChange={(event) => setSquadDraft({ ...squadDraft, visibility: event.target.value })}>
              <option value="open">Open</option>
              <option value="request">Request to join</option>
            </select>
          </>
        )}
      </AdminDrawer>

      <AdminDrawer open={Boolean(membersFor)} title={membersFor ? `Members · ${membersFor.name}` : 'Members'} onClose={() => setMembersFor(null)}>
        {members.map((row) => (
          <AdminRow key={row.$id}>
            <div>
              <p className="font-medium">{row.displayName || row.userId}</p>
              <p className="text-xs text-[#6B7C77]">{row.role || 'member'} · {row.status}</p>
            </div>
            <button type="button" className={adminDanger} onClick={() => act({ op: 'squad.member.remove', id: row.$id, squadId: membersFor.$id })}>Remove</button>
          </AdminRow>
        ))}
        {!members.length && <AdminEmpty>No members listed.</AdminEmpty>}
      </AdminDrawer>

      <AdminDrawer open={Boolean(profileDraft)} title="Edit League profile" dirty onClose={() => setProfileDraft(null)} onSave={() => act({ op: 'profile.save', ...profileDraft }).then(() => setProfileDraft(null))}>
        {profileDraft && (
          <>
            <input className={adminField} placeholder="Display name" value={profileDraft.displayName} onChange={(event) => setProfileDraft({ ...profileDraft, displayName: event.target.value })} />
            <input className={adminField} placeholder="University" value={profileDraft.university} onChange={(event) => setProfileDraft({ ...profileDraft, university: event.target.value })} />
            <input className={adminField} placeholder="Headline" value={profileDraft.headline} onChange={(event) => setProfileDraft({ ...profileDraft, headline: event.target.value })} />
          </>
        )}
      </AdminDrawer>

      <AdminDrawer open={Boolean(postView)} title={postView?.title || 'Post'} onClose={() => setPostView(null)}>
        {postView && (
          <div className="space-y-3 text-sm">
            <p className="text-[#6B7C77]">{postView.displayName} · {postView.flair}</p>
            <p className="whitespace-pre-wrap">{postView.body}</p>
            {String(postView.imageUrls || '').includes('http') && <p className="break-all text-xs">{postView.imageUrls}</p>}
          </div>
        )}
      </AdminDrawer>
    </AdminPage>
  );
}
