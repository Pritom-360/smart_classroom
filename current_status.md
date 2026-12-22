# SRLeague current status

Snapshot date: 20 December 2026  
Workspace: `e:\Websites\smart-classroom`  
Live site: https://www.catalyst-smart-classroom.me/  
Also: https://catalyst-smart-classroom.vercel.app/

This file is the handoff for another AI. Prefer it over `present_state.md`, `architecture.md`, `agent.md`, and `brand.md`. Those four files are stale: they still describe the product as NoteLab, keep the Candidate/Student role switch, and say admin access is `profiles.role`. The live product name is **SRLeague**. The role switch is removed. Server admin checks use the Appwrite user label `admin`.

Do not print, commit, or paste secrets. Real values live in gitignored `.env`, `scripts/.env`, and Vercel environment variables. Names of required variables are in `.env.example`.

---

## 1. What this product is

SRLeague (also SRL, Student Rise League) is a free study site for Bangladesh university students, graduates, and skill learners. Older public names that must stay in SEO aliases: NoteLab, Smart Classroom, Catalyst Smart Classroom.

A visitor can, without an account:

- Browse university course notes by course code
- Open browser labs (PhET, GeoGebra, Concord, and similar)
- Browse study tools
- Open the competition hub
- Read About, Contact, Support, Contributors, Feedback, Privacy

An account is optional and is used for:

- Saved notes and a study library
- Contributing a resource or proposing a missing subject (admin review first)
- Competition registration, participant badge, certificate, project PDF upload
- Paid or free Learn courses, workshops, cart checkout by bKash
- A personal study plan
- League, Microjobs, Pro Pass, and student verification
- Admin tools, only if the signed-in Appwrite user has the `admin` label

The owner writes in Bangla/Banglish. Replies to the owner should be short and direct in that register. The owner deploys. Do not commit unless the owner asks. Do not rewrite the site as Next.js. Do not wipe Appwrite documents. Do not re-import users.

Creator shown on the site: Arup Bhowmik Pritom, CSE undergraduate at East West University, Dhaka. Public contact used by forms and schema: `pritombhowmik360@gmail.com`. Mentor refusal email: `arupbhowmikpritom@gmail.com`. Do not publish a phone number.

---

## 2. Brand, domain, icon

| Surface | Current rule |
| --- | --- |
| Header wordmark | `SRLeague` (static HTML source still has `SR<em>League</em>`; `js/main.js` rewrites `.logo span` text to `SRLeague`) |
| Domain | Keep `catalyst-smart-classroom.me`. DNS is at Namecheap, not in the Vercel Domains screen. |
| Icon | Teal geometric S. Files: `assets/icon/srleague.png`, `assets/icon/Student Rise League.png` (original), copies under `app/`, `competition-app/public/`, `competition/`. Cache query `?v=2`. |
| Favicon | `assets/icon/srleague.png?v=2` |
| Assistant | EMO, image `assets/images/EMO.webp`. EMO is the chat assistant, not the logo. |
| SEO aliases that must remain | SRLeague, SRL, Student Rise League, NoteLab, Smart Classroom, Catalyst Smart Classroom |

Name lock: **Rise**, not Raise.

Live homepage on 20 December 2026 already shows the SRLeague title, icon, and hero. Inner static pages still contain a lot of leftover NoteLab titles, footer headings, and Candidate/Student help text in the raw HTML. Runtime `applyBrandChrome()` rewrites the logo, favicon, and `.footer-brand h3` to SRLeague. Page `<title>` tags on many inner pages still say NoteLab until someone edits those HTML files. `js/seo.js` can overwrite title and description from Appwrite `seo_entries` after load.

---

## 3. Repository shape

This is a static site plus a React portal. Root `package.json` is private ESM named `srleague` and has no app scripts.

```text
Browser
  Static HTML pages + css/ + js/ + data/
  React portal at /app/   (source: competition-app/, Vite base /app/, HashRouter)
  /api/*                  one Vercel function: api/[...path].js
Appwrite Singapore        auth, database notelab, bucket course-files
Resend                    OTP, contact, broadcasts, digests
Groq                      mentor EMO and admin SEO drafts
```

| Path | Role |
| --- | --- |
| `index.html`, `subjects.html`, `subject-view.html`, `course.html`, `simulators.html`, `products.html`, `donation.html`, `contributions.html`, `appreciation.html`, `about.html`, `contact.html`, `privacy.html`, `download-buffer.html` | Public static pages |
| `css/style.css` | Static design system |
| `css/*.css` | Page extras: subjects, simulators, products, donation, contributions, about, tutorial, dark-mode additions, updates, competition |
| `js/main.js` | Shared header, nav, theme, brand chrome. Loaded as `js/main.js?v=nav2` |
| `js/membership.js` | Sign-in state on static pages. Loaded as `js/membership.js?v=dash1` |
| `js/appwrite-data.js` | Public Appwrite reads, exposed as `window.NoteLabData` |
| `js/subjects.js`, `js/subject-view.js`, `js/course-view.js` | Course browsing |
| `js/simulators.js` | Lab catalog and player. About 129 simulator ids |
| `js/products.js`, `js/updates.js`, `js/tutorial.js`, `js/competition.js` | Tools, updates, guide modal, unused competition placeholder |
| `js/broadcast.js` | Static-site announcement popup from `/api/announcements` |
| `js/seo.js` | Applies saved SEO entries from `/api/seo` |
| `js/mentor.js` | Draggable EMO button and chat panel |
| `data/subjects_students.json` | JSON fallback, 26 student courses |
| `data/subjects_candidates.json` | Old admission JSON. Public UI no longer loads it |
| `data/software.json`, `jobs.json`, `updates.json`, `contributions.json`, `subjects.json` | Older JSON sources |
| `competition-app/` | React 19 + Vite 8 + Tailwind 4 + React Router 7 + Appwrite SDK |
| `app/` | Built portal. Current bundle `app/assets/index-DOeJXKd-.js` and `index-DdhP6BmG.css` |
| `api/[...path].js` | Only serverless entry. Dispatches to `server/routes/*` |
| `server/lib/` | `guard.js`, `shield.js`, `portal-data.js`, `groq.js` |
| `lib/email/template.js` | Shared email HTML, brand SRLeague |
| `lib/security/waf.js` | Request inspection |
| `scripts/` | One-off Appwrite, migration, and ops scripts. `scripts/.env` is gitignored. `scripts/dev-server.js` is the local full-stack server |
| `functions/mail-otp`, `functions/mail-send` | Leftover Appwrite function stubs. Live mail is the Vercel `/api` routes |
| `competition/` | Legacy static competition folder. `/competition` redirects to `/app/#/compete` |
| `Students/English/English 101/` | Old standalone course page |
| `sw.js` | Empty service worker fetch handler |
| `ads.txt` | `# No ads active` |
| `vercel.json` | cleanUrls, redirects, rewrites, security headers |

Git on 20 December 2026: branch `main`, commit `e2f8036` (`Update all to dynamics`, 11 December 2026 23:52 +0600), working tree clean, up to date with `origin/main`. Recent commit messages are all the same sentence, so git log is a weak history.

Build the portal with:

```bash
cd competition-app
npm run build
```

Vite writes to `../app` and empties that folder. After source edits in `competition-app/src`, rebuild before deploy or the live `/app` bundle stays old.

Local full-stack preview: `npm run dev` from the repo root, then open `http://localhost:3000`.

---

## 4. Hosting, DNS, mail, production checks

Hosting is Vercel. `vercel.json` sets `cleanUrls: true`, so `/contact` serves `contact.html`.

Redirects:

- `/competition.html`, `/competition`, `/competition/:path*` → `/app/#/compete` or `/app/#/compete/:path*`
- `/reset-password` → `/app/#/reset-password`

Rewrites, in this order:

1. `/sitemap.xml` → `/api/catalog`
2. `/s` → `/api/catalog?view=index`
3. `/s/:kind/:id` → `/api/catalog?view=page&kind=:kind&id=:id`
4. `/u/:handle` → `/api/catalog?view=profile&id=:handle`
5. `/gigs` and `/gigs/:slug` → crawlable gig pages
6. `/robots.txt` → `/api/catalog?view=robots`
7. `/app` and `/app/:path*` → `/app/index.html`

There is no static `sitemap.xml`. If one is added back, it will hide the dynamic sitemap.

Security headers on every path: nosniff, SAMEORIGIN frames, strict referrer, HSTS, and a CSP that allows self plus `https:` scripts, styles, images, frames, and connections.

DNS facts from the earlier session:

