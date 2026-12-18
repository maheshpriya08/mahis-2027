# Mahi's 2027

A personal, private, all-in-one life planner for **January 1, 2027 – December 31, 2027** built with **Next.js (App Router, TypeScript)**, **Tailwind CSS**, and **Supabase (PostgreSQL, Auth, Realtime, Row Level Security)**.

## Features Implemented

- **My Day Dashboard**: Personalized IST greeting, motivational quote spotlight, today's priorities, tasks, habits, upcoming events, 2027 goal progress, countdowns, monthly productivity score, Quick Add modal, and persistent drag/resize/add/remove widget customization.
- **Calendar (Asia/Kolkata, UTC+05:30)**: Daily, Weekly, Monthly, and Yearly 2027 views with event CRUD, categories, reminders, and integrated task visibility (no recurring rules, no expense integration).
- **Daily, Monthly & Yearly 2027 Planning**: Daily priorities, tasks, time-blocks, routines, monthly goals, task allocation, monthly review & productivity score, quarterly milestones, and end-of-2027 archiving.
- **Habit Tracker**: Custom habits & categories, daily check-ins, current & longest streaks, completion %, weekly/monthly Recharts reports, and visual habit calendars.
- **Personal Workspaces**: Personal, PhD & Research, Study & Learning, Finance (user-defined categories & custom fields), Health & Fitness (steps, water, sleep, exercise + charts), Daily Journal (dated text-only), Self-Development (custom categories, goals, trackers), and Daily Routine Planner.
- **Creative & Personal Modules**: Multi-channel Content Creation CMS (pipeline, content calendar, manual analytics), Reading Tracker (books, articles, papers, 2027 goals, ratings), Vision Board (with Google Drive file linking), Bucket List, and Motivational Quotes.
- **Customization & Search**: Editable/creatable workspaces, custom sections, custom categories & fields, global & module search (`⌘K`), Pastel Pink Light & Dark themes with persistence, in-app & browser notifications, and online-only PWA installability.

---

## Setup & Configuration

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env.local` and fill in your real project credentials:

```bash
cp .env.example .env.local
```

Required variables:

- `NEXT_PUBLIC_SUPABASE_URL` — Your Supabase Project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Your Supabase `anon` public key
- `GOOGLE_CLIENT_ID` — Google Cloud OAuth 2.0 Web Client ID (for Google Sign-In & Drive)
- `GOOGLE_CLIENT_SECRET` — Google Cloud OAuth 2.0 Web Client Secret
- `NEXT_PUBLIC_GOOGLE_CLIENT_ID` — Same Google Client ID
- `NEXT_PUBLIC_GOOGLE_API_KEY` — Optional Google API Key
- `NEXT_PUBLIC_APP_URL` — `http://localhost:3000` locally, or your production URL
- `DRIVE_TOKEN_ENCRYPTION_KEY` — Generate with `openssl rand -hex 32`

### 3. Apply Database Migration & RLS Policies

Run `supabase/migrations/20261217000001_initial_schema.sql` in your Supabase **SQL Editor** or via the Supabase CLI:

```bash
supabase link --project-ref <your-project-ref>
supabase db push
```

In your Supabase Dashboard under **Authentication → Providers**, enable:
- **Email** (Email & Password)
- **Google** (add your Google OAuth Client ID & Secret and authorize `https://<your-project-ref>.supabase.co/auth/v1/callback`)

In Google Cloud Console, enable **Google Drive API** and add `http://localhost:3000/api/google-drive/callback` (plus your production callback URL) to your OAuth Authorized Redirect URIs.

### 4. Run Locally & Verify

```bash
npm test
npm run typecheck
npm run build
npm run dev
```

### 5. Deploy (Vercel)

1. Push the repository to GitHub or run `vercel`.
2. Add all `.env.local` environment variables in Vercel Project Settings (setting `NEXT_PUBLIC_APP_URL` to your production domain).
3. Update Google Cloud OAuth & Supabase Auth Redirect URLs to include your production domain.
