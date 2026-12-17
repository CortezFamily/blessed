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

Until both Actions secrets are configured, the published page displays the backend setup screen and does not offer sign-in.

## Run locally

```sh
npm install
npm run build
npm run preview -- --host 0.0.0.0 --port 5175
```

Vite's dev server currently has a path issue with this project's required `#blessed` directory name, so use the production preview command above for local testing. The preview serves the generated `dist` build.

Email addresses remain in Supabase Auth. Profile fields, follows, posts, likes, comments, and bookmarks use separate database tables; the migration restricts private settings and bookmarks to their owner and applies audience checks to posts. Only the profile's handle, display name, and avatar are readable to signed-in community members.
