# FIXIT: setup and publishing

Unzip the file. The folders are already in the right places, so there is nothing to paste by hand.

## 1. Install
Install Node.js 22 LTS or newer from nodejs.org. Open a terminal in the `fixit` folder and run:

    npm install

## 2. Supabase (database and login)
1. At supabase.com create a free account and a **New project**. Choose a region near your users (for India, Mumbai).
2. **SQL Editor > New query**: paste all of `supabase/schema.sql` and press **Run**. Run it once, on a new project.
3. **Authentication > Sign In / Providers > Email**: turn **Confirm email** off while testing.
4. Copy the **Project URL** and the **publishable key** (the **Connect** button, or Project Settings > API Keys).
   Never use the secret or service_role key in this app.

## 3. Run it on your computer
Copy `.env.example` to a new file named `.env.local` and put your two values in it. Then:

    npm run dev

Open http://localhost:3000. In Supabase **Authentication > URL Configuration** add the redirect URL
`http://localhost:3000/auth/callback**`.

## 4. Publish free on Vercel
1. Put the project on GitHub. The easiest way is GitHub Desktop: add the `fixit` folder, commit, publish.
   `.env.local` and `node_modules` are left out automatically.
2. At vercel.com sign in with GitHub, choose **Add New > Project** and import the repository.
3. Under **Environment Variables** add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
4. Press **Deploy**.
5. In Supabase **Authentication > URL Configuration**:
   - Site URL: `https://YOUR-NAME.vercel.app`
   - Redirect URLs: add `https://YOUR-NAME.vercel.app/auth/callback**`

Vercel's free Hobby plan is for non-commercial use. Supabase pauses free projects that sit unused.

## 5. Before inviting real users
Supabase's built-in email sender is only for testing and will not reach ordinary users.
Set up **Authentication > Emails > SMTP Settings** with an email provider, then turn **Confirm email** back on.
Password reset emails need this too.

## Where each file lives
| File | What it does |
|---|---|
| `supabase/schema.sql` | Tables, security rules, points, daily limits |
| `app/page.tsx` | Homepage |
| `app/layout.tsx`, `app/globals.css` | Page frame and theme |
| `app/problems/page.tsx` | Browse, search, filter |
| `app/problems/new/page.tsx` | Post a problem |
| `app/problems/[id]/page.tsx` | Problem, solutions, votes, accept |
| `app/problems/[id]/edit/page.tsx` | Edit a problem |
| `app/leaderboard/page.tsx` | Leaderboard |
| `app/u/[username]/page.tsx` | Member profile |
| `app/login`, `app/signup`, `app/forgot-password`, `app/update-password` | Account pages |
| `app/auth/callback/route.ts` | Handles email links |
| `app/actions/` | Server code behind the forms and buttons |
| `components/` | Navbar, menu, footer, cards, forms |
| `lib/`, `proxy.ts` | Supabase connection and login sessions |

## How points work
Post a problem +2. First solution on someone else's problem +10. Each upvote +2. Accepted solution +15.
Limits: 10 problems and 30 solutions per day.

## Profiles and notifications

Run `supabase/premium.sql` once in the Supabase SQL editor **before** deploying this version.

## Messages, weekly competitions, Trusted Helpers and the owner dashboard

1. Run `supabase/community.sql` once in the Supabase SQL editor (after `premium.sql`) **before** deploying this version.
2. No new environment variables. Weekly results close automatically on Monday 00:05 India time.
3. The owner is the profile with `is_owner = true`; it can only be set from the Supabase dashboard.

## Banners, themes, followers, XP, collectibles and privacy

1. Run `supabase/profiles.sql` once in the Supabase SQL editor (after `community.sql`) **before** deploying this version.
2. No new environment variables. Existing members get XP, badges and frames for what they have already done.
3. Then run `supabase/owner-unlock.sql` so the owner account has everything unlocked.
4. Then run `supabase/helper-ring.sql` to add the Glitch Ring for Trusted Helpers and the owner.
5. Then run `supabase/card-frames.sql` to add the slot for profile card frames.
6. Then run `supabase/streaks-chests.sql` for Fix Streaks and Mystery chests.
7. Then run `supabase/bonsai.sql` for the Bonsai decoration (level 10).
8. Special frames (Guardian, Founder's Seal) are granted by the owner under Owner dashboard → Users.

## Community servers (channels, voice, roles, moderation)

1. Run `supabase/servers.sql` once in the Supabase SQL editor (after `bonsai.sql`) **before** deploying this version. It creates the tables, security rules and the `server-assets`, `server-files` and `dm-files` storage buckets.
2. No new environment variables are required. Event reminders use `pg_cron`, which the script schedules itself.
3. **Voice** is real browser-to-browser audio (WebRTC, up to 10 people per channel) using public STUN servers. Some mobile and office networks block direct connections; for those, add a TURN relay from a provider and set `NEXT_PUBLIC_TURN_URL`, `NEXT_PUBLIC_TURN_USERNAME` and `NEXT_PUBLIC_TURN_CREDENTIAL` in Vercel. These values are visible to browsers, so use a restricted or short-lived credential.
4. "Speak in voice" is enforced by listeners' apps (they do not play a member without the permission). "Connect to voice" is enforced by the database.

The community server pages were removed on 2026-12-31. The database tables from `servers.sql` are still in place but unused.