- Nameservers: Namecheap BasicDNS (`dns1/dns2.registrar-servers.com`)
- Apex A should be `216.198.79.1` (Vercel). Older A was `76.76.21.21`
- `www` CNAME points at Vercel
- Resend DNS: TXT `resend._domainkey`, MX host `send` → `feedback-smtp.us-east-1.amazonses.com` priority 10, TXT `send` SPF, CNAME `rsend`. Namecheap host field is the short name only. Do not delete unrelated `@` MX records. MX appears only after Mail Settings is Custom MX.

Appwrite web platforms must include `www.catalyst-smart-classroom.me`, `catalyst-smart-classroom.me`, and `localhost`. Missing platform causes CORS failure on `/v1/account` and `/v1/account/sessions/email`. The error response has no `Access-Control-Allow-Origin`.

On 20 December 2026 the Appwrite project platforms were only those three hosts. Adding `catalyst-smart-classroom.vercel.app` failed with `Additional platforms not allowed in the selected plan.` Browser Appwrite calls from `https://catalyst-smart-classroom.vercel.app` fail with `Failed to fetch`. Same-origin `/api/*` on that host still works. After the owner deploys, `vercel.json` permanently redirects that host to `https://www.catalyst-smart-classroom.me/:path*`. Local testing must use `http://localhost:3000`, not `127.0.0.1`, because `127.0.0.1` is not an Appwrite platform.

Production checks on 20 December 2026:

| URL | Result |
| --- | --- |
| `/` | 200. SRLeague homepage |
| `/app/` | 200. Serves local bundle `index-Ci7pYB8g.js` |
| `/js/membership.js?v=dash1` | Dashboard links point at `app/#/dashboard` |
| `/api/stats` | `{"users":40}` |
| `/api/catalog` GET | XML sitemap body is generated |
| `/sitemap.xml` | 200 XML on the live site as of the afternoon check |
| `/robots.txt` | 200 |

Live `/sitemap.xml` now returns the generated catalog XML. After the next deploy, confirm it again.

`/api/catalog` HEAD returned 405 because the route is GET-only. That is expected.

Vercel Hobby allows 12 serverless functions. This repo stays under that by using one catch-all.

Production mail depends on Vercel `RESEND_FROM` being `SRLeague <hello@catalyst-smart-classroom.me>` and the Resend domain staying verified. Local env was updated earlier. If production still has the Resend sandbox from-address, OTP and contact mail fail for student addresses. A failed OTP send deletes the OTP document so the user is not locked for 60 seconds. 502 means Resend rejected the send. 500 means mail env is missing.

---

## 5. Appwrite

| Item | Value |
| --- | --- |
| Endpoint | `https://sgp.cloud.appwrite.io/v1` |
| Project | `6b1be164000c1e461f95` |
| Database | `notelab` |
| Bucket | `course-files` |
| Client fallback | Same project id and endpoint are hardcoded in browser files if Vite env is absent |

The browser talks to Appwrite directly for login, profile, courses, materials, saves, and contributions. The server uses `APPWRITE_API_KEY`. Never put that key, `RESEND_API_KEY`, `GROQ_API_KEY`, or `DIGEST_CRON_SECRET` in frontend code or `VITE_*`.

Session behavior:

- API host is cross-site, so the Appwrite SDK stores the session in `localStorage.cookieFallback` and sends `X-Fallback-Cookies`
- Console line “Appwrite is using localStorage for session management” is a warning, not a login failure
- Display cache `localStorage.srl-account` holds `{ id, name, email, admin }` and no secret
- Static pages call `GET /v1/account` with the fallback cookie
- A 401 on the static page clears `srl-account` only. It does not delete `cookieFallback`, so a false 401 does not destroy the portal session
- Portal `AuthContext` calls `account.get()` only when `cookieFallback` contains `a_session_<projectId>`
- Profile load failure does not sign the user out
- Real 401 / `user_unauthorized` clears `cookieFallback` and `srl-account`
- Sign out deletes the current Appwrite session and both local keys

Admin identity:

- Source of truth on the server: Appwrite user label `admin` (`requireAdmin` in `server/lib/guard.js`)
- Portal UI also treats `profile.role === 'admin'` as admin, because some profile documents were writable by the user. Do not trust `profiles.role` for server authorization
- One admin label was confirmed in the earlier session. Do not print that account’s email

Permissions pattern:

- Published course content: read any, update/delete `label:admin`
- Profiles: signed-in users can read; a user can update their own profile document
- User-owned rows (saves, contributions): owner plus admin
- `otp_codes`, security, mentor settings, portal commerce collections: server key / admin only
- Learn course collections are written through `/api/admin-portal`, not from the browser SDK

Collections in database `notelab`:

Study and community:

- `profiles` — userId, fullName, email, role, showAsContributor, avatarUrl
- `courses` — courseCode, title, subject, role, longDescription, sortOrder, published
- `materials` — courseId, type, title, url, youtubeId, content, sortOrder, contributorId, showContributor, status
- `contribution_requests` — userId, targetCourseId, type, title, url, youtubeId, content, fileId, status, reviewerNote, showContributor
- `saved_notes`, `activity_events`
- `software`, `donors`, `resource_contributors`, `updates`, `jobs`, `simulators`

Competitions:

- `competitions` — title, description, rules, prizes, type, maxTeamSize, deadlines, customFields JSON, sponsors JSON, signatureUrl, rankingStructure JSON, status, legacyId
- `registrations` — userId, competitionId, teamName, formData, status, submissionUrl, placement, certificateIssued, certificateName, legacyId
- `team_members`

Mail and OTP:

- `otp_codes` — email, purpose, codeHash, expiresAt. Runtime also uses an attempts counter
- `mail_campaigns`, `mail_logs`, `digest_prefs`

Learn portal, workshops, announcements:

- `learn_courses`, `learn_lessons`, `learn_enrollments`, `learn_progress`
- `learn_orders`, `learn_coupons`, `learn_reviews`
- `workshops`, `workshop_registrations`
- `announcements`, `notifications`
- `portal_settings` document id `site` — brandName, currency, bkashNumber, adminEmail, signatoryName, signatoryTitle

Other:

- `seo_entries` — pageKey, title, description, keywords, tags, h1
- `learner_goals` — userId, userEmail, track, focus, problems, language
- `mentor_settings` document `default` — enabled, mentorName, welcome, dailyLimit, contextLimit
- `security_settings` document `default` — lockdown, shield, blockedIps, allowedIps
- `security_logs`

Hidden catalog document: a `courses` row with `courseCode` `__SUBJECTS__`, `published: false`. Its `longDescription` is a newline list of extra subject names. Public lists skip this row and skip `published === false` and `role === 'candidate'`.

Candidate-role course documents were unpublished earlier, not deleted. `data/subjects_candidates.json` is still in the repo as historical JSON. Public pages load student courses only.

Known competition from the migration: Research Visionary Challenge 2026, Appwrite id `6b1beedb5c3d9221bb8b`, legacy id `34a5cfd6-bddb-4365-bc04-d1d59746d2c7`. Imported auth users in that migration: 28, bcrypt passwords preserved. Live `/api/stats` on 20 December 2026 reported 40 users.

`competition-app/src/utils/supabase.js` is an Appwrite compatibility shim. Competition screens still call `supabase.from(...)`. That is not a live Supabase project. Supabase keys were removed after the one-shot migration. Do not revive Supabase or EmailJS.

Client collection map in `competition-app/src/lib/appwrite.js` does not list the learn, workshop, SEO, mentor, or security collections. Those are server-side.

---

## 6. Auth flows

### Sign up

Register does not create the Appwrite user first.

1. User submits name, email, password
2. Client asks `/api/mail-otp` with purpose `signup`
3. If an Appwrite user already exists: 409 `This email already has an account. Please sign in.` No OTP is sent
4. If the email is new: OTP is emailed. Name, email, and password stay in `sessionStorage` key `srl-pending-signup`. They are not written to the database yet
5. User enters the 6-digit code. Code lasts 10 minutes. Hash is SHA-256
6. After verify, the client calls `account.create`, clears pending storage, sets `srl-signin-notice` to tell them to sign in, and goes to `/login`
7. Login shows a green notice. The new account is not auto-signed-in

OTP send rules:

- Recovery for an unknown email: 404 `Account not found. Please create an account.`
- 60 second cooldown per email, checked before the 5-per-15-minutes email limit
- IP limit 10 sends per 15 minutes
- 5 wrong codes deletes the OTP document
- Resend failure deletes the OTP document

### Sign in

Email and password session through the Appwrite SDK. After success, profile is loaded or created with role `user`.

### Password reset

1. Recovery OTP only if the account exists
2. Set-new-password posts `{ email, code, password }` to `/api/reset-password`
3. Server verifies the hash and `PATCH`es `/users/{id}/password` (singular)
4. Weak password returns 400 `Use a stronger password: at least 8 characters.`
5. Client then signs in

The login form still says the new password must be at least 6 characters. The server requires 8. A 6 or 7 character password fails after the code is checked.

