# Release procedure

Going live with real data: see `docs/GO_LIVE.md` (checklist, security review, backup drill) and `docs/IMPORT.md` (data import).

Order: **database first, then the app.** Migrations are written to be applied before the code that uses them.

## Hosted Supabase project (prototype: `lysnvrwmixjdbhhuwsll`)

Once per project, in the Supabase dashboard:

| Setting | Where | Value |
|---|---|---|
| Public sign-up | Authentication → Sign In / Providers | **Allow new users to sign up: off** (invite-only, D-34) |
| Site URL | Authentication → URL Configuration | The app's URL, e.g. `https://<app host>` |
| Redirect URLs | Authentication → URL Configuration | `https://<app host>/auth/confirm` |
| Invite email | Authentication → Emails → Invite user | Body from `supabase/templates/invite.html` |
| Reset password email | Authentication → Emails → Reset password | Body from `supabase/templates/recovery.html` |
| SMTP | Authentication → Emails → SMTP settings | A real mail sender. The built-in sender is rate-limited and for testing only. |

Each release:

1. Check locally: `npm run lint && npm run typecheck && npm test && npm run test:db && npm run test:e2e`.
2. See what will be applied: `npx supabase db push --dry-run`.
3. Apply: `npx supabase db push`. **Never** run `supabase/seed.sql` against a hosted project.
4. Deploy the app with these environment variables: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (server-only), `NEXT_PUBLIC_APP_URL`.

## First admin

The hosted project starts with no users. Create the first admin once:

1. Dashboard → Authentication → Users → **Invite user** with the admin's email.
2. SQL editor:
   ```sql
   insert into public.user_roles (user_id, role_code)
   select id, 'admin' from public.profiles where email = '<admin email>';
   ```
3. The admin accepts the invitation, sets a password, and invites everyone else from **Settings → Users & roles**.

## Free plan limits (prototype)

No backups, the project pauses after a week without activity, synthetic data only (`OPEN_DECISIONS.md` §0.2).
