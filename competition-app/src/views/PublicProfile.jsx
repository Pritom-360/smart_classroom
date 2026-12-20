import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from '../portal/client';
import { useAuth } from '../context/AuthContext';
import SocialButtons, { Avatar, isActiveProfile } from '../components/SocialButtons';

export default function PublicProfile() {
  const { userId } = useParams();
  const { user } = useAuth();
  const [person, setPerson] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api(`/api/league?view=profile&userId=${encodeURIComponent(userId)}`)
      .then((data) => setPerson(data.person))
      .catch((err) => setError(err.message));
  }, [userId]);

  if (error) return <p className="p-10 text-[#DC2626]">{error}</p>;
  if (!person) return <p className="p-10">Loading profile…</p>;

  const meta = [person.university, person.department, person.academicYear, person.city, person.age ? `Age ${person.age}` : ''].filter(Boolean).join(' · ');
  const projects = (person.projects || []).filter((item) => item?.title);
  const started = isActiveProfile(person);

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-5 overflow-x-hidden">
      <div className="flex flex-wrap gap-3 text-sm">
        <Link to="/league" className="underline">Back to League</Link>
        <button type="button" className="underline" onClick={() => navigator.clipboard.writeText(`${window.location.origin}/u/${person.slug || person.userId}`)}>Copy public link</button>
      </div>
      <div className="rounded-2xl border border-[#0F1C1A]/8 dark:border-white/10 bg-[#FFFFFF] dark:bg-[#12201D] p-5 space-y-3">
        <div className="flex gap-4 items-start">
          <Avatar name={person.displayName} src={person.avatarUrl} size="lg" />
          <div className="min-w-0">
            <div className="flex flex-wrap gap-1.5 items-center">
              <h1 className="font-display text-3xl break-words">{person.displayName}</h1>
              {person.verified && <span className="text-xs px-2 py-0.5 rounded-full bg-[#0F766E]/10 text-[#0F766E]">Verified</span>}
              {person.pro && <span className="text-xs px-2 py-0.5 rounded-full bg-[#B45309]/10 text-[#B45309]">Pro</span>}
              {person.featured && <span className="text-xs px-2 py-0.5 rounded-full bg-[#1D4ED8]/10 text-[#1D4ED8]">Top Rank</span>}
            </div>
            {person.headline && <p className="text-sm text-[#4A5C58]">{person.headline}</p>}
            {meta && <p className="text-xs text-[#6B7C77] mt-1">{meta}</p>}
            {person.ratingAvg > 0 && <p className="text-xs text-[#0F766E] mt-1">{person.ratingAvg}★ · {person.gigsCompleted || 0} gigs</p>}
          </div>
        </div>
        <SocialButtons socials={person.socials} email={person.email} cvUrl={person.cvUrl} />
        {person.bio && <p className="whitespace-pre-wrap">{person.bio}</p>}
        {!started && <p className="text-sm text-[#6B7C77]">This student just joined League. Skills, projects, and links will show here as they fill the profile.</p>}
        {user && user.$id !== person.userId && (
          <Link to="/league" className="inline-flex h-9 px-3 rounded-lg bg-[#0F766E] text-white text-sm items-center">Propose Collab from League</Link>
        )}
      </div>

      {((person.skills || []).length > 0 || (person.interests || []).length > 0 || (person.openTo || []).length > 0) && (
        <section className="space-y-2">
          <h2 className="font-medium">Skills and interests</h2>
          <div className="flex flex-wrap gap-2">{(person.skills || []).map((item) => <span key={item} className="text-sm px-2 py-1 rounded-full bg-[#E8F0EE] dark:bg-[#1A2B27]">{item}</span>)}</div>
          <div className="flex flex-wrap gap-2">{(person.interests || []).map((item) => <span key={item} className="text-sm underline">{item}</span>)}</div>
          <div className="flex flex-wrap gap-2">{(person.openTo || []).map((item) => <span key={item} className="text-xs px-2 py-1 rounded-full bg-[#0F766E]/10 text-[#0F766E]">{item}</span>)}</div>
        </section>
      )}

      {projects.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-medium">Project showcase</h2>
          <div className="grid sm:grid-cols-2 gap-3">
            {projects.map((project) => (
              <article key={`${project.title}-${project.url}`} className="rounded-2xl border border-[#0F1C1A]/8 dark:border-white/10 p-4 space-y-1">
                <p className="font-medium">{project.title}</p>
                <p className="text-sm text-[#4A5C58]">{project.description}</p>
                {project.url && <a className="text-sm underline text-[#0F766E]" href={project.url} target="_blank" rel="noreferrer">Open project</a>}
              </article>
            ))}
          </div>
        </section>
      )}

      {person.cvUrl && (
        <section className="space-y-2">
          <h2 className="font-medium">CV</h2>
          <a className="inline-flex h-9 px-3 rounded-lg bg-[#0F766E] text-white text-sm items-center" href={person.cvUrl} target="_blank" rel="noreferrer">Open or download CV</a>
        </section>
      )}

      {(person.badges || []).length > 0 && (
        <section className="space-y-2">
          <h2 className="font-medium">Competition badges</h2>
          {person.badges.map((badge) => (
            <p key={`${badge.competition}-${badge.placement}`} className="text-sm rounded-xl border border-[#0F1C1A]/8 dark:border-white/10 p-3">{badge.competition}{badge.placement ? ` · Place ${badge.placement}` : ''}</p>
          ))}
        </section>
      )}

      {((person.gigHistory || []).length > 0 || (person.gigReviews || []).length > 0) && (
        <section className="space-y-2">
          <h2 className="font-medium">Gigs and reviews</h2>
          {(person.gigHistory || []).map((gig) => <p key={gig.id} className="text-sm">{gig.title} · {gig.category}</p>)}
          {(person.gigReviews || []).map((review, index) => <p key={index} className="text-sm rounded-xl border border-[#0F1C1A]/8 dark:border-white/10 p-3">{review.stars}★ {review.body}</p>)}
        </section>
      )}

      {(person.squads || []).length > 0 && (
        <section className="space-y-2">
          <h2 className="font-medium">Squads</h2>
          <div className="flex flex-wrap gap-2">{person.squads.map((squad) => <Link key={squad.id} to={`/league/squad/${squad.id}`} className="text-sm underline">{squad.name}</Link>)}</div>
        </section>
      )}

      {(person.recentPosts || []).length > 0 && (
        <section className="space-y-2">
          <h2 className="font-medium">Recent community posts</h2>
          {person.recentPosts.map((post) => (
            <article key={post.id} className="rounded-xl border border-[#0F1C1A]/8 dark:border-white/10 p-3">
              <p className="text-xs text-[#0F766E]">{post.flair}</p>
              <p className="font-medium">{post.title}</p>
              <p className="text-sm line-clamp-2">{post.body}</p>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
