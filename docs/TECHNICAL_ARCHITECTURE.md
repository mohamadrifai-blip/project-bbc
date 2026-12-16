# Technical Architecture

| | |
|---|---|
| Status | Draft **[Recommendation]**. No code, dependency installs or infrastructure have been created. |
| Inputs | PRD §9, §11, `DATABASE_SCHEMA.md`, `RLS_PERMISSION_MATRIX.md` |
| Guiding rule | The simplest reliable architecture for 5–15 internal users, maintained by a small team. One deployable app and one database. No microservices, queues or extra services. |

## 1. Stack review

| Layer | PRD choice | Verdict | Notes |
|---|---|---|---|
| Framework | Next.js App Router | ✔ Keep | Server Components for reads, Server Actions for mutations |
| Language | TypeScript | ✔ Keep | `strict: true`. Database types generated from the schema. |
| UI | Tailwind + shadcn/ui | ✔ Keep | shadcn components are copied into the repository, so they are not a runtime dependency to manage |
| Database | Supabase PostgreSQL | ✔ Keep | Business invariants live here (functions, constraints) |
| Auth | Supabase Auth | ✔ Keep | Invite-only. SSO optional (D-34). |
| Authorization | RBAC + RLS | ✔ Keep | Fixed roles. Helper functions. See `RLS_PERMISSION_MATRIX.md`. |
| Storage | Supabase Storage, private | ✔ Keep | One private bucket, `documents` |
| Forms | React Hook Form + Zod | ✔ Keep | Zod schemas are shared by client and server |
| Tables | TanStack Table | ✔ Keep | Headless, with server-side pagination, sorting and filtering |
| Charts | Recharts | ✔ Keep, from M7 | Not needed before the reports milestone |
| Dates | date-fns | ✔ Keep | Add `@date-fns/tz` (or `date-fns-tz`) only if the business time zone needs explicit conversion in TypeScript. Prefer computing "today in Asia/Jakarta" in SQL. |
| Testing | Vitest/Jest + Playwright | ✔ **Vitest** + Playwright + **pgTAP** | pgTAP ships with the Supabase CLI (`supabase test db`); it is not an npm dependency. RLS and DB-function tests belong in SQL. |
| Deployment | Vercel or company hosting | **Prototype:** local Next.js + Supabase **Free** project (D-43 confirmed). **Production:** decided before M8 (recommended Supabase Pro + Vercel Pro) | Region near the users: Supabase `ap-southeast-1`. Free-plan limits: `OPEN_DECISIONS.md` §0.2. |
| Scheduled jobs | Not specified | **pg_cron** (a Supabase extension) | Daily notifications. No external scheduler. |
| Export | CSV / XLSX / PDF | **CSV + print CSS** for MVP (D-46) | No XLSX or PDF library until required |
| Email | Not in MVP | Defer (D-30) | Supabase Auth's own email is used for invites only. Configure company SMTP for deliverability. |

**Not recommended:**

- ORMs (Prisma, Drizzle): they would bypass or duplicate RLS and PostgreSQL functions.
- tRPC or a separate API server
- Redis or other caches
- Message queues
- State-management libraries: server state comes from Server Components, plus URL params for filters.
- Edge Functions: not needed while pg_cron and Server Actions cover the jobs.

#> **Implementation notes (Milestone 1, 16 Dec 2026)**
> - Next.js 16 calls middleware **proxy** (`src/proxy.ts`).
> - `cacheComponents` is **off**: every page is per-user and permission-checked on each request, so prerendering gains nothing and would force every session read behind Suspense.
> - The service-role client (`src/lib/supabase/admin.ts`) is importable only from user administration; ESLint enforces it.

## 1.1 Expected dependency list (to be installed in M1, after approval)

`next`, `react`, `react-dom`, `typescript`, `tailwindcss`, shadcn/ui (and its Radix peers), `@supabase/supabase-js`, `@supabase/ssr`, `zod`, `react-hook-form`, `@hookform/resolvers`, `@tanstack/react-table`, `date-fns`, `server-only`.

Dev dependencies: `vitest`, `@playwright/test`, `eslint` / `eslint-config-next`, `prettier`, the `supabase` CLI.

Later: `recharts` (M7). No other dependencies without a recorded reason.

## 2. Application architecture

