# #blessed

A React social webpage with Supabase email authentication and a PostgreSQL data model protected by row-level security.

## Configure Supabase

1. Create a Supabase project.
2. In the Supabase SQL Editor, run `supabase/migrations/202612170001_init.sql`, then `supabase/migrations/202612170002_profile_avatars.sql`.
3. In Supabase Auth settings, enable email/password sign-in and email confirmation, set the minimum password length to at least 12, enable leaked-password protection and rate limits, and set the site's URL plus allowed redirect URLs for your development and production origins. Enable MFA before handling sensitive or monetized accounts.
4. For local builds, copy `.env.example` to `.env.local` and fill in the project URL and publishable (or legacy anon) key from Project Settings > API.
5. Never put the service-role key in this webpage. The public key is safe to use here because table access is constrained by RLS policies.

## Publish

The standalone GitHub repository is named `blessed`; its Pages URL is `https://cortezfamily.github.io/blessed/`.

To enable Supabase authentication on the published site, add repository Actions secrets named `BLESSED_SUPABASE_URL` and `BLESSED_SUPABASE_ANON_KEY` in GitHub Settings > Secrets and variables > Actions. Then configure Supabase Auth's site URL and redirect allowlist to `https://cortezfamily.github.io/blessed/`.

The marketing landing page is published separately at https://cortezfamily.github.io/blessed/welcome/. The main app remains at https://cortezfamily.github.io/blessed/.
Until both Actions secrets are configured, account creation and sign-in on the main app display the backend setup screen.

## Promote #blessed

- Landing page: https://cortezfamily.github.io/blessed/welcome/
- Direct account creation: https://cortezfamily.github.io/blessed/?signup=1
- Tagline: A little more good, every day.
- Short description: A thoughtful social space for the small moments, kind people, and everyday gratitude that make life feel a little brighter.
- Social post: "Life is made of little moments, kind people, and reasons to be grateful. Find a thoughtful place to share what matters to you at #blessed: https://cortezfamily.github.io/blessed/welcome/"

The site invites people to create an account; it does not collect newsletter or marketing-email signups.

## Run locally

```sh
npm install
npm run build
npm run preview -- --host 0.0.0.0 --port 5175
```

Vite's dev server currently has a path issue with this project's required `#blessed` directory name, so use the production preview command above for local testing. The preview serves the generated `dist` build.

Email addresses remain in Supabase Auth. Profile fields, follows, posts, likes, comments, and bookmarks use separate database tables; the migration restricts private settings and bookmarks to their owner and applies audience checks to posts. Only the profile's handle, display name, and avatar are readable to signed-in community members.