Do not call `account.updatePassword` while logged out. That produced `User (role: guests) missing scopes (["account"])`.

### Session across pages

Static header and portal share `cookieFallback`. Moving from Home to Courses to Labs to `/app/` should keep the user signed in. If a user sees Sign in after opening another page, check `cookieFallback`, Appwrite platform hostnames, and whether a 401 cleared the display cache.

### Signed-in header buttons

| Control | Destination |
| --- | --- |
| Static Dashboard | `app/#/dashboard` |
| Portal Dashboard | `/dashboard` → `UserDashboard` |
| Library nav item | `/library` → `StudyLibrary` |
| Admin, only if admin | `app/#/admin` or portal `/admin` |
| Join free / Register links, when signed in | rewritten to Dashboard |

Dashboard and Library are different pages. Dashboard is the competition participant desk. Library is saved notes, activity, and contribution status.

---

## 7. Public static site

`js/main.js` rebuilds the nav on every static page. Primary links: Courses `/subjects.html`, Labs `/simulators.html`, Microjobs `/app/#/microjobs`, League `/app/#/league`, Compete `/app/#/compete`. The logo goes Home. More menu: Learn, Workshops, My Plan, Tools, Contributors, Support, About, Contact, EWU Desk, plus My Courses and Library when signed in. Search (`Ctrl+K`) sits on the right with theme, Sign in, and Join free.

At site root, links are absolute (`/subjects.html`) so a trailing slash does not turn them into `/contact/subjects.html`. Nested folders use the script path prefix.

More menu: click toggles `.nav-more.open`. CSS shows the panel only while open. Escape and outside click close it. Under 960px the desktop nav hides, the hamburger opens a slider, and the cloned More panel is forced visible with the toggle hidden. Mobile bottom nav is Courses, Microjobs, League, Compete, Me.

Theme: `localStorage.theme`, class `dark-theme` on `body`. If unset, system preference is used.

Role switch markup is removed on load. `body` always gets `role-student`. CSS hides `.role-switch` and `.candidate-only`. `localStorage.userRole` is deleted.

Dead links: `js/main.js` blocks `a[href="#"]` and `a[href=""]` unless the element has an id.

Static pages also load membership, broadcast popup, SEO overlay, and EMO.

### Page map

| Page | What the user sees |
| --- | --- |
| `/` | Announcement strip for ScholarHub, hero for notes, labs, Microjobs, and League, Jump-in list, Bangla problem cards, bento grid, SEO paragraph, membership strip injected after the hero |
| `/subjects.html` | Search, subject folders. Static crawlable course list is in the HTML; JS replaces the container after Appwrite or JSON loads |
| `/subject-view.html?subject=` | Courses inside one subject |
| `/course.html?id=CODE` | Course materials. Head script sets title, description, and canonical from `?id=` for PHY109, PHY209, MATH101, CSE103, CHEM109, ENG101, plus a generic fallback |
| `/simulators.html` | Search, category and source filters, embedded labs |
| `/products.html` | Study tools from Appwrite `software`, JSON fallback |
| `/download-buffer.html` | Outbound wait page. Open button stays hidden until the countdown sets the real URL |
| `/contact.html` | Form `#contact-form` posts JSON to `/api/contact`. No HTML POST, because clean URL `/contact` returned 405 |
| `/donation.html`, `/contributions.html`, `/appreciation.html`, `/about.html`, `/privacy.html` | Support and info. `/about` is the founder portfolio: experience, projects, education, and recruiter contact. |

Course material behavior in `js/course-view.js`:

- Material with an Appwrite id opens `/app/#/viewer?material=<id>`
- Else a URL opens `download-buffer.html?url=`
- No URL: plain text, “link not added yet”, not a dead `#` link
- YouTube accepts playlist ids, `list=`, `v=`, `youtu.be`, embed, shorts, and raw 11-character ids

Student JSON fallback codes include PHY109, CHEM109, CSE103, CSE106, CSE110, CSE200, CSE209, CSE207, CSE303, CSE345, CSE406, CSE405, CSE412, CSE438, CSE464, CSE479, CSE487, CSE495, MATH101, MATH102, MATH104, ENG101, ENG102, ECO7101, STA102, FIN101. Live catalog is Appwrite, so the public list can differ from this JSON.

Homepage hero stats are hardcoded in HTML: 26 courses, 129 labs, Free. They are not live counts. The membership strip user count is live from `/api/stats`, with fallback text `growing`.

Contact API: POST only, 5 messages per IP per 15 minutes, sends through Resend to `pritombhowmik360@gmail.com`, reply-to the sender. Types: general, partnership, support, editorial. Subject line `SRLeague contact: …`.

---

## 8. React portal routes

Portal URL form: `/app/#/compete`, `/app/#/login`, and so on. Hash routes are not separate Google URLs. A path under `/app/` other than `/app/` is rewritten by an inline script into the hash form.

`/` and `/compete` both render `Hub`.

| Route | Access | Screen |
| --- | --- | --- |
| `/`, `/compete` | Public | Challenge hub |
| `/compete/:id`, `/competition/:id`, `/challenge/:id`, `/:id` | Public | Competition detail. `/:id` is a catch-all, which is why a bare hash such as `#active-challenges` used to become “Competition not found” |
| `/leaderboard` | Public | Global ranking |
| `/login`, `/register`, `/reset-password` | Public | Auth |
| `/courses` | Public | Learn catalog. This is paid/free video courses, not the static notes Courses page |
| `/workshops` | Public list; join needs sign-in | Workshops |
| `/cart` | Public view; checkout needs sign-in | bKash checkout |
| `/viewer` | Public view; save needs sign-in | Material sandbox |
| `/contribute` | Page opens; submit needs sign-in | Resource and subject proposal |
| `/classroom`, `/my-courses`, `/welcome`, `/dashboard`, `/library` | Signed in | Protected. Signed-out users go to `/login` |
| `/league` | Public | League hub: People, Squads, Feed, Proposals, Rankings |
| `/league/squad/:id` | Signed in | Squad chat |
| `/profile/edit` | Signed in | League profile editor |
| `/u/:userId` | Public | Public League portfolio |
| `/gigs`, `/gigs/:id` | Public list; post/apply needs sign-in | Campus gigs |
| `/pro` | Public | Pro Pass and credits |
| `/verify` | Signed in | Verified Student |
| `/admin` and `/admin/*` | Admin | See section 10 |
| unknown | | Redirect to `/` |

Compete hub copy is generic: heading `Open challenges`, count of open challenges, partner count only if sponsors exist, learner count from `/api/stats`. `View active challenges` scrolls to `#active-challenges`. It does not change the hash. Signed-in users see `Your account` linking to `/dashboard`. Signed-out users see `Join free`.

Portal header, desktop: Home, Courses, Labs (these three are normal links back to the static site), Compete, Learn, Workshops, Leaderboard, and when signed in My plan, My courses, Library. Right side: cart, notification bell, theme, Admin if admin, Dashboard, sign out. Logo goes to `/`, the real homepage.

Portal theme key is `comp_theme`, class `dark` on `documentElement`. Static site theme key is `theme`, class `dark-theme` on `body`. The two themes are stored separately.

Cart storage key: `notelab_learn_cart`.

Learn catalog paginates 6 courses. Workshops paginate 4. Both use `LoadGate` and a 10-minute `sessionStorage` cache prefix `srl-cache:`.

Classroom unlocks the next lesson after the previous YouTube lesson ends. Notes stay in `localStorage` per course and lesson. Progress posts to `/api/learn-auth`.

Checkout: free total enrolls immediately. Paid total asks the student to send bKash Personal to the number in portal settings and enter TrxID. Order stays pending until an admin approves it. If `bkashNumber` is empty, the page says an admin must set it under Course portal settings.

My courses can download a completion certificate PDF.

Welcome / My plan saves track, problems, focus, and language through `/api/personalize`. The track choices still include “Admission candidate” as a study goal. That is separate from the removed site-wide role switch.

Viewer without `?material=` explains that no file is attached and links back to courses.

---

## 9. UI and UX

The owner asked for a modern, simple, lightweight, bento layout. Three.js, threeui, and React Bits were not added. Weight and navigation mattered more than 3D.

### Shared visual system

Static site tokens in `css/style.css`:

- Light: body `#F3F7F6`, surface `#FFFFFF`, subtle `#E8F0EE`, ink `#0F1C1A`, secondary `#4A5C58`, muted `#6B7C77`
- Primary teal `#0F766E`, hover `#0D5F59`
- Action orange `#EA580C` for competition CTAs
- Dark: body `#0B1614`, surface `#12201D`, subtle `#1A2B27`, primary `#2DD4BF`
- Fonts: Outfit for display and headings, Instrument Sans for body, Noto Sans Bengali, JetBrains Mono for codes and counts
- Radii: 6 / 8 / 12 / 16 / 22. Bento tiles use 20px
- Content width 1120px. Header width 1240px. Header min height 64px
- Motion: 160ms, ease `cubic-bezier(0.22, 1, 0.36, 1)`