```mermaid
flowchart LR
  B[Browser] -->|HTTPS, auth cookies| N[Next.js on Vercel]
  subgraph N2[Next.js app]
    MW[proxy.ts: refresh session, redirect unauthenticated]
    SC[Server Components: reads]
    SA[Server Actions: mutations]
    RH[Route Handlers: auth callback, CSV export]
  end
  N --- N2
  SC & SA & RH -->|user JWT, anon key| PG[(Supabase Postgres: RLS, functions, views)]
  SA -->|signed upload URL| ST[(Supabase Storage: private bucket)]
  B -->|direct upload/download via signed URL| ST
  SA -.->|service role: invite user only| AUTH[Supabase Auth admin]
  CRON[pg_cron daily] --> PG
```

- **Modular monolith.** Feature folders own their queries, actions, schemas and components.
- **The database owns invariants.** TypeScript does not re-implement approval, balance or stock rules. It calls the function and maps the error.
- **Reads:** Server Components call typed query functions using the **user-scoped** server client. No client-side Supabase queries for business data.
- **Writes:** Server Actions validate with Zod, check the role (for a fast error), then:
  - call `rpc()` for any workflow or multi-table operation, or
  - do a direct insert or update for simple CRUD under RLS.
  - Then `revalidatePath`.
- **Client components** only for interactivity: forms, tables, drawers.

## 3. Folder structure

The structure is aligned to the IA (`IMPROVED_IA.md`). It consolidates the PRD's 20 feature folders into 15.

```text
src/
  app/
    (auth)/
      login/page.tsx
      auth/confirm/route.ts          # invite / magic-link / SSO callback
    (app)/
      layout.tsx                     # loads current user + roles; app shell
      page.tsx                       # Home ("My work")
      management/page.tsx
      approvals/page.tsx
      projects/[id]/...
      sourcing/requirements/[id]/... # tabs as nested routes or search param
      sourcing/rfqs/ ...
      sourcing/quotations/ ...
      purchasing/purchase-requests/[id]/...
      purchasing/purchase-orders/[id]/...
      finance/invoices/ ... finance/payments/ ...
      logistics/shipments/ ... logistics/receiving/ ...
      inventory/stock/ ... inventory/movements/ ... inventory/products/ ... inventory/locations/ ...
      assets/ ... licenses/ ...
      vendors/[id]/...
      activities/ ... action-items/ ...
      reports/[report]/page.tsx
      reports/[report]/export/route.ts   # CSV
      settings/users/ ... settings/master-data/ ... settings/audit/ ...
    error.tsx, not-found.tsx
  components/
    ui/            # shadcn (generated)
    layout/        # app shell, sidebar, page header, breadcrumbs, trace bar
    data-table/    # TanStack wrapper, filter bar, pagination, column toggle
    shared/        # status badge, money, date, file uploader, audit history, approval panel, empty/error states
  features/
    auth/          # session helpers, requireUser, requireRole
    admin/         # users, roles, master lists, audit
    projects/
    vendors/
    catalog/       # products, categories, units, locations
    requirements/  # requirements, RFQs, quotations, comparison, technical reviews
    purchasing/    # purchase requests, approvals, purchase orders
    finance/       # invoices, payments
    logistics/     # shipments, receiving
    inventory/     # stock, movements
    assets/
    licenses/
    coordination/  # activities, action items
    documents/     # upload/download, versioning
    reports/       # report queries, CSV builders, dashboard queries
    # each feature: queries.ts (server-only), actions.ts ('use server'), schemas.ts (Zod), components/, types.ts
  lib/
    supabase/
      server.ts    # createServerClient (cookies) — user scoped
      browser.ts   # createBrowserClient — used only for auth UI and Storage signed-URL uploads
      admin.ts     # service-role client — import 'server-only'; used by admin invite + nothing else
    auth/          # getCurrentUser (cached per request), role helpers mirroring SQL helpers
    errors/        # DB error → ActionResult mapping
    money/         # decimal-string formatting; no float arithmetic
    dates/         # business-timezone formatting
  types/
    database.ts    # generated: supabase gen types typescript
proxy.ts                      (Next 16 name for middleware)
supabase/
  config.toml
  migrations/      # timestamped SQL, forward-only
  seed.sql         # synthetic data only
  tests/           # pgTAP: rls/, functions/, constraints/
tests/
  unit/            # Vitest
  integration/     # Vitest against local Supabase, per-role JWTs
  e2e/             # Playwright
docs/
```

Rules:

