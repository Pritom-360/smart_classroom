# Architecture

NoteLab (legacy names: Smart Classroom / Catalyst Smart Classroom) is a static SEO site plus a React portal on Appwrite.

```text
Browser
  |
  |-- Static pages (HTML + css/ + js/ + data/)
  |     role + theme in localStorage
  |     courses/software: Appwrite public read → JSON fallback
  |
  |-- /app/  React + Vite portal (HashRouter)
  |     Auth, dashboard/library, contribute, viewer sandbox
  |     Compete hub, leaderboard, certificates
  |     Admin: competitions, courses CMS, contributions, mail
  |
  |-- /api/*  Vercel serverless
        mail-otp, mail-send, mail-digest, reset-password
        → Resend + Appwrite server key
```

## Static site

Each public page is its own HTML file. `js/main.js` replaces the header nav so links stay consistent. Compete points to `app/#/compete`.

| Page | Role |
| --- | --- |
| `index.html` | Home |
| `subjects.html` | Subject folders. Scripts: `js/appwrite-data.js`, `js/subjects.js` |
| `subject-view.html?subject=` | Courses inside one subject |
| `course.html?id=` | One course and materials → sandbox links |
| `simulators.html` | Lab catalog |
| `products.html` | Study tools (Appwrite `software` + JSON fallback) |
| `donation.html`, `contributions.html`, `appreciation.html` | Support and community |
| `about.html`, `contact.html`, `privacy.html` | Site info |
| `download-buffer.html` | Legacy outbound wait page (study path prefers `/app/#/viewer`) |

Shared behavior in `js/main.js`:

- `userRole`: `student` or `candidate`
- `theme`: `dark` adds `dark-theme` on the body
- Phone menu + breadcrumbs

Visual system: `css/style.css` — teal `#0F766E`, mint surfaces.

## Appwrite data

Database id: `notelab`. Collections include `profiles`, `courses`, `materials`, `contribution_requests`, `saved_notes`, `activity_events`, `software`, `donors`, `resource_contributors`, `updates`, `jobs`, `simulators`, `competitions`, `registrations`, `team_members`, `mail_campaigns`, `mail_logs`, `digest_prefs` (plus OTP storage used by mail-otp). Bucket: `course-files`.

Public read on published course content; authenticated writes for saves/contributions/registrations; admin CMS for the rest.

## Portal (`competition-app` → `app/`)

Vite + React + HashRouter, `base: '/app/'`. Shared client: `src/lib/appwrite.js`. Compatibility shim: `src/utils/supabase.js` maps old competition queries to Appwrite. Mail client: `src/lib/mail.js` → `/api/mail-*`.

Key routes: `/compete`, `/login`, `/register`, `/dashboard`, `/library`, `/viewer`, `/contribute`, `/admin`, `/admin/courses`, `/admin/contributions`, `/admin/mail`.

## Hosting

Vercel serves static files, `/app/*` SPA rewrite, `/competition/*` redirects to portal, and `/api/*` serverless mail helpers.

## Context files

- `present_state.md` — current product snapshot
- `agent.md` — editing rules
- `architecture.md` — this map
- `brand.md` — naming
- `.env.example` — required env (no secrets)
