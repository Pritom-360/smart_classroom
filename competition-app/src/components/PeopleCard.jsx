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
    return <Link to="/register" className="h-9 px-3 rounded-lg bg-[#0F766E] text-white text-sm inline-flex items-center">Sign up free to view & connect</Link>;
  }
  return <button type="button" onClick={() => onCollab(person)} className="h-9 px-3 rounded-lg bg-[#0F766E] text-white text-sm">Propose Collab</button>;
}

export default function PeopleCard({ person, user, onCollab }) {
  const skills = [...(person.skills || []), ...(person.interests || [])];
  const shown = skills.slice(0, 4);
  const extra = Math.max(0, skills.length - shown.length);
  const meta = [person.university, person.department, person.academicYear, person.city].filter(Boolean).join(' · ');
  const mine = user?.$id === person.userId;
  const locked = !user;
  const teaser = person.headline || meta || 'Recently joined SRLeague';
  const projects = (person.projects || []).filter((item) => item?.title);

  return (
    <article className="srl-card min-w-0 overflow-hidden rounded-2xl border border-[#0F1C1A]/8 dark:border-white/10 bg-[#FFFFFF] dark:bg-[#12201D] flex flex-col">
      <div className="h-16 bg-gradient-to-r from-[#0F766E] to-[#14B8A6]" />
      <div className="px-4 pb-4 -mt-8 flex flex-col items-center text-center flex-1">
        <div className="rounded-full ring-4 ring-[#FFFFFF] dark:ring-[#12201D] overflow-hidden">
          <Avatar name={person.displayName} src={person.avatarUrl} size="lg" />
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
          <h2 className="font-medium">{person.displayName}</h2>
          {person.verified && <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[#0F766E]/10 text-[#0F766E]">Verified</span>}
          {person.pro && <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[#B45309]/10 text-[#B45309]">Pro</span>}
        </div>
        <p className="text-xs text-[#6B7C77] mt-1 line-clamp-2">{teaser}</p>

        {locked ? (
          <div className="mt-4 w-full rounded-xl border border-dashed border-[#0F1C1A]/15 dark:border-white/15 bg-[#F3F7F6] dark:bg-[#0B1614] p-3 space-y-2">
            <p className="text-xs text-[#6B7C77]">Profile details, socials, CV, projects, and Squads stay locked until you join.</p>
            <Link to="/register" className="inline-flex h-9 px-3 rounded-lg bg-[#0F766E] text-white text-sm items-center">Sign up free to view & connect</Link>
          </div>
        ) : (
          <div className="mt-3 w-full space-y-3 text-left">
            {person.bio && <p className="text-sm text-[#4A5C58] line-clamp-3">{person.bio}</p>}
            {(person.openTo || []).length > 0 && (
              <div className="flex flex-wrap justify-center gap-1">
                {person.openTo.map((item) => <span key={item} className={`text-[11px] px-2 py-1 rounded-full ${OPEN_TONE[item] || 'bg-[#E8F0EE] text-[#0F766E]'}`}>{item}</span>)}
              </div>
            )}
            {shown.length > 0 && (
              <div className="flex flex-wrap justify-center gap-1">
                {shown.map((item) => <span key={item} className="text-[11px] px-2 py-1 rounded-full border border-[#0F1C1A]/8 dark:border-white/10">{item}</span>)}
                {extra > 0 && <span className="text-[11px] px-2 py-1 text-[#6B7C77]">+{extra}</span>}
              </div>
            )}
            <div className="flex flex-wrap justify-center gap-2 text-xs text-[#6B7C77]">
              {projects.length > 0 && <span>{projects.length} project{projects.length === 1 ? '' : 's'}</span>}
              {(person.squads || []).map((squad) => <Link key={squad.id} to={`/league/squad/${squad.id}`} className="underline text-[#0F766E]">{squad.name}</Link>)}
            </div>
            {mine && person.profileCompleteness < 80 && (
              <p className="text-xs text-center text-[#0F766E]">Your card is {person.profileCompleteness}% complete. <Link to="/profile/edit" className="underline">Finish it</Link></p>
            )}
            <div className="flex justify-center">
              <SocialButtons socials={person.socials} email={person.email} cvUrl={person.cvUrl} />
            </div>
          </div>
        )}

        <div className="mt-4 w-full flex flex-wrap items-center justify-center gap-2">
          {!locked && <CollabButton person={person} user={user} onCollab={onCollab} />}
          <Link to={`/u/${person.userId}`} className="h-9 px-3 rounded-lg border border-[#0F1C1A]/10 dark:border-white/10 inline-flex items-center text-sm">{locked ? 'Preview' : 'Full Profile'}</Link>
        </div>
        {!isActiveProfile(person) && <p className="mt-2 text-[11px] text-[#6B7C77]">New member · card fills in as they add skills</p>}
      </div>
    </article>
  );
}