Portal uses the same mint/teal palette in Tailwind classes, Outfit display, Instrument Sans body. Page background `#F3F7F6` / dark `#0B1614`. Cards are white or `#12201D` with a hairline border.

Avoid cream paper, terracotta, and purple as the main look. Older portal screens still use competition blue `#1E40AF` for some links, tabs, spinners, and leaderboard points. Admin console tabs and several competition screens still use that blue. The rest of the product uses teal.

### Static layout

- Sticky header, translucent surface, 16px blur, hairline bottom border
- Logo image plus wordmark
- Nav links 14px, hover fill, active link gets a 2px teal underline
- More is a button with a small caret. Panel is a white/dark card, z-index above the page
- Under 1280px the signed-in name hides so Dashboard and Sign out still fit
- Under 1080px: hamburger, off-canvas slider from the right, overlay, body scroll lock
- Under 720px: single column, tighter padding, hero buttons wrap
- Homepage hero is a two-column split: copy on the left, “Jump in” desk card on the right. Below 1080px it stacks
- Bangla problem section is a responsive card grid, `minmax(200px, 1fr)`
- Bento is a 12-column grid, gap 12px. Courses tile spans 5 columns and 2 rows. Labs 4, compete 3, tools 4, popular codes 3, SEO tile 5. Hover lifts 3px and uses the teal border. Below 1080px tiles span 6 columns. Below 720px they span 12
- Buttons and links use pointer cursor. Several controls set it explicitly
- Reveal-on-scroll uses `.reveal` and IntersectionObserver, once
- Footer is four groups: brand, Library, Community, Projects
- Floating `?` opens the how-to modal. On several pages that modal text still describes the removed Candidate/Student switch
- EMO is an 88px draggable button, default bottom-right, position saved in `localStorage.srl-mentor-pos`. On screens under 1024px the default sits 80px above the bottom so it clears the portal bottom nav. Chat panel is cream (`#FDFBF7`) with a teal header, which does not match the mint page background
- Static announcement popup is also cream, not mint
- Instruction modal, guide button, and some page CSS files still carry older Smart Classroom styling

### Portal layout

- Sticky header, 64px, blurred, max width `max-w-7xl`
- Desktop nav from `md` (768px). Below that, a hamburger opens an in-header drawer
- The portal header is crowded: many text links plus cart, bell, theme, Admin, Dashboard. On a laptop the signed-in row can wrap or feel tight. There is no portal equivalent of the static More menu
- Active Compete and Leaderboard links get a teal underline
- Admin button is amber, so it reads as a separate tool
- Dashboard is the solid teal (light) or light (dark) button
- Cards, forms, and tables use 8–16px radii. Learn and admin portal cards use 16px
- `LoadGate` covers the screen with a spinner, label, and a percentage that climbs toward 92% until the request finishes
- Disabled buttons use `cursor: wait`
- Pagination is Previous / Next with `page / pages`
- Long admin lists scroll inside a max height
- Notification bell polls `/api/notifications` every 40 seconds while signed in
- Broadcast popup shows once per browser session
- Footer repeats the icon, social links, and a short library list. Copyright line still says Smart Classroom

### UX rules already implemented

- Notes and labs stay usable without signup
- Signup asks for OTP before any account row is created
- Existing email on register, and unknown email on reset, fail with a clear sentence and do not send mail
- Signed-in Join free becomes Dashboard
- Dashboard opens the participant dashboard
- Library stays the saved-notes page
- Compete “View active challenges” scrolls instead of routing to a missing competition
- Contact stays on the page and shows status text
- Admin Learn screens show Edit on each row, a loading percentage, cache, and pagination
- Email broadcast preview updates while typing, with Desktop and Mobile widths
- Empty material links are text, not fake anchors
- Viewer without a file explains the gap

### UX gaps still visible in the current files

- Many inner HTML titles, meta descriptions, footers, and help modals still say NoteLab and still tell the student to switch Candidate or Student
- Homepage bento Courses tile still says “Switch Candidate or Student in the header”
- Homepage FAQ schema still says to switch to Student mode or Candidate mode
- Homepage still has an admission-prep card, which is leftover audience copy
- Portal crawler fallback in `app/index.html` still describes only Research Visionary Challenge 2026 and Smart Classroom. React replaces it after load, but crawlers that do not run JS see the old hub
- Portal Open Graph title still says NoteLab Portal
- User dashboard document title still says Catalyst Competitions
- Leaderboard description still says robotics and candidates
- Mail center default body still says “Hello from NoteLab”
- Contribution approval email subject still says NoteLab
- Order approval email still says NoteLab
- Security console kicker still says NoteLab SOC
- Admin SEO help text still says “sounds like NoteLab”
- Admin mentor help text says students drag “Ria”, while the assistant name is EMO
- Membership strip aria-label still says NoteLab
- `window.NoteLabData` is an internal global name
- Static theme and portal theme do not sync
- EMO panel and announcement popup use the old cream palette
- Competition admin screens still look more like the older blue console than the mint admin portal
- Courses CMS has no publish/unpublish toggle. New courses are created `published: true`. The hidden subject catalog is the only unpublished course the CMS writes
- Courses CMS course list has no pagination
- Admin contributions queue has no loading gate
- Learn checkout depends on a bKash number that may still be empty in settings
- `/sitemap.xml` and `/s` currently 404 on production, so the SEO URL system is not publicly reachable yet
- Google ranking for broad queries is not immediate even after the sitemap works. Search Console submission is still an owner step

Phone check sizes the owner cares about: about 390px, 768px, and 1280px.

---

## 10. Admin panel, in detail

Entry: sign in as the admin user. Header shows an amber **Admin** button. Static pages show an **Admin** text link. Both go to `/app/#/admin`.

Route guard `AdminRoute` allows the page only when `user.labels` includes `admin`. Anyone else is sent to `/`. Server APIs ignore profile role and require the Appwrite label plus a Bearer JWT from `account.createJWT()`.

Admin home is now the Founder Command Center in `AdminHome.jsx`, hash `/admin`. Competitions moved to `/admin/competitions`.

### 10.1 Admin console home `/admin`

Top actions, left to right:

| Button | Goes to | Purpose |
| --- | --- | --- |
| Courses & workshops | `/admin/portal` | Learn courses, lessons, workshops, orders, access, coupons, on-site broadcasts, settings |
| Courses CMS | `/admin/courses` | Free university notes: subjects, courses, materials |
| Subject proposals | `/admin/contributions` | Audit queue. Button label says subject proposals; the page also reviews resource links |
| Security | `/admin/security` | WAF, lockdown, blocked IPs |
| Mentor | `/admin/mentor` | EMO settings |
| Keywords | `/admin/seo` | Per-page SEO drafts |
| Broadcasts | `/admin/broadcasts` | Designed email campaigns, max 200 per send |
| Mail center | `/admin/mail` | Older raw-HTML mail sender and weekly digest |
| Create challenge | `/admin/create` | New competition |

Three stat cards: challenges managed, total enrollments, submitted project reports.

Three tabs:

1. **Challenges** — table of title, solo/team, status dropdown (`draft`, `active`, `completed`), deadline, Edit, Winners, Delete. Delete asks for confirmation and removes the competition. Related registrations are described as lost.
2. **Enrolled participants** — filter by competition, count, Export CSV. Columns: participant name and email, competition, team name, custom form answers, PDF link.
3. **Leaderboard & stats** — search by name or email. Points: 10 per participation, plus ranking points on win or runner-up (defaults 100 / 60 / 40, or the competition’s own ranking structure). Team members are matched to profiles by email. Click a row for a history modal.

Loading on this page is a blue spinner, not `LoadGate`.

Points logic lives in the browser from registrations and profiles. It is the same idea as the public leaderboard.

### 10.2 Create or edit a challenge

`/admin/create` and `/admin/edit/:id`, view `AdminCreateCompetition.jsx`.

Fields: title, description, rules, prizes, solo or team, max team size, registration deadline, submission start, submission end, sponsors (name, logo URL or uploaded logo, website), organizer signature image, custom registration fields, ranking rows (placement, title, points). Default custom fields are University and Department. Default ranks are Champion 100, 1st Runner Up 60, 2nd Runner Up 40.

Images are compressed in the browser before upload. Save writes the competition document. Edit loads the existing row by id.

### 10.3 Winners `/admin/results/:id`

`AdminResults.jsx`. Lists registrations for one competition. Search, status filter, sort, pagination (default 10). Admin can open a submission, inspect form answers, assign a placement, or clear a placement. Assigning a placement sets status `winner` for place 1 and `runner_up` otherwise, and clears that placement from anyone else who had it. Public challenge page link opens in a new tab.

