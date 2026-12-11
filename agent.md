# Agent guide

Read `present_state.md`, `architecture.md`, and `brand.md` before editing.

## Brand

- Public product name: **NoteLab**
- Logo markup: `Note<em>Lab</em>` with class `logo-mark`
- Keep **Smart Classroom** and **Catalyst Smart Classroom** in schema `alternateName`, copyright lines, and historical SEO mentions
- Do not put "Catalyst Smart Classroom" in the header wordmark

## How to work here

- Static HTML + shared `css/style.css` + `js/main.js`. Do not framework the static site.
- Header links live in `renderSiteNav` in `js/main.js`; keep HTML fallback nav in sync. Compete → `app/#/compete`.
- Course/software public reads go through `js/appwrite-data.js` with JSON fallback under `data/`.
- Portal lives in `competition-app/` and builds to `app/` (`npm run build` in that folder). Do not revive Supabase or EmailJS.
- Server mail/OTP uses Vercel `api/` + Resend; never put `RESEND_API_KEY` or `APPWRITE_API_KEY` in Vite client env.
- Candidate / Student roles stay as `userRole` values `candidate` and `student`.
- Keep UI short: Courses, Labs, Compete, Tools. Avoid directory / ledger / open-library wording.
- Colors: teal primary, orange action, cool mint body. Avoid cream + terracotta + purple tropes.
- Phone-first: test at ~390px, tablet ~768px, desktop ~1280px.

## SEO rules

- Page titles should name the intent + NoteLab (example: `Physics & STEM Simulators Free | NoteLab Labs`).
- Put natural keyword sentences in a `.seo-block` on hub pages (Courses, Labs, Compete, Home).
- Prefer course codes in visible text (CSE103, PHY109).
- Update `sitemap.xml` `lastmod` when shipping indexable page changes.

## Checks

1. Serve over HTTP (not `file://`).
2. Home shows NoteLab brand, bento tiles, and Join competition CTA.
3. Courses search `CSE103` links to the course page (Appwrite or JSON).
4. Labs and Compete titles mention simulators / competition for SEO.
5. Header still collapses cleanly under 1080px.
6. Portal build: `cd competition-app && npm run build` → `app/` loads at `/app/`.
7. OTP / admin mail require Vercel env from `.env.example`.
