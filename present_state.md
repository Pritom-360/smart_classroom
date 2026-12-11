# Present state

Last updated: 11 December 2026

**NoteLab** (formerly shown as Catalyst Smart Classroom / Smart Classroom) is the public brand for this free study hub at `https://www.catalyst-smart-classroom.me/`. It serves Bangladesh students with university notes, admission prep, browser labs, tools, and competitions.

See `brand.md` for the naming decision.

## What a visitor can do

- Switch **Candidate** (admission) or **Student** (university) in the header (`localStorage.userRole`).
- Switch light / dark theme (`localStorage.theme`).
- Open **Courses**, search by code, open a course, then open notes or files (Appwrite-backed with JSON fallback).
- Open materials in the portal sandbox (`/app/#/viewer`) when logged in / linked from course pages.
- Open **Labs** (simulators), **Compete** (`/app/#/compete`), and **Tools**.
- Sign in at `/app/` for library saves, contributions, competition badges, and (admins) CMS + mail.

## Backend

- **Appwrite** (SG cloud): Auth, database `notelab`, storage bucket `course-files`.
- **Resend** via Vercel API routes: `/api/mail-otp`, `/api/mail-send`, `/api/mail-digest`, `/api/reset-password`.
- Competition + portal React app builds to `/app/` (`competition-app`, Vite `base: '/app/'`).
- Legacy `/competition/*` redirects to `/app/#/compete/`.

## Visual system

Cool mint-white surfaces, teal primary (`#0F766E`), orange action for competitions. Outfit + Instrument Sans + Noto Sans Bengali. Homepage uses a responsive bento grid.

## SEO focus

Titles and copy target intent queries: university notes Bangladesh, physics simulator, student competition, CSE103 / EWU notes. Schema keeps Smart Classroom and Catalyst Smart Classroom as alternate names.

## Ops notes

- Source JSON under `data/` is backed up in `backups/`; keep until Appwrite cutover is verified.
- Secrets live in Vercel / local `.env` only — see `.env.example`. Rotate keys that were shared in chat.
- Set an admin profile `role` to `admin` in Appwrite for CMS access.