Participants later download badge and certificate from `/dashboard` after results exist. Certificate lock and signature behavior is documented in the older walkthrough markdown files; treat those files as historical unless the current dashboard code is checked.

### 10.4 Courses CMS `/admin/courses`

This manages the free notes library, not the paid Learn catalog.

**Subjects**

- Starter names if no catalog document exists: CSE, EEE, Physics, Chemistry, Mathematics, English, BBA, GEN
- If the `__SUBJECTS__` document has names, those names are the base list
- Short aliases such as PHY, CHEM, MATH, and ENG are shown as Physics, Chemistry, Mathematics, and English
- Any subject already used by a real course is always shown
- Subject rows count university courses separately from hidden admission courses
- Add subject: appends the name and saves the hidden catalog document
- Rename: updates every course with the old subject, then updates the catalog list
- Delete: blocked while any course still uses that subject

**Courses**

- Create: code, title, subject, role fixed to University/`student`, description. New course is published, sort order is list length + 1
- Pencil fills the form. Update writes code, title, subject, role, description
- Delete removes the course and every material whose `courseId` matches
- List shows code, title, subject, role. The `__SUBJECTS__` row is hidden
- There is no checkbox for published. Unpublished candidate courses still appear in this admin list if they remain in the collection

**Materials**

- Choose a course, then add or edit type, title, URL, YouTube id
- Types: youtube, pdf, drive, link, text
- A PDF type whose URL contains `drive.google.com` is stored as `drive`
- New materials are `status: approved`
- After a course is selected, its materials list in a scroll area with edit and delete

Writes go straight from the admin browser to Appwrite, using the admin session and collection permissions. They do not go through `/api/admin-portal`.

### 10.5 Learn and workshops `/admin/portal`

View `AdminPortal.jsx`. Data comes from `GET /api/admin-portal`. Saves are `POST` with an `op`. First load shows `LoadGate`. Later visits reuse the session cache, then refresh quietly. Page size is 6. Tabs:

**Courses** — Learn catalog, collection `learn_courses`. Form: code, title, description, price in BDT (0 = free), access days, duration label, cover image. List shows price, days, lesson count, status. Edit, Hide/Publish (`active` / `suspended`), Delete. Delete also removes that course’s lessons.

**Lessons** — `learn_lessons`. Course code, lesson number, title, YouTube URL, duration. Edit and delete. Saving a lesson recounts `totalLessons` on the parent course.

**Workshops** — `workshops`. Title, description, date-time, private meeting link, recording URL, status upcoming/live or archived, cover image. List shows attendee count. Edit, Archive/Reopen, Delete. Delete also removes workshop registrations.

**Orders** — pending `learn_orders` only. Shows name, email, phone, course codes, promo, TrxID, amount. Approve creates enrollments, marks the order approved, emails the student, and sends a bell notification linking to `/my-courses`. Reject marks the order rejected.

**Access** — grant or revoke a course by student email and course code. Below that, a paginated student list from `profiles` with active course codes.

**Coupons** — code, generate button, percentage or fixed, value, minimum cart, usage limit (0 = unlimited), optional course lock. List shows usage. Delete removes the coupon.

**Broadcasts** — this tab is the on-site announcement, not the email campaign. Title, message, start, end, button link, optional banner. Preview shows title and message. Publishing a new announcement fans out a bell notification. Existing announcements can be edited or deleted. A second form sends a bell message to `all` or to one email, with an optional link.

**Settings** — brandName, bkashNumber, adminEmail, signatoryName, signatoryTitle. These drive checkout text and certificates. If bKash or admin email is empty, paid checkout tells the student the number is not set.

Cover images are sent as data URLs. `saveImage` in `portal-data.js` stores them. A previous portal-images bucket attempt hit a permission limit, so image storage may be a data URL or an existing bucket path. If a cover fails to save, check that helper before creating a new bucket.

### 10.6 Subject proposals and resource audit `/admin/contributions`

Loads `contribution_requests` with status `pending`, newest first.

**Proposed subjects** — rows whose `content` JSON has `kind: "subject"`. The course code is stored in `youtubeId`. Card shows code, title, department, role label, why, description, optional starter material, proposer name and email.

- Approve: if a course with that code and role already exists, stop and tell the admin to reject or edit it in Courses CMS. Otherwise create a published course, sort order 500, and if a starter URL exists also create an approved material. Then mark the request approved.
- Reject: mark rejected. No course is created.
- A leftover label can still say “Admission prep” if an old proposal stored `role: candidate`. New proposals only offer University course.

**Resource links** — other pending rows. Shows type, title, URL or YouTube id or text, and target course id. Approve creates an approved material on that course and tries to email the contributor. Reject only updates the request status.

The queue does not show already approved or rejected history.

### 10.7 Email broadcasts `/admin/broadcasts`

`AdminBroadcast.jsx` + `/api/admin-broadcast`.

Form: subject, header title, subtitle, message (default starts with `Hello {{name}},`), button label, button URL, segment, optional custom list, From address number, To address number.

Segments:

- All members — profile emails
- Verified emails — profile emails whose Appwrite user has `emailVerification`. The server reads only the first 100 users for this check, so a larger user list can under-count verified addresses
- Profile role admin — `profiles.role === 'admin'`. This is not the Appwrite label
- Custom list — pasted emails, or Excel/CSV upload. The sheet reader scans every cell on every sheet and keeps unique emails. `xlsx` is loaded only when a file is chosen

Range is 1-based. One send maximum is 200 addresses. A wider range returns 400 and tells the admin to narrow it, for example `1–200` then `201–400`.

Preview is rendered in the browser with `lib/email/template.js`. `{{name}}` shows as Student. Desktop and Mobile toggle the iframe width.

Send test to me mails the signed-in admin. Send this range mails the slice. Result text reports sent, failed, and the range. Recent campaigns list subject, segment, status, and sent count.

Server sends in batches of 10 with a short pause.

### 10.8 Mail center `/admin/mail`

Older tool, still linked. Raw HTML body, default `Hello from NoteLab`. Segments: all users, competitors, contributors. Send campaign calls `/api/mail-send`. Run weekly digest calls `/api/mail-digest` with a JWT. The page lists recent campaigns and up to 40 mail logs, including recipient email. Treat that log as private.

Use Broadcasts for designed SRLeague mail. Use Mail center only when raw HTML or the digest is specifically needed.

### 10.9 Security `/admin/security`

`GET /api/admin-security` every 15 seconds.

Cards: threats in view, blocked IP count, WAF shield on or log only, lockdown enabled or off.

Buttons: emergency lockdown, shield toggle, refresh. Table: time, severity, type, IP, target, action, Block IP or Unblock.

Lockdown blocks everyone except allowed IPs, cron, and a signed-in admin. Shield can block medium and higher findings or only log them. HTML-heavy routes skip body inspection: admin broadcast, admin portal, mail send, mail digest, SEO, personalize, mentor, admin mentor, contact.

### 10.10 Mentor `/admin/mentor`

Loads and saves `/api/admin-mentor`. Fields: mentor on/off, name (default EMO), welcome line, messages per IP per day (5 to 40, default 20), remembered messages (2 to 8, default 6). Public chat is `POST /api/mentor`. Model is Groq `openai/gpt-oss-20b`, `reasoning_effort: low`, `max_tokens` at least 500. The mentor prompt includes the page map and a short bio, and tells the model not to share a phone number.

### 10.11 Keywords `/admin/seo`

Page keys offered as buttons: home, subjects, labs, compete, learn, workshops. The key field can also be a custom value such as `course:CSE103`. Fields: keywords, search title, on-page heading, description, tags. Generate with AI drafts title and description through Groq. Save writes `seo_entries`. Static pages apply the entry through `js/seo.js` on the next visit. This does not by itself fix the `/sitemap.xml` 404.

### 10.12 What admin cannot do from the panel

- Grant the Appwrite `admin` label. That is an Appwrite console or server-script action
- See OTP codes
- Edit Appwrite platform hostnames or Vercel env
- Restore a deleted competition from the UI
- Publish or unpublish a notes course with one toggle
- See a full user-auth directory beyond profiles, Learn access, and competition registrations

---

## 11. API map

All public URLs stay `/api/<name>`. `api/[...path].js` matches the path and calls the route module. Unknown path: 404 `{ error: "Not found" }`.

