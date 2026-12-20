import { FileText, Globe, Mail } from 'lucide-react';

function BrandIcon({ path }) {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor" aria-hidden="true">
      <path d={path} />
    </svg>
  );
}

const ICONS = {
  github: () => <BrandIcon path="M12 .5A11.5 11.5 0 0 0 8.3 23c.6.1.8-.2.8-.5v-2c-3.3.7-4-1.4-4-1.4-.5-1.3-1.3-1.6-1.3-1.6-1.1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1.1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.8-1.6-2.7-.3-5.5-1.3-5.5-6 0-1.3.5-2.4 1.2-3.2-.1-.3-.5-1.5.1-3.1 0 0 1-.3 3.3 1.2a11.4 11.4 0 0 1 6 0C17.3 5 18.3 5.3 18.3 5.3c.6 1.6.2 2.8.1 3.1.8.8 1.2 1.9 1.2 3.2 0 4.7-2.8 5.7-5.5 6 .4.4.8 1.1.8 2.2v3.2c0 .3.2.6.8.5A11.5 11.5 0 0 0 12 .5Z" />,
  linkedin: () => <BrandIcon path="M4.98 3.5A2.5 2.5 0 1 1 5 8.5a2.5 2.5 0 0 1-.02-5ZM3 9h4v12H3V9Zm7 0h3.8v1.7h.1c.5-1 1.8-2 3.7-2 4 0 4.7 2.6 4.7 6V21h-4v-5.6c0-1.3 0-3-1.8-3s-2.1 1.4-2.1 2.9V21h-4V9Z" />,
  facebook: () => <BrandIcon path="M14 9h3V6h-3c-2.2 0-4 1.8-4 4v2H8v3h2v7h3v-7h2.6L16 12h-3V10c0-.6.4-1 1-1Z" />,
  youtube: () => <BrandIcon path="M23 12.2s0-3.2-.4-4.6c-.2-.9-.9-1.6-1.8-1.8C18.4 5.4 12 5.4 12 5.4s-6.4 0-8.8.4c-.9.2-1.6.9-1.8 1.8C1 9 1 12.2 1 12.2s0 3.2.4 4.6c.2.9.9 1.6 1.8 1.8 2.4.4 8.8.4 8.8.4s6.4 0 8.8-.4c.9-.2 1.6-.9 1.8-1.8.4-1.4.4-4.6.4-4.6ZM9.8 15.5v-6.6l6.2 3.3-6.2 3.3Z" />,
  portfolio: () => <Globe className="w-4 h-4" />,
};

const TONES = ['#0F766E', '#0D5F59', '#B45309', '#1D4ED8'];

function tone(name) {
  let total = 0;
  for (const ch of String(name || 'S')) total += ch.charCodeAt(0);
  return TONES[total % TONES.length];
}

export function socialHref(url) {
  const raw = String(url || '').trim();
  if (!raw) return '';
  if (/^https?:\/\//i.test(raw)) return raw;
  if (/^[\w.-]+\.[a-z]{2,}/i.test(raw)) return `https://${raw}`;
  return '';
}

export default function SocialButtons({ socials = {}, email = '', cvUrl = '' }) {
  const links = Object.entries(socials).map(([key, url]) => [key, socialHref(url)]).filter(([, url]) => url);
  if (!links.length && !email && !cvUrl) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {links.map(([key, url]) => {
        const Icon = ICONS[key] || ICONS.portfolio;
        return (
          <a key={key} href={url} target="_blank" rel="noreferrer" aria-label={key} className="w-8 h-8 rounded-lg bg-[#E8F0EE] dark:bg-[#1A2B27] text-[#0F766E] flex items-center justify-center hover:bg-[#0F766E] hover:text-white transition-colors">
            <Icon />
          </a>
        );
      })}
      {email && (
        <a href={`mailto:${email}`} aria-label="Email" className="w-8 h-8 rounded-lg bg-[#E8F0EE] dark:bg-[#1A2B27] text-[#0F766E] flex items-center justify-center hover:bg-[#0F766E] hover:text-white transition-colors">
          <Mail className="w-4 h-4" />
        </a>
      )}
      {cvUrl && (
        <a href={cvUrl} target="_blank" rel="noreferrer" aria-label="CV" className="w-8 h-8 rounded-lg bg-[#E8F0EE] dark:bg-[#1A2B27] text-[#0F766E] flex items-center justify-center hover:bg-[#0F766E] hover:text-white transition-colors">
          <FileText className="w-4 h-4" />
        </a>
      )}
    </div>
  );
}

export function initials(name) {
  return String(name || 'S').split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
}

export function Avatar({ name, src, size = 'md' }) {
  const box = size === 'lg' ? 'w-20 h-20 text-xl' : 'w-12 h-12 text-sm';
  if (src) return <img src={src} alt="" className={`${box} rounded-full object-cover bg-[#E8F0EE]`} />;
  return <div className={`${box} rounded-full text-white font-semibold flex items-center justify-center`} style={{ background: tone(name) }}>{initials(name)}</div>;
}

export function isActiveProfile(person) {
  return Boolean(
    person.university || person.department || person.academicYear || person.city
    || person.headline || person.bio || person.cvUrl
    || (person.skills || []).length || (person.interests || []).length || (person.openTo || []).length
    || (person.projects || []).some((item) => item?.title)
    || Object.values(person.socials || {}).some(Boolean)
  );
}