- `queries.ts` and `admin.ts` start with `import 'server-only'`, so they cannot be bundled into client code.
- A feature does not import another feature's internals. Shared pieces go to `components/shared` or `lib`.
- There is no `services/` or `repositories/` abstraction layer. Query functions *are* the data-access layer.

## 4. Supabase client separation

| Client | Where | Key | Used for |
|---|---|---|---|
| Server client (`@supabase/ssr`) | Server Components, Server Actions, Route Handlers | anon key + user session cookie | **All** business reads and writes. RLS applies. `auth.uid()` is set for audit. |
| Browser client | Client components | anon key + session | Auth UI (sign-in, MFA enrolment) and uploading to a **signed upload URL**. No business queries. |
| Admin client | `lib/supabase/admin.ts` (server-only) | service role | `auth.admin.inviteUserByEmail`, banning or unbanning users on deactivation. Nothing else. |

`SUPABASE_SERVICE_ROLE_KEY` is never prefixed `NEXT_PUBLIC_`, and never imported outside `admin.ts`. A lint rule (`no-restricted-imports`) enforces this.

## 5. Authentication and session management

```mermaid
sequenceDiagram
  participant A as Admin
  participant App as Next.js
  participant SA as Supabase Auth
  participant U as New user
  A->>App: Settings > Users > Invite (email, roles)
  App->>App: requireRole(admin)
  App->>SA: admin.inviteUserByEmail (service role)
  SA-->>U: invite email
  Note over SA: trigger on auth.users creates profiles row
  App->>App: insert user_roles (user client, RLS: admin)
  U->>App: /auth/confirm?token_hash=...
  App->>SA: verifyOtp → session cookies
  U->>App: set password (email + password; MFA only if Q-2 adopts it)
  U->>App: any page
  App->>App: proxy refreshes session cookies
  App->>SA: auth.getUser() / getClaims() (verified)
  App->>App: load profile + roles (cached per request), redirect if inactive
```

- **Public sign-up is disabled** in Supabase Auth settings.
- Server code trusts only `getUser()` or `getClaims()`, which verify the token. It never trusts `getSession()` alone.
- Roles are read from `user_roles` per request (React `cache()`), **not** from JWT custom claims. This allows immediate revocation and keeps one source of truth. The cost is one indexed query per request, which is negligible at this scale.
- **Sign-in (D-34 confirmed):** invite-only; email and password [Assumption: no SSO requested].
- **MFA (open, Q-2):** not enforced in the prototype. If adopted for production: Admins (and Procurement, who record approvals) must have AAL2, the `(app)` layout redirects them to enrolment, and `record_signed_po` plus role-management functions check `auth.jwt()->>'aal' = 'aal2'`.
- **Invite emails on the Free plan:** the built-in sender is rate-limited. Configure custom SMTP, or create prototype users from the Supabase dashboard.
- Sign-out clears cookies.
- **Deactivation:**
  1. `profiles.is_active = false`. RLS helpers deny immediately.
  2. The auth user is banned, which blocks token refresh.
  3. The access token expires within the JWT lifetime (keep the default 1 hour or shorter).
- Session lifetime: Supabase defaults. An inactivity timeout is optional (not required by the PRD).

## 6. Server-side authorization pattern

Every Server Action follows the same shape:

1. `const user = await requireUser()` (redirects or throws if not signed in or inactive)
2. `requireRole(user, ['procurement'])` (a mirror of the SQL rule, for a fast and clear message)
3. `const input = schema.safeParse(formData)`. On failure, return field errors.
4. Call `supabase.rpc('submit_purchase_request', …)` or perform the insert or update.
5. Map a DB error to an `ActionResult`, then `revalidatePath`.

The database repeats the authorization in RLS or the function. If steps 1–2 are wrong, the database still refuses.

Navigation and menu visibility use the same role helpers. A role-to-module map in `lib/auth/permissions.ts` mirrors §3 of the RLS matrix. It is checked by a unit test against a fixture of the matrix, so drift is caught.

## 7. Database access patterns