| Path | Auth | Job |
| --- | --- | --- |
| `GET /api/stats` | Public | User count, cached about 60s |
| `POST /api/mail-otp` | Public | Send or verify signup/recovery OTP |
| `POST /api/reset-password` | Public | Verify recovery code and set password |
| `POST /api/contact` | Public | Contact form mail |
| `POST /api/mail-send` | Admin | Raw campaign or direct mail |
| `POST /api/mail-digest` | Admin JWT or cron secret | Weekly digest |
| `GET /api/catalog` | Public | Sitemap XML, or HTML index/page when `view` is set |
| `GET /api/seo` | Public for one page; admin for the full list | Read SEO entry |
| `POST /api/seo` | Admin | Save or generate SEO |
| `POST /api/mentor` | Public, rate limited | EMO chat |
| `GET/POST /api/admin-mentor` | Admin | Mentor settings |
| `GET/POST /api/admin-security` | Admin | Security console |
| `GET/POST /api/admin-broadcast` | Admin | Counts, test, send, campaign list |
| `GET/POST /api/admin-portal` | Admin | Learn, workshops, orders, coupons, announcements, settings |
| `GET /api/learn-public` | Public | Active learn courses; `?settings=1` returns public settings |
| `POST /api/learn-auth` | Signed in | Enroll, cart quote, order, classroom, progress, my courses |
| `GET/POST /api/workshops` | List public; join signed in | Workshops. Meeting link only after registration rules pass |
| `GET /api/announcements` | Public | Current on-site announcement |
| `GET /api/notifications` | Signed in | Bell items |
| `GET/POST /api/personalize` | Signed in | Study plan |
| `GET /api/cron/workshop-reminders` | Cron secret | Workshop reminder mail. `vercel.json` in this repo does not declare a cron schedule, so this runs only if Vercel cron or an external caller hits it with the secret |

Catalog item URLs, when the rewrite works:

- `/s/course/{courseCode}`
- `/s/material/{id}`
- `/s/competition/{legacyId or id}`
- `/s/workshop/{id}`
- `/s/learn/{code}`
- `/s/tool/{id}`
- `/s/lab/{simId}`
- `/s/squad/{slug}`
- `/s/post/{slug}`
- `/u/{handle}` public student portfolio
- `/gigs/{slug}` public gig page

Catalog skips `__SUBJECTS__` and unpublished courses. New Appwrite content can appear in the generated sitemap after the catalog cache, about 30 minutes, without a new HTML file. New simulators in `js/simulators.js` appear after deploy. Hash routes inside `/app/` are `noindex`. The crawlable substitutes are the static HTML pages, `/s/...`, `/u/...`, and `/gigs/...`.

---

## 12. Environment variables

Client-safe:

- `VITE_APPWRITE_ENDPOINT`
- `VITE_APPWRITE_PROJECT_ID`
- `VITE_APPWRITE_DATABASE_ID`

Server only:

- `APPWRITE_ENDPOINT`, `APPWRITE_PROJECT_ID`, `APPWRITE_DATABASE_ID`, `APPWRITE_API_KEY`
- `RESEND_API_KEY`, `RESEND_FROM`
- `DIGEST_CRON_SECRET` (minimum 16 characters). Optional alias: `CRON_SECRET`
- `GROQ_API_KEY`, `GROQ_MODEL`
- Optional fallbacks: `BKASH_NUMBER`, `ADMIN_ALERT_EMAIL`

`.gitignore` excludes `.env`, `.env.*` except `.env.example`, `scripts/.env`, `competition-app/.env*`, backups, dumps, logs, temp files, and `.vercel`. `app/` build output stays tracked, because Vercel serves the built portal from `app/`.

---

## 13. Rules for the next AI

1. Read this file first. Treat `present_state.md`, `architecture.md`, `agent.md`, and `brand.md` as outdated unless a fact is confirmed in current source.
2. Keep the static site as HTML, CSS, and JS. Keep the portal in `competition-app` and rebuild to `app/`.
3. Keep the domain, the SRLeague wordmark, and the SEO aliases.
4. Keep Candidate/Student switching removed from the public header and public course lists. Do not delete unpublished candidate documents unless the owner asks.
5. Do not put secrets in git, browser code, screenshots, or chat. Do not print student emails, password hashes, or OTP codes.
6. Do not wipe Appwrite data, re-run user import, or loosen collection permissions.
7. Admin server checks stay on the Appwrite `admin` label.
8. Signup stays OTP first, account create second, then ask the user to sign in.
9. Dashboard goes to `/dashboard`. Library goes to `/library`.
10. After portal source changes, run `npm run build` in `competition-app`.
11. The owner deploys and commits. Do not commit unless asked.
12. UI work should stay light: mint surfaces, teal actions, orange only for competition emphasis, bento on the homepage, short labels, phone layout first.
13. When changing UI, check the static page and the portal page that share the same idea, and check signed-in versus signed-out headers.
14. `/sitemap.xml` and `/s` returned 404 on 20 December 2026 even though `/api/catalog` returned sitemap XML. Fix the public rewrite path before telling the owner to submit the sitemap.
15. Leftover NoteLab and Candidate copy in HTML, schema, mail, and admin help text is unfinished cleanup. Change it only when the task is brand, SEO, or UI copy. Do not rename SEO aliases out of the schema.

---

## 14. Short current-state summary

The workspace now includes the 20 December 2026 admin, study-plan, digest, and bug-fix pass. Those changes are local until the owner deploys. Live production still serves the previous bundle until that deploy.

Still open after this pass:

- Large amounts of inner-page HTML title and footer copy still say NoteLab
- Paid Learn checkout still needs the bKash number in admin settings
- Daily digest cron stays off until an admin enables it in Mentor settings
- Inner-page SEO titles are only partly moved to SRLeague

---

## 15. 20 December 2026 implementation notes

### Setup the owner must run before relying on My Plan storage

```bash
node scripts/setup-study-os.js
```

This script is additive. It creates `study_plans`, `user_ai_memory`, and `ai_usage_daily` if missing, and adds optional attributes on `digest_prefs`, `mentor_settings`, and `learner_goals`. It does not delete documents. The script was run once in this workspace on 20 December 2026 and reported those collections ready. Re-running it is safe.

Then rebuild and deploy:

```bash
cd competition-app
npm run build
```

### New or changed public URLs

- `/sitemap.xml`, `/s`, and `/s/:kind/:id` are routed to the catalog handler even when Vercel keeps the original path in `req.url`
- `/admin` is now the admin home with a sidebar
- `/admin/competitions`, `/admin/resources`, `/admin/users`, `/admin/settings`
- `/welcome` is the Study OS plan page
- `/api/study-plan`, `/api/daily-digest`, `/api/cron/daily-digest`, `/api/admin-overview`, `/api/admin-resources`, `/api/admin-users`

### Cron

`vercel.json` schedules `GET /api/cron/reminders` at `0 1 * * *` (07:00 Bangladesh time) and `GET /api/cron/daily-digest` at `0 2 * * *` (08:00 Bangladesh time). Both accept `DIGEST_CRON_SECRET` or Vercel `CRON_SECRET`. The 07:00 job sends workshop and competition reminders first, then profile reminders. The 08:00 job does the same, then the daily digest if that switch is on. All of these stay off until Admin → Mail reminders turns them on.

### Behavior fixes in this pass

- My Courses and Classroom both compute percent from the current lesson list, ignoring progress rows for deleted lesson numbers
- Classroom shows sequential lesson numbers
- Broadcast counts paginate Appwrite users and profiles, and include All, Verified, Active learners, Admin, and Custom
- Portal header uses a More menu so signed-in links stay on one line
- Route titles update on every portal navigation
- Static `theme` and portal `comp_theme` are written together
- Competition blue accents in the portal source were moved to teal

### Still required from the owner

1. Deploy the new `app/` build, `api/`, `server/`, `js/`, `vercel.json`, and `index.html`
2. After deploy, open `https://www.catalyst-smart-classroom.me/sitemap.xml` and confirm XML, then submit it in Search Console
3. Set the bKash number in Admin → Site settings
4. Preview the digest in Admin → Broadcasts before enabling the cron
5. Hard-refresh so the new portal bundle loads

---

## 16. League, onboarding, and mail governor

Added 20 December 2026. Local until deploy.

Setup, additive only:

```bash
node scripts/setup-league.js
```

This was run once in this workspace. It created `mail_quota_daily`, `onboarding_surveys`, `member_profiles`, `collab_requests`, `squads`, `squad_members`, `squad_messages`, `community_posts`, `community_comments`, `community_votes`, and `content_reports`, added optional mentor settings, and seeded 4 official squads because `squads` was empty. Re-running it does not delete data and does not seed squads again if any squad already exists.

League profile data lives in `member_profiles`, not on `profiles`, so the older profiles collection is unchanged.

`profiles` stays the account table: `userId`, `fullName`, `email`, `role`, `showAsContributor`, `avatarUrl`. Rich League fields are not added there. `member_profiles` holds headline, bio, university, department, year, city, age, skills, interests, open-to goals, CV, projects, socials, and privacy. Email is read from `profiles` and shown only when that member turns on `showEmail`. Saving a League name also updates `profiles.fullName` so the two names stay aligned.

