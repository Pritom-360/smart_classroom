import { Link } from 'react-router-dom';
import SocialButtons, { Avatar, isActiveProfile } from './SocialButtons';

const OPEN_TONE = {
  'Jobs / Internships': 'bg-[#0F766E]/10 text-[#0F766E]',
  Projects: 'bg-[#B45309]/10 text-[#B45309]',
  Hackathons: 'bg-[#1D4ED8]/10 text-[#1D4ED8]',
  'Content / Vlog': 'bg-[#0F766E]/10 text-[#0F766E]',
  'Competitive Programming': 'bg-[#1D4ED8]/10 text-[#1D4ED8]',
  Freelance: 'bg-[#B45309]/10 text-[#B45309]',
  'Study Partner': 'bg-[#0F766E]/10 text-[#0F766E]',
};

function CollabButton({ person, user, onCollab }) {
  if (user?.$id === person.userId) return null;
  if (!user) {
    return <Link to="/login" className="h-8 px-3 rounded-lg bg-[#0F766E] text-white text-sm inline-flex items-center">Propose Collab</Link>;
  }
  return <button type="button" onClick={() => onCollab(person)} className="h-8 px-3 rounded-lg bg-[#0F766E] text-white text-sm">Propose Collab</button>;
}

export default function PeopleCard({ person, user, onCollab, compact = false }) {
  const skills = [...(person.skills || []), ...(person.interests || [])];
  const shown = skills.slice(0, 5);
  const extra = Math.max(0, skills.length - shown.length);
  const meta = [person.university, person.department, person.academicYear, person.city].filter(Boolean).join(' · ');
  const mine = user?.$id === person.userId;
  const projects = (person.projects || []).filter((item) => item?.title);

  if (compact || !isActiveProfile(person)) {
    return (
      <article className="srl-card min-w-0 rounded-2xl border border-[#0F1C1A]/8 dark:border-white/10 bg-[#FFFFFF] dark:bg-[#12201D] p-3 flex items-center gap-3">
        <Avatar name={person.displayName} src={person.avatarUrl} />
        <div className="min-w-0 flex-1">
          <h2 className="font-medium truncate">{person.displayName}</h2>
          <p className="text-xs text-[#6B7C77] truncate">{meta || 'Recently joined'}</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {user && !mine && <button type="button" onClick={() => onCollab(person)} className="text-sm text-[#0F766E]">Connect</button>}
          <Link to={`/u/${person.userId}`} className="text-sm text-[#0F766E]">View</Link>
        </div>
      </article>
    );
  }

  return (
    <article className="srl-card min-w-0 rounded-2xl border border-[#0F1C1A]/8 dark:border-white/10 bg-[#FFFFFF] dark:bg-[#12201D] p-4 space-y-3">
      <div className="flex gap-3 min-w-0">
        <Avatar name={person.displayName} src={person.avatarUrl} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <h2 className="font-medium truncate">{person.displayName}</h2>
            {person.verified && <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[#0F766E]/10 text-[#0F766E]">Verified</span>}
            {person.pro && <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[#B45309]/10 text-[#B45309]">Pro</span>}
            {person.featured && <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[#1D4ED8]/10 text-[#1D4ED8]">Top Rank</span>}
          </div>
          <p className="text-xs text-[#6B7C77] truncate">{meta}</p>
        </div>
      </div>
      {person.headline && <p className="text-sm font-medium line-clamp-1">{person.headline}</p>}
      {person.bio && <p className="text-sm text-[#4A5C58] line-clamp-2">{person.bio}</p>}
      {(person.openTo || []).length > 0 && (
        <div className="flex flex-wrap gap-1">
          {person.openTo.map((item) => <span key={item} className={`text-[11px] px-2 py-1 rounded-full ${OPEN_TONE[item] || 'bg-[#E8F0EE] text-[#0F766E]'}`}>{item}</span>)}
        </div>
      )}
      {shown.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {shown.map((item) => <span key={item} className="text-[11px] px-2 py-1 rounded-full border border-[#0F1C1A]/8 dark:border-white/10">{item}</span>)}
          {extra > 0 && <span className="text-[11px] px-2 py-1 text-[#6B7C77]">+{extra}</span>}
        </div>
      )}
      <div className="flex flex-wrap gap-2 text-xs text-[#6B7C77]">
        {projects.length > 0 && <span>{projects.length} project{projects.length === 1 ? '' : 's'}</span>}
        {person.ratingAvg > 0 && <span>{person.ratingAvg}★ gigs</span>}
        {(person.squads || []).map((squad) => <Link key={squad.id} to={`/league/squad/${squad.id}`} className="underline text-[#0F766E]">{squad.name}</Link>)}
      </div>
      {mine && person.profileCompleteness < 80 && (
        <p className="text-xs text-[#0F766E]">Your card is {person.profileCompleteness}% complete. <Link to="/profile/edit" className="underline">Finish it</Link></p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <SocialButtons socials={person.socials} email={person.email} cvUrl={person.cvUrl} />
        <div className="flex gap-2 ml-auto">
          <CollabButton person={person} user={user} onCollab={onCollab} />
          <Link to={`/u/${person.userId}`} className="h-8 px-3 rounded-lg border border-[#0F1C1A]/10 dark:border-white/10 inline-flex items-center text-sm">Full Profile</Link>
        </div>
      </div>
    </article>
  );
}
