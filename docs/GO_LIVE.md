# Go-live (M8)

Production is a separate Supabase project and app deployment (D-43). Every step that touches a hosted project needs the go-ahead of the project owner. The prototype project (`lysnvrwmixjdbhhuwsll`, Free plan) stays synthetic-only and is not promoted.

## 1. Prerequisites

| Item | Done |
|---|---|
| Hosting decided and paid: Supabase Pro (daily backups, no pausing) for staging and production; app host with a company account (D-43) | |
| Two Supabase projects, staging and production, company-owned; region decided | |
| Custom SMTP sender configured on both (invites and password resets). A password reset is sent by an administrator from the Supabase dashboard (Authentication → Users); the app has no self-service reset page | |
| `docs/RELEASE.md` once-per-project settings applied on both | |
| Open decisions answered or accepted: Q-2, Q-3, Q-5, Q-6, Q-7, Q-8, Q-9, and the partly-received PO rule in `docs/IMPORT.md` | |

## 2. Security review

| Check | How | Done |
|---|---|---|
| Automated checks green | `npm run lint && npm run typecheck && npm test && npm run test:db && npm run test:e2e`. `supabase/tests/090_security.test.sql` fails if any table lacks RLS, a view runs with its owner's rights (other than the two tracking views), a definer function has no pinned `search_path`, or anonymous users have any grant | |
| Supabase advisors | Dashboard → Advisors → Security and Performance, on staging. Resolve or record each finding | |
| Service-role key | Used only by `src/lib/supabase/admin.ts` (user invitations; ESLint blocks other imports), `scripts/import.mjs` (developer-run import), and the local integration tests. Set only as a server environment variable of the app, never `NEXT_PUBLIC_`. Rotate it after the import if it was shared for the import | |
| Auth | Sign-up off (invite-only); redirect URLs only the app's domain | |
| Storage | Bucket `documents` private; download only through the app | |
| Role pass | `docs/UAT.md` §2 with no critical defect | |

## 3. Backup and restore drill (on staging)

Run before go-live and record the result. Pro plan daily backups cover the database; Storage files are **not** in them, so the drill copies them separately.

1. Note row counts of key tables (`vendors`, `purchase_orders`, `invoices`, `payments`, `stock_movements`, `assets`, `licenses`, `documents`) and the number of objects in the `documents` bucket.
2. Database: `npx supabase db dump --linked -f backup/schema.sql` and `npx supabase db dump --linked --data-only -f backup/data.sql` (in addition to the dashboard's daily backup).
3. Storage: download every object of `documents` (for example with the Storage API or `rclone` against the S3-compatible endpoint) into `backup/storage/`, keeping paths.
4. Restore into an empty scratch project: apply `schema.sql`, then `data.sql`, then upload the Storage copy to a private `documents` bucket with the same paths.
5. Compare the row counts and object count; open three documents through the app pointed at the scratch project.
6. Record: date, who, duration, result. Delete the scratch project and the local `backup/` copy (it contains real data) after the drill.

Restore from the dashboard (Database → Backups) is the first option in a real incident; the dump and Storage copy are the fallback.

## 4. Cut-over

| # | Step | Owner | Done |
|---|---|---|---|
| 1 | UAT signed off (`docs/UAT.md`) on staging | Procurement, Warehouse, Approver | |
| 2 | Apply migrations to production: `npx supabase db push --dry-run`, then `npx supabase db push` (linked to production). Never `seed.sql` | Developer | |
| 3 | Deploy the app with production environment variables (`docs/RELEASE.md`) | Developer | |
| 4 | First admin; users invited with roles | Admin | |
| 5 | Companies, lists, projects set up | Admin, Procurement | |
| 6 | Stock count on the cut-off date; files cleaned | Warehouse, Procurement | |
| 7 | Import dry run, then `--apply --confirm-host=<production host>` (`docs/IMPORT.md`); keep the reports | Developer | |
| 8 | Spot checks of imported data (`docs/UAT.md` §3) | Warehouse, Procurement | |
| 9 | Training session per role (`docs/USER_GUIDE.md`) | Project lead | |
| 10 | First real transaction end-to-end in production by Procurement | Procurement | |
| 11 | Old process stopped for new purchases | Management | |

## 5. Hypercare (2 weeks)

- One named contact for questions and defects; a daily check of new defects.
- Critical defects (access, data) fixed first; a fix goes through the release procedure.
- Daily: Home queues are being worked; reminders arrive (licenses, invoices due); no stuck receipts awaiting inspection.
- End of week 1 and week 2: review defects and open decisions with Procurement and Warehouse; record what is deferred.