On 20 December 2026 `member_profiles` was empty, so League People showed 0 cards even though `profiles` had 40 accounts. `node scripts/backfill-member-profiles.mjs` created one starter card per account and does not overwrite a profile that already exists. League People also creates any missing starter card on load. Incomplete cards still appear with the account name. Signed-in students with a low completeness score see a prompt to finish `/profile/edit`. Public People cards no longer show a completion percentage.

New portal routes: `/league`, `/league/squad/:id`, `/profile/edit`, `/u/:userId`. `/leaderboard` redirects to `/league?tab=rankings`.

New API routes, still through `api/[...path].js`: `/api/league`, `/api/league-match`, `/api/onboarding`, `/api/admin-league`.

All Resend sends go through `server/lib/mail-governor.js`. Daily ceiling defaults to 98, counted on the Asia/Dhaka date. OTP, password reset, contact, and order mail are CRITICAL and are not deferred. Digest and profile nudges use the RETENTION tier and stop before the reserved OTP slots are consumed. Profile nudges and the daily digest stay off until an admin enables them in Mentor settings.

Admin sidebar now includes Onboarding surveys and Community & squads. Survey export uses the existing `xlsx` package, loaded only when Download Excel is pressed.

League proposals live at `/app/#/league?tab=proposals`. Incoming proposals can be accepted or declined. Accept adds both students to the attached squad, notifies the sender, and reveals social links. Email is shown only when that profile has `showEmail` enabled. Dashboard links to the proposals tab, and bell notifications point there too.

Feed posts accept up to 2 JPEG, PNG, or WebP images. The browser compresses them to WebP under 250KB. Videos are rejected. Images upload through the server into `course-files`. Feed cards open a lightbox.

Pre-deploy checks on 20 December 2026:

- `/api/cron/daily-digest` and `/api/cron/workshop-reminders` accept `Authorization: Bearer` for either `DIGEST_CRON_SECRET` or Vercel `CRON_SECRET`, when that secret is at least 16 characters.
- `mail_quota_daily`, `onboarding_surveys`, `content_reports`, `study_plans`, and `user_ai_memory` are admin-only. None has `read("any")`.
- Portal rebuild wrote `app/assets/index-ZJJ15JNS.js`.

Vercel cron sends `CRON_SECRET` only if that variable is set in the Vercel project. Keep `DIGEST_CRON_SECRET` set as well. Do not deploy until the owner asks.

---

## 26. Production preflight

Checked 20 December 2026 afternoon. Nothing was committed or deployed.

Local env files are gitignored. `.env.example` stays tracked. Vite env has only the public Appwrite project values. Server secrets are not in frontend files.

`node scripts/preflight.mjs` reported required server keys present, `RESEND_FROM` on the production domain, one admin label, 38 courses, 120 materials, 40 profiles, private OTP and Learn orders. Auth users are 34 while profiles are 40. That mismatch was left untouched.

Public course collections already match the hardened permission set. `digest_prefs` collection permissions were tightened to admin-only. Live data was not wiped.

Still needed from the owner before paid checkout works: set the bKash number and admin alert email in Admin → Site Settings. Both are empty, and `BKASH_NUMBER` / `ADMIN_ALERT_EMAIL` are also empty.

Deploy only after local review: rebuild `competition-app` into `app/`, commit when asked, push, then confirm Vercel env vars and `/sitemap.xml`.

---

## 17. Local full-stack server and vercel.app redirect

Added 20 December 2026. Local until deploy. Nothing was committed.

A static server such as `python -m http.server` cannot run `/api/*`. Portal screens that call those routes then show load failures. From the repo root:

```bash
npm run dev
```

Then open `http://localhost:3000`. That one command serves the static pages, `/app/`, `/api/*`, `/sitemap.xml`, and `/s`. `npm run build:app` rebuilds the portal. `npm run dev:full` rebuilds, then starts the same server. The server loads `.env`, `scripts/.env`, and `.env.local`, and prints only whether required keys are present.

Vite HMR is optional. Start `npm run dev` first, then `npm run dev` inside `competition-app`. Vite proxies `/api`, `/sitemap.xml`, and `/s` to port 3000.

`vercel.json` now redirects `catalyst-smart-classroom.vercel.app` to the matching path on `https://www.catalyst-smart-classroom.me`. That redirect is live only after the owner deploys. No Appwrite dashboard change is available on the current plan.

Public leaderboard no longer reads `registrations` from the browser. Anonymous Appwrite reads returned 0 registrations even though 2 exist, so the old page showed 0 competitors. `/api/leaderboard` returns name, avatar, participations, wins, and points only. It does not return emails.

---

## 18. Retention, Gigs, and platform revenue

Added 20 December 2026. Local until deploy. Nothing was committed.

Setup, additive only:

```bash
node scripts/setup-platform.js
```

This was run once in this workspace. It created `member_entitlements`, `student_verifications`, `billing_settings`, `billing_orders`, `gigs`, `gig_applications`, `gig_messages`, `gig_reviews`, and `gig_reports`. All of those collections are admin-key only. The browser never reads them directly. Default prices: Pro month ৳99, Pro semester ৳249, 10 proposal credits ৳50, urgent boost ৳49, 3 free proposals per Asia/Dhaka month, 8 Pro proposal credits. Re-running the script does not delete documents and does not overwrite saved prices.

Portal additions: bottom nav on phones, header search (`Ctrl+K`), skeleton loaders, `/gigs`, `/gigs/:id`, `/pro`, `/verify`. League Rankings now has a competition switcher and a separate Hall of Fame. Each competition page shows that competition’s board only.

1-click registration: signed-in students register for workshops, squads, and competitions through `/api/quick-register`. Saved name, email, university, department, and year are reused. Only missing required fields are asked.

Gigs: allowed campus/digital categories only. Keyword blocking stops exam, quiz, assignment, and thesis ghostwriting posts. Apply spends one proposal credit. Workspace messages stay in SRLeague. No escrow. After completion both sides can leave a 1–5 star review. Report goes to admin.

Money flow: student or client pays bKash, submits TrxID, order stays `PENDING` until admin approves in `/admin/platform`. Approval grants Pro, credits, or a 3-day gig boost. Same pending/approve pattern as Learn orders, so a gateway can be added later without rewriting entitlements.

Verified Student: `.edu.bd` / `.ac.bd` / `.edu` email verifies immediately. Other students submit university + student ID for admin review.

AI: Pro users get a higher personal Study Plan and League match cap, still inside the existing global daily Groq budget. Gig match notices are in-app only, so Resend OTP reserve is untouched.

Admin: `/admin/platform` covers prices, pending payments, verification, gig hide, reports, warnings, and suspend. Admin home shows pending platform payments and approved platform revenue.

Owner checks before deploy:

1. Confirm Admin → Site settings still has the bKash number
2. Sign in locally, post a gig, apply from a second account, submit a Pro payment, then approve it in Admin → Revenue, verify, Gigs
3. Hard-refresh `/app/` so `index-CARn1Ibz.js` loads
4. Do not deploy until the owner asks

---

## 19. Profile progress and reminder mail

Added 20 December 2026. Local until deploy. Nothing was committed.

Setup, additive only:

```bash
node scripts/setup-reminders.js
```

This was run once in this workspace. It created `mail_receipts` and added optional flags `workshopReminderEnabled`, `competitionReminderEnabled`, and `eventMailOptOut`. Re-running it does not delete documents.

Signed-in students with an incomplete profile see a Profile Progress bar on Dashboard, League, Profile Edit, and Onboarding. The bar lists all five unlocks: Gigs, AI matching, portfolio, 1-click registration, and Verified Student. A profile is treated as complete at 80%. Reminders stop at that point.

Reminder cadence for incomplete profiles: first mail after 2 days, then 7, 14, and 28 days after the previous reminder. Sending stops when the profile reaches 80%, or when the student opts out. The longest-waiting students go first. If today's retention budget is used up, the rest stay in the queue for the next run.

Workshop reminders go about 24 hours before start and again on the morning of the workshop. Competition reminders go about 3 days and 24 hours before the submission deadline, only to registered students who have not submitted. When a competition is completed, placed students get a results/certificate mail. `mail_receipts` blocks a second copy of the same reminder.

Mail order:

1. OTP, password reset, payment, contact — protected reserve of 35
2. Workshop and competition reminders — event tier, before retention mail
3. Profile reminders and daily digest — retention tier, paused once the day reaches 63 sends so OTP slots stay free

Admin → Mail reminders shows today's budget, pending counts, independent on/off switches, HTML preview, and a test send to the admin email. Automation stays off until the owner turns a switch on. Preview and test do not mail the 40 students.

Local dry run: `GET /api/cron/reminders?dry=1` with the cron secret counts who would be mailed and sends nothing.

