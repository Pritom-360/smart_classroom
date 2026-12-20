import React, { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';

const groups = [
  {
    title: 'Overview',
    items: [['/admin', 'Admin home']],
  },
  {
    title: 'Content CMS',
    items: [
      ['/admin/courses', 'Notes & subjects'],
      ['/admin/portal', 'Learn & workshops'],
      ['/admin/competitions', 'Competitions'],
      ['/admin/resources', 'Tools & labs'],
    ],
  },
  {
    title: 'Community & growth',
    items: [
      ['/admin/contributions', 'Proposals & audit'],
      ['/admin/users', 'Users & access'],
      ['/admin/surveys', 'Onboarding surveys'],
      ['/admin/community', 'Community & squads'],
      ['/admin/platform', 'Revenue, verify, Gigs'],
      ['/admin/broadcasts', 'Broadcasts & digest'],
      ['/admin/mail-ops', 'Mail reminders'],
    ],
  },
  {
    title: 'Intelligence & ops',
    items: [
      ['/admin/mentor', 'AI mentor & planner'],
      ['/admin/seo', 'SEO & sitemap'],
      ['/admin/security', 'Security & WAF'],
      ['/admin/settings', 'Site settings'],
    ],
  },
];

export default function AdminLayout() {
  const [open, setOpen] = useState(false);

  const nav = (
    <nav className="space-y-5">
      {groups.map((group) => (
        <div key={group.title}>
          <p className="px-3 text-[11px] uppercase tracking-wide text-[#6B7C77]">{group.title}</p>
          <div className="mt-1 space-y-1">
            {group.items.map(([to, label]) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/admin'}
                onClick={() => setOpen(false)}
                className={({ isActive }) => `block px-3 py-2 rounded-lg text-sm ${isActive ? 'bg-[#0F766E] text-white' : 'hover:bg-[#E8F0EE] dark:hover:bg-[#1A2B27]'}`}
              >
                {label}
              </NavLink>
            ))}
          </div>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 lg:grid lg:grid-cols-[240px_1fr] gap-6">
      <div className="lg:hidden mb-3">
        <button type="button" className="h-10 px-4 rounded-lg border" onClick={() => setOpen((value) => !value)}>
          {open ? 'Close admin menu' : 'Admin menu'}
        </button>
      </div>
      <aside className={`${open ? 'block' : 'hidden'} lg:block rounded-2xl border border-[#0F1C1A]/10 bg-[#FFFFFF] dark:bg-[#12201D] p-3 h-fit lg:sticky lg:top-20`}>
        {nav}
      </aside>
      <div className="min-w-0">
        <Outlet />
      </div>
    </div>
  );
}