| Pattern | Approach |
|---|---|
| Lists | Server-side `range()` pagination, `order()`, filters from URL search params, `count: 'exact'` only where the total is shown. Default page size 25–50. |
| Detail pages | One query per tab, loaded when the tab renders (parallel routes or a search-param tab) |
| Totals, balances, progress | Read from views (`purchase_order_totals`, `invoice_balances`, `po_line_progress`, …). Never summed in TypeScript. |
| Money in TypeScript | Kept as **decimal strings** from PostgREST and formatted with `Intl.NumberFormat`. Inputs are validated as decimal strings by Zod and passed to SQL as strings. No float arithmetic on money. |
| Multi-table writes | Always an RPC. No sequences of client-side inserts. |
| Optimistic concurrency | Edit forms carry `updated_at`. The update includes `.eq('updated_at', loaded)`. Zero rows updated means "changed by someone else, reload" (BR-71). |
| Reports | Views or SQL functions return aggregated rows grouped by currency. CSV export streams the same query from a Route Handler using the user client. |
| Generated types | `supabase gen types typescript --local > src/types/database.ts` after every migration. CI fails if the file is stale. |

## 8. Database migration strategy

- **Supabase CLI** migrations in `supabase/migrations/`: timestamped, forward-only SQL, reviewed in pull requests.
- **Local:** `supabase start` (Docker). `supabase db reset` rebuilds from migrations and `seed.sql` every time, which proves migrations replay cleanly.
- **Order inside each milestone:**
  1. Tables and constraints
  2. Functions and triggers
  3. RLS policies and grants
  4. pgTAP tests in the same pull request
- **Expand, migrate, contract** for changes once production holds data:
  1. Add new structures.
  2. Backfill.
  3. Deploy app code that uses them.
  4. Remove the old structures in a later release.
  - No destructive change is combined with its replacement.
- **Promotion:**
  - Merge to `main` applies migrations to **staging** (`supabase db push` in CI).
  - A tagged release with manual approval applies migrations to **production**.
  - App deploys after migrations.
- **Rollback:** forward-fix migrations. Production restore from backup is the last resort, and the restore procedure is tested (M8).
- **Seeds:** `seed.sql` contains synthetic roles, users and master data only. Production gets reference data (roles, currencies, units, document types) through migrations, not seeds.

## 9. File storage

- One **private** bucket, `documents`:
  - `file_size_limit` = 25 MB [Recommendation]
  - `allowed_mime_types` = pdf, png, jpeg, webp, xlsx, xls, docx, doc, csv, txt, msg, eml [Recommendation; confirm with sample documents]
- **Object key:** `{document_id}/{sanitized_file_name}`. Authorization comes from the `documents` row (`RLS_PERMISSION_MATRIX.md` §8.3), not from the path. This replaces the PRD's folder-per-module layout, which would carry no authorization meaning.
- **Upload flow:**
  1. The Server Action validates the parent write permission, type and size.
  2. It inserts a `documents` row (`pending_upload`).
  3. It returns `createSignedUploadUrl`.
  4. The browser uploads directly to Storage. This avoids the Server Action body-size limit.
  5. A finalize action marks the row `active`.
  6. A daily job lists `pending_upload` rows older than 24 hours for cleanup.
- **Download:** a Server Action calls `createSignedUrl(path, 60)` with the **user** client. Storage RLS decides access. Short expiry.
- **Versioning:** a new upload with `supersedes_document_id`. The old file remains. Withdraw instead of delete.
- **Out of scope:** virus scanning (PRD lists no such requirement). Noted as a residual risk for externally sourced files.

## 10. Error handling

| Layer | Handling |
|---|---|
| Database | Business-rule violations use `RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = '<CODE>', DETAIL = '<human text>'`, with stable codes such as `PR_NOT_APPROVED`, `SELF_APPROVAL`, `OVERPAYMENT`, `INSUFFICIENT_STOCK`, `OVER_RECEIPT`, `DUPLICATE_INVOICE`. Constraint violations (23505, 23514, 23503) are mapped by constraint name. |
| Server Actions | Return `{ ok: true, data } \| { ok: false, code, message, fieldErrors? }`. They never throw for expected failures. Unexpected errors are logged server-side with a request ID and returned as a generic message. |
| UI | Inline field errors (React Hook Form). Toast for action results. `error.tsx` boundaries per route segment. `not-found.tsx` for missing or forbidden records (no existence leak). User input is preserved on failure. |
| Logging | Vercel function logs, plus Supabase logs for MVP. An error-tracking service (e.g. Sentry) is optional later. Not required by the PRD. |

## 11. Form validation

