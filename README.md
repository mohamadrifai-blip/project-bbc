# Procurement Hub

Internal procurement management system: Next.js (App Router) + Supabase.

- Product requirements: [docs/PRD.md](docs/PRD.md)
- Approved review and design: [docs/](docs/), starting with [docs/OPEN_DECISIONS.md](docs/OPEN_DECISIONS.md) and [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md)

## Requirements

- Node.js 24 or newer
- Docker Desktop (running), for the local Supabase stack

## Local setup

```bash
npm install
npx supabase start          # first run downloads Docker images
cp .env.example .env.local  # then fill the keys printed by: npx supabase status
npm run dev                 # http://localhost:3000
```

### Local test users

`supabase/seed.sql` creates one synthetic user per role, `<role>@example.test` (`admin`, `procurement`, `rnd`, `developer`, `project`, `shipping`, `warehouse`, `approver`), all with the local-only password `LocalDev-Only-1`. They exist only in the local database.

Invitation and password emails are caught by the local mail viewer at http://127.0.0.1:55324.

This project's local Supabase uses ports **55320–55329** (API 55321, database 55322, Studio 55323, mail 55324), so it can run beside other local Supabase projects that use the default 543xx ports.

## Hosted Supabase (prototype)

The prototype project is `lysnvrwmixjdbhhuwsll` (Free plan: synthetic data only, no backups). Link it once with your own Supabase account:

```bash
npx supabase login
npx supabase link --project-ref lysnvrwmixjdbhhuwsll
```

In the dashboard, under **Authentication → Sign In / Providers**, turn off **Allow new users to sign up** (invite-only). Copy the project URL and anon key into `.env.local` only when you want to run the app against the hosted project.

Applying migrations and settings to the hosted project: [docs/RELEASE.md](docs/RELEASE.md).

## Checks

| Command | What it runs |
|---|---|
| `npm run lint` | ESLint |
| `npm run typecheck` | Next.js route types + `tsc` |
| `npm test` | Vitest unit and integration tests (`tests/unit`, `tests/integration`) |
| `npm run test:db` | pgTAP database tests (`supabase/tests`); local Supabase must be running |
| `npm run test:e2e` | Playwright (`tests/e2e`); builds and starts the app on port 3100 |
| `npm run db:reset` | Rebuild the local database from migrations and `supabase/seed.sql` |

CI runs all of these on every pull request (`.github/workflows/ci.yml`).

## Rules

- Never commit `.env.local` or any real key. `SUPABASE_SERVICE_ROLE_KEY` is server-only.
- `supabase/seed.sql` holds synthetic data only.
- Every schema change is a migration in `supabase/migrations/` with pgTAP tests in the same change.
