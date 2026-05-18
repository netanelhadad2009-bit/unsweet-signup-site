# Unsweet Creators — signup site

Next.js 16 App Router landing page for the Unsweet creator program. Form submissions write directly to Supabase. No third-party form services.

## Stack

- Next.js 16, App Router, Node.js runtime
- Tailwind v4
- Supabase Postgres (via `@supabase/supabase-js` with the service-role key on the server)
- Zod for input validation

## Local dev

```bash
npm install
cp .env.example .env.local
# Fill SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
npm run dev
# → http://localhost:3000/apply
```

## Supabase setup (one-time)

1. Create a project at https://supabase.com.
2. Open **SQL Editor** → paste the SQL block from the project root's `/legal/`... actually paste from the spec; it lives in this README's first deploy. The schema creates two tables (`applicants`, `unsubscribes`) and enables RLS with no policies, so only the service-role key can access them.
3. Go to **Project Settings → API**:
   - Copy **Project URL** → `SUPABASE_URL`
   - Copy **Service role / secret** key → `SUPABASE_SERVICE_ROLE_KEY`

## Architecture notes

- `/apply` — server-rendered Tailwind page, renders `<ApplyForm/>` client component for interactivity.
- `/api/apply` — Node.js route handler. Zod validates, honeypot silently drops bots, then **upserts** the row into `public.applicants` keyed on `email`. If the email is already in `unsubscribes`, the route returns a fake 200 without inserting (CAN-SPAM honoring — never re-engage someone who opted out).
- `/api/unsubscribe` — handles `GET ?e=<base64-email>` (link click) and `POST` (RFC 8058 one-click). Both upsert into `public.unsubscribes` keyed on `email`.
- `lib/supabase.ts` — cached admin client. Service-role only. Never imported from a client component.

## Why the service-role key (and why it's safe here)

- The service-role key bypasses Row-Level Security. We use it because route handlers run on the server and need full read/write access.
- It's kept server-only: no `NEXT_PUBLIC_` prefix, never sent to the browser bundle.
- The `lib/supabase.ts` module is only ever imported from `route.ts` files, never from a `'use client'` component, so it can't accidentally end up in the client bundle.
- If you want a tighter security posture, swap the routes to use the `anon` key with carefully written RLS policies (`insert` policies only, no `select`). Service-role-from-server is the more common pattern for low-volume admin forms.

## Deploy to Vercel

```bash
vercel login                                  # one-time, opens a browser
vercel link --yes                             # creates project on first run

# Add Supabase env vars to all three Vercel environments
echo "https://YOUR-PROJECT.supabase.co" | vercel env add SUPABASE_URL production preview development
echo "YOUR-SERVICE-ROLE-KEY"            | vercel env add SUPABASE_SERVICE_ROLE_KEY production preview development

vercel deploy --prod
```

The deploy URL is what goes into `outreach/.env` as `SIGNUP_URL` (append `/apply`) and `UNSUBSCRIBE_BASE_URL` (append `/api/unsubscribe`).

## Anti-spam

- Honeypot field `company` — bots filling all fields get a 200 with no insert.
- Zod rejects malformed handles, non-US state codes, missing age confirmation.
- Database `email unique` constraint means duplicate submissions are upserted (idempotent), not duplicated.
- Add Vercel BotID later if abuse becomes a problem: https://vercel.com/docs/botid

## Reviewing applicants

In Supabase Dashboard → Table Editor → `applicants`:

```sql
-- Pending review queue, newest first
select id, created_at, first_name, last_name, email, tiktok_handle, follower_band, state, device
from public.applicants
where status = 'pending'
order by created_at desc;
```

To approve and assign a promo code:

```sql
update public.applicants
set status = 'approved', promo_code = 'SARAH10', notes = 'Berkeley wellness niche'
where id = 'paste-uuid-here';
```

## Syncing unsubscribes back to outreach

The outreach script's `outreach/suppression.txt` lives on your local machine; unsubscribes land in Supabase. To sync:

```bash
# One-liner: dump current unsubscribes from Supabase to suppression.txt
# (run from outreach/, requires SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY in env)
psql "$SUPABASE_DB_URL" -t -A -c "select email from public.unsubscribes" >> suppression.txt
```

Or just `select email from public.unsubscribes;` in the Supabase SQL Editor, copy the result, paste into `outreach/suppression.txt`.
