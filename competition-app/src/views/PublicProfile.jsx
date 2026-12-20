import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from '../portal/client';

export default function PublicProfile() {
  const { userId } = useParams();
  const [person, setPerson] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api(`/api/league?view=profile&userId=${encodeURIComponent(userId)}`)
      .then((data) => setPerson(data.person))
      .catch((err) => setError(err.message));
  }, [userId]);

  if (error) return <p className="p-10 text-[#DC2626]">{error}</p>;
  if (!person) return <p className="p-10">Loading profile…</p>;

  return (
    <div className="max-w-2xl mx-auto px-4 py-10 space-y-3">
      <Link to="/league" className="text-sm underline">Back to League</Link>
      <h1 className="font-display text-4xl">{person.displayName}</h1>
      <p className="text-sm text-[#0F766E]">{person.verified ? 'Verified Student' : ''} {person.pro ? ' · Pro' : ''} {person.gigsCompleted ? ` · ${person.gigsCompleted} gigs` : ''} {person.ratingAvg ? ` · ${person.ratingAvg}★` : ''}</p>
      <p>{person.headline}</p>
      <p className="text-sm text-[#6B7C77]">{[person.university, person.department, person.academicYear, person.city].filter(Boolean).join(' · ')}</p>
      <p className="whitespace-pre-wrap">{person.bio}</p>
      <div className="flex flex-wrap gap-2">{(person.skills || []).map((item) => <span key={item} className="text-sm px-2 py-1 rounded-full bg-[#E8F0EE]">{item}</span>)}</div>
      {person.cvUrl && <a className="underline" href={person.cvUrl} target="_blank" rel="noreferrer">CV</a>}
      <div className="flex flex-wrap gap-3 text-sm">
        {Object.entries(person.socials || {}).filter(([, url]) => url).map(([key, url]) => (
          <a key={key} className="underline" href={url} target="_blank" rel="noreferrer">{key}</a>
        ))}
      </div>
    </div>
  );
}