- One Zod schema per form in `features/<x>/schemas.ts`. It is used by React Hook Form on the client and **re-run** in the Server Action.
- The server is authoritative. Database constraints are the final guard.
- Totals are **displayed** live on the client for convenience but **computed** by the database (generated columns and views). The PRD requires "calculate totals on the server".
- Currency and quantity fields are never silently changed. Copying lines from a quotation shows a review step.

## 12. Testing strategy

PRD §11 is folded in here, at the request of PRD §14.

| Level | Tool | Scope | When |
|---|---|---|---|
| Database | **pgTAP** (`supabase test db`) | Every constraint and invariant in `DATABASE_SCHEMA.md` §8. Every RLS policy per role (`RLS_PERMISSION_MATRIX.md` §9). Every workflow function's happy path and refusals, including concurrency (two sessions). Tracking views' column lists. | Each pull request touching `supabase/` |
| Unit | **Vitest** | Zod schemas, money and date formatting, error mapping, the permission map against a matrix fixture, status-label mapping | Each pull request |
| Integration | **Vitest** against local Supabase | Per-role JWTs calling PostgREST and RPC directly: allowed and denied operations, signed URL access per document class, CSV export content per role | Each pull request (CI starts local Supabase) |
| End-to-end | **Playwright** | The PRD §11.4 scenario (two switches → three quotes → review → approval → PO → invoice and partial payment → shipment → receipt → stock → assets → report). Role smoke tests (each role signs in and sees its Home). | Pull requests to `main` and nightly |
| Reconciliation | SQL tests | Stock balances = Σ movements. Report totals = Σ detail rows per currency. Invoice outstanding = payable − Σ posted payments. | Each pull request + a scheduled check in production (read-only query) |
| Manual | UAT checklist | M8 | M8 |

CI (GitHub Actions): lint → typecheck → unit → `supabase start` → `db reset` → pgTAP → integration → build → Playwright (on `main`).

## 13. Deployment architecture

| Environment | App | Database | Data |
|---|---|---|---|
| Local | `next dev` | Supabase CLI (Docker) | `seed.sql` (synthetic) |
| Prototype (now) | Local `next dev`, optionally shared via a host chosen in Q-3 | One Supabase **Free** project (`ap-southeast-1`) | **Synthetic only**: no backups, pauses when idle |
| Staging (before M8) | Vercel preview or staging project | Supabase project **staging** | Synthetic plus anonymized UAT data |
| Production (before M8) | Vercel production (Pro team; Hobby forbids commercial use) | Supabase project **production** (paid plan with backups) | Real data |

- Company-owned Vercel team, Supabase organization and GitHub repository (PRD §9.3).
- Environment variables (PRD §9.4):
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY` (or the newer publishable key)
  - `SUPABASE_SERVICE_ROLE_KEY` (or the newer secret key), server-only
  - `NEXT_PUBLIC_APP_URL`
  - `.env.example` is committed. `.env.local` is git-ignored.
- **Backups:**
  - Production needs a paid Supabase plan with daily backups (the Free plan has none). Point-in-time recovery is an optional add-on.
  - Storage objects are **not** included in database backups. Schedule a periodic copy of the bucket (for example a weekly script run by an operator) and document it.
  - A restore drill is part of M8.
- Auth redirect URLs are configured per environment. Production SMTP is configured for invite emails.
- No custom servers, containers or infrastructure-as-code needed at this scale.

## 14. Security checklist (from PRD §9.3, with mechanisms)

| PRD requirement | Mechanism |
|---|---|
| No service-role key in the browser | `server-only` module + lint rule + no `NEXT_PUBLIC_` prefix |
| Server-side authorization | §6 pattern + RLS + functions |
| RLS on every table | A CI check query fails if any `public` table has `relrowsecurity = false` |
| Private storage, signed URLs | §9 |
| Restrict credentials and sensitive documents | Credentials in Supabase Vault with an audited reveal function (D-23). Access classes. |
| File type and size validation | Bucket configuration + Zod + `documents` CHECK |
| Log important changes | Audit trigger on all business tables, plus explicit domain events in functions (approval, payment, void, adjustment) |
| Secrets in env vars | Vercel and Supabase environment settings. `.env.example` without values. |
| Separate environments | §13 |
| Backups and tested restore | §13, M8 |
| No production data in seeds | `seed.sql` is synthetic. A review checklist item. |
| Extra (recommended) | MFA for Admin and Approver (open, Q-2). Security-definer functions with a fixed `search_path`. Supabase security advisor run before each release. |