---

## 20. League People directory redesign

Added 20 December 2026. Local until deploy. Nothing was committed.

League → People now shows a scannable card: avatar or initials, name, Verified / Pro / Top Rank, university · department · year · city, headline, two-line bio, Open To pills, up to five skill tags with `+N`, project count, gig rating, squad chips, social icon buttons, CV, Propose Collab, and Full Profile. Email appears only when that student turned on public email.

Public cards never show a completion percentage. The signed-in owner can still see their own progress on the League page and on their own card. Complete or filled profiles sort above starter accounts. Starter accounts sit in a compact **New members** grid with avatar, name, View, and Connect.

`/u/:userId` is the deeper portfolio: full bio, project cards, CV, skills, interests, Open To, competition placements when they exist, completed gigs and reviews, squads, and recent feed posts.

Search sits with a visible **AI Match** action. Students can describe who they need in Bangla, Banglish, or English. Filter tabs and dropdowns use hairline mint borders. On mobile, EMO sits above the bottom navigation so Sign in / Me stays tappable.

As of this pass the 40 live student profiles are still starter cards, so the directory opens on New members until someone fills `/profile/edit`. Hard-refresh `/app/` so `index-BvD89GHp.js` loads. Do not deploy until the owner asks.

---

## 21. Pre-launch security, AI isolation, and performance pass

Added 20 December 2026. Local until deploy. Nothing was committed. Live Appwrite student records were not wiped.

Closed holes:

- Daily digest cron no longer accepts an empty `Authorization: Bearer` value
- Unsubscribe tokens no longer fall back to a hardcoded secret
- The same bKash TrxID cannot be reused across Learn orders and Pro/credit orders
- Gig applications and workspace messages are hidden from strangers and other applicants
- Profile, project, CV, gig, and feed links must be real `http`/`https` URLs. `javascript:` payloads are blocked
- Admin UI and APIs trust only the Appwrite `admin` label
- Feed posts, squad chat, collab proposals, and AI Match now have per-user rate limits
- API errors no longer return internal Appwrite details

AI:

- Study Plan, weekly audit, and League Match load memory only for the signed-in JWT user
- Public EMO chat does not read private study memory
- Groq calls time out after 12 seconds and fall back instead of hanging
- User and global AI caps are reserved before the model call

Performance:

- Admin screens, Dashboard, certificates, and Excel export load only when opened
- Main portal bundle dropped from about 1.27 MB to about 417 KB
- Browser API calls stop after 20 seconds with a retry message
- Feed returns 12 posts per page

Local checks confirmed cross-user study-plan isolation, duplicate TrxID rejection, cron denial, and 40 remaining live student cards. Hard-refresh `/app/` so `index-BncZL8vy.js` loads.

---

## 22. Crawlable SEO pages

Added 20 December 2026. Local until deploy. Nothing was committed.

Setup, additive only:

```bash
node scripts/setup-seo.js
```

This was run once in this workspace. It added optional `member_profiles.slug` and `member_profiles.allowSearchIndex`. Re-running it does not delete documents.

Google and social crawlers can now read real HTML without JavaScript:

- Student portfolios at `/u/{handle}` with Person/ProfilePage JSON-LD, `sameAs` social links, and Open Graph tags
- Open gigs at `/gigs/{slug}` with JobPosting JSON-LD
- Courses, labs, workshops, competitions, public squads, and showcase posts under `/s/...`

Index rules:

- A profile is indexed only when it is public, search-allowed, and has real details. Starter cards stay `noindex` and out of `sitemap.xml`
- Only open, unexpired gigs enter the sitemap. Closed gigs stay `noindex`
- Hidden email and age never appear on crawlable profile HTML
- `/app/` is blocked in `robots.txt` because those screens are hash routes

Share buttons in the portal copy the clean `/u/...` or `/gigs/...` URL. Admin → SEO shows indexed vs excluded counts.

Local crawler checks passed for homepage, subjects, a complete profile, a starter profile, an open gig, a closed gig, `/sitemap.xml`, and `/robots.txt`. Temporary QA profile and gigs were deleted. Live directory is still 40 students. After deploy, open `https://www.catalyst-smart-classroom.me/sitemap.xml` and submit it in Google Search Console.

---

## 23. Founder Admin OS

Added 20 December 2026. Local until deploy. Nothing was committed.

`/app/#/admin` is now a command center: timeframe switch, Needs your attention queue, signup trend, activation funnel, acquisition sources, revenue split, marketplace pulse, and free-tier gauges for mail, Groq, SEO, and WAF.

The first Admin OS pass still looked like a wireframe. Section 24 replaced that shell.

Unsigned `/api/admin-*` calls return 401. A signed admin overview returned 40 users from live Appwrite data.

---

## 24. Founder Admin OS rebuild

Added 20 December 2026. Local until deploy. Nothing was committed. Live Appwrite student records were not wiped.

The Admin Panel was rebuilt as a Founder OS:

- Admin routes hide the student header, EMO, footer, and bottom nav. The student header no longer lets `More` collide with Search at 1024px or 1280px.
- Sidebar is 10 items: Overview, Notes & Subjects, Learn & Workshops, Competitions, Gigs & Revenue, Users & Surveys, Community & Tools, Communications, AI SEO & Security, Site Settings.
- Notes CMS is Subjects → Courses → Materials, with breadcrumbs, auto-selected parents, drawers, publish switches, and horizontal reorder.
- Learn CMS is Courses → Manage Lessons. The mixed Lessons tab is gone. Workshops stay in their own tab. Orders, coupons, access, and broadcasts live on the matching sidebar desks.
- Users open a management drawer. Community has squad create/edit/members. Communications uses toggle switches. Revenue holds unified orders, coupons, pricing, Learn access, and gigs.
- Profiles and Users show completeness meters instead of raw `10% complete` rows. Users can filter by role. Granting Learn access and locking a coupon now use a course picker.
- Tools, labs, mail, proposals, and competition form required-fields use the same hairline cards and toggle switches.

Local checks at 390px and 1280px: no EMO in admin, no header overlap, horizontal reorder, CSE → CSE103 material add/edit/reorder/delete, and a temporary hidden `QA_FOUNDER` course whose lessons were added, edited, reordered, and then deleted with the course. Hard-refresh `/app/` so `index-DVPEQ445.js` loads. Sign in as admin to click the screens.

Learn course cards now count real `learn_lessons` rows. Live Appwrite currently has lesson documents for MATH_01, plus leftover rows coded `110` and `Workshop`. LINUX_01 and C_PROG still show 0 lessons because those courses have no lesson documents, even though the course records still store older totals.

Notes CMS was grouping courses by exact subject text. Appwrite and `data/subjects_students.json` store Physics, Chemistry, Mathematics, and English, while the catalog also listed PHY, CHEM, MATH, and ENG. Those short names showed 0 courses even though the live courses were present. The catalog now uses the full subject names. University counts match the public Courses page: CSE 17, Physics 2, Chemistry 1, Mathematics 4, English 2, Economics 1, Statistics 1, Finance 1. Hidden admission courses stay in Appwrite and are labeled separately. EEE, BBA, and GEN still have 0 courses because neither the JSON nor Appwrite has courses for those subjects.

---

## 25. Public polish: Microjobs, unified nav, reader, League cards

Added 20 December 2026. Local until deploy. Nothing was committed. Live Appwrite records were not wiped.

Student-facing copy now says Microjobs. `/gigs` still works for SEO. `/microjobs` is an alias for the same pages. Static pages and the React portal share one navbar: Courses, Labs, Microjobs, League, Compete, More. Homepage hero and bento now show notes, labs, Microjobs, League, competitions, workshops, and the AI study plan.

`/app/#/viewer` is a full-height study reader with Fullscreen, Normal, Eye Saver, Night Mode, B&W Focus, brightness, contrast, and zoom. League People uses vertical profile cards. Signed-out visitors see avatar, name, and a Sign up free CTA. Direct `/u/handle` pages stay readable. Hard-refresh so `index-DOeJXKd-.js` and `js/main.js?v=nav6` load.

---

## 27. About page recruiter portfolio

Updated 22 December 2026 from `assets/About Me/Master Context - Arup Bhowmik Pritom.md.pdf`. Local until deploy. Nothing was committed.

`/about` and `/about.html` now work as a recruiter portfolio: updated headline, CGPA 3.59, Dean's List, Nobel Learning and BIKS roles, ScholarHub AI, Artikua, TubeDesk, home-lab, education, and contact. Private details from the master file stay off the page: home address, student ID, blood group, and phone number. Mentor bio in `server/routes/mentor.js` uses the same public facts. `Resume.pdf` was updated on 22 December 2026 to the same public facts, including CGPA 3.59. The downloadable CV still lists the professional phone number, matching the previous resume.
