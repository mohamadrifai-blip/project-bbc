# Technology Development: QA report (Phase 5)

Date: 18 December 2026. Local environment only: local Supabase (Docker), production build of the app on `localhost:3100` for the end-to-end tests, the developer server on `localhost:3000` for browser checks. Nothing was run against the hosted Supabase project, and nothing was deployed.

Every result below was produced by a run during this phase. Where something was not tested, section 6 says so.

## 1. Summary

| Check | Command | Result |
|---|---|---|
| TypeScript | `npx next typegen && npx tsc --noEmit` | No errors |
| Lint | `npm run lint` | 0 errors, 2 warnings (both in files this module does not touch: `docs/design/mockups/app.js`, `src/components/brand-mark.tsx`) |
| Production build | `npm run build` (run on its own, and again by Playwright before each end-to-end run) | Builds; all 12 Development routes compile |
| Unit tests | `npx vitest run` | 11 files, 125 tests pass (17 of them for Development) |
| Database tests | `npx supabase db reset && npx supabase test db` | 16 files, 469 tests pass (111 of them for Development: 63 in `140_development`, 48 in `150_development_security`) |
| End-to-end tests | `npx playwright test` | 31 tests pass (2 of them for Development), on a freshly reset database |

Six defects were found and fixed during this phase (section 4). Two of the six, a missing test and a flaky one, are in the test suite, not the app.

## 2. What was added for this phase

- `supabase/tests/150_development_security.test.sql`, 48 tests. It calls the database directly, as a signed-in user could through the API, past the app's forms. It covers restricted initiatives, the workflow functions, direct writes, files, links to other modules, deactivated users and task assignees.
- A second end-to-end test in `tests/e2e/development.spec.ts`: an initiative's whole lifecycle, as R&D, Procurement, Warehouse and management, through the real UI.

## 3. Coverage against the brief

### 3.1 Functional

| Area | How it was tested | Result |
|---|---|---|
| Initiative creation and editing | e2e: create with and without a vendor; edit the name. DB: number format, template copy, owner required, roles that may create | Pass |
| Development type handling | DB: vendor POC needs a vendor to pass Planning; the template matches the type. e2e: internal and vendor POC initiatives | Pass |
| Milestone tracking | DB: planned end moves only by re-plan with a reason; baseline kept; owner must be active. e2e: an overdue milestone raises an attention item. Browser: replan and slip | Pass |
| Task assignments | DB: team-only creation; an assignee outside Development sees and moves their own task. e2e: R&D assigns a task to Warehouse, who opens it from their action items | Pass (after defect D1) |
| POC session documentation | e2e: plan a session, record results, evaluate. DB: evaluation needs a verdict for each required criterion; evaluated sessions refuse new results; amendments need a reason | Pass |
| Evaluation results | DB: a criterion with results cannot be reworded or made optional, only retired. e2e: a fail needs a note | Pass (after defect D2) |
| Issue tracking | e2e: raise an issue, refuse resolving without a note, resolve. DB: allowed transitions; a risk becomes "occurred" only by raising the issue | Pass |
| Progress history | DB: each stage move and status change is on the history; history cannot be written or edited directly. e2e: the stage move shows on the summary | Pass |
| File attachments | e2e: upload a PDF to an initiative. DB: files of a restricted initiative are hidden from non-members, the stored object too | Pass |
| Status transitions | e2e: pause (reason required), resume, move stage, request acceptance, management decision, handover, complete; the completed initiative is read-only. DB: members cannot move stage, cancel or request acceptance; owners cannot decide acceptance | Pass |

### 3.2 Integration with existing modules

| Module | How it was tested | Result |
|---|---|---|
| Projects | DB: a team member links an existing project. Browser (Phase 4): the project page lists its initiatives | Pass |
| Vendors | e2e: the initiative's vendor page lists it under Development. DB: Procurement adds the vendor | Pass |
| Requirements | DB: a team member links an existing requirement | Pass |
| Technical reviews | No change to technical reviews. Regression: `sourcing.spec` (R&D review without prices) and `030_sourcing` pass | Pass |
| Procurement | e2e: Procurement links its PO and logs a vendor discussion; it cannot edit the initiative. DB: only Procurement links POs | Pass |
| Assets and inventory | DB: a team member links an existing asset. Regression: `inventory.spec` and `060_shipping_receiving_inventory` pass | Pass |

### 3.3 Security

| Area | How it was tested | Result |
|---|---|---|
| Authentication | Browser: signed out, an initiative URL goes to the sign-in page. e2e `access.spec`: signed-out visitors are sent to login. DB: a deactivated member reads and writes nothing | Pass |
| Role permissions | e2e: Warehouse gets "Page not found"; Procurement reads but has no "New initiative" and no "Edit details". Unit: menu entries per role | Pass |
| Supabase RLS | DB: a restricted initiative and each of its child tables and views are hidden from outsiders and from Procurement; management reads it. Definer functions check the caller. Protected columns cannot be updated directly | Pass |
| File access | DB: the document row and the stored object of a restricted initiative are both unreachable from outside the team; management reads them. Downloads go through `/documents/[id]`, which signs a 60-second URL only when the user can read the document row | Pass |

### 3.4 UI and UX

| Area | How it was tested | Result |
|---|---|---|
| Responsive behaviour | Browser: all 11 Development pages at 375 px and 768 px with an initiative holding the longest realistic name and a 1,500-character objective. No page scrolls sideways | Pass (after defect D3) |
| Empty states | Browser: a new initiative shows "No tasks yet.", "No required criteria yet.", "No open issues." and zero counts | Pass |
| Loading states | Skeletons exist for the overview, list, form and detail routes. e2e `motion.spec` M6: a route skeleton stays hidden for 120 ms, then fades in | Pass |
| Error states | Browser: a malformed ID, an unknown initiative, an unknown sub-page and an unknown session each show "Page not found". Unknown filter values render the normal page | Pass |
| Form validation | e2e: a reason is required to pause; resolving needs a note; evaluating needs every result; a fail needs a note. Server: planned end before start is refused | Pass |
| Table usability | Browser: tables scroll inside their own frame on narrow screens; the page does not | Pass |
| Timeline readability | Browser: the plan strip shows from 1280 px, the table below; the long name wraps in the header | Pass |

## 4. Defects found and fixed

| ID | Severity | Found by | Defect | Fix |
|---|---|---|---|---|
| D1 | High | DB security test | A task assigned to someone outside Development (for example Warehouse), or outside a restricted initiative's team, was invisible to the assignee, although the workflow specification lets the assignee move it | `visible_read` on `action_items` also admits the assignee (`20261217000600_dev_work.sql`) |
| D2 | Medium | DB security test | A criterion that sessions had already judged could be reworded or made optional by a direct API call, which changed the meaning of past verdicts. The app refused it; the database did not | `guard_test_scenario` refuses changes to title, requirement, expected result, required flag or weight once results exist. The app's own check was removed, since the database now owns the rule and returns the same message |
| D3 | Medium | Browser, 375 px | A long unbroken title pushed the header, the summary and the timeline wider than the screen. Causes: headings that could not break long words, and grids whose automatic column took the width of their widest child | Page title breaks long words (`page-header.tsx`); `Section` uses a `minmax(0,1fr)` column (`section.tsx`); the same on the summary and session grids and the summary's side lists |
| D4 | Low (test) | e2e | The new lifecycle test ran past Playwright's 30-second default under full-suite load | `test.setTimeout(150_000)`, as other long flows do |
| D5 | Low (test) | e2e | `finance.spec` and `inventory.spec` built vendor codes from the current millisecond. When two parallel workers started in the same millisecond, they created the same vendor and one failed. Not caused by this module | Random suffix in those two specs |
| D6 | Test gap | Review | Team-side linking of projects, requirements and assets had no positive test | Six tests added to `150_development_security` |

D1 and D2 change the module's own migration; the regression report covers what that touches. D3 changes two shared components (`page-header.tsx`, `section.tsx`); the regression report covers those too.

## 5. Observations, not fixed

- **`/action-items` overflows at 375 px.** The "Add an action item" form inside its `<details>` makes the page 570 px wide. The page and its components are unchanged by this module, so this predates it. Recommendation: the same `minmax(0,1fr)` column fix, in a separate change.
- **"Page not found" is served with HTTP 200 on the developer server.** This is how Next.js streams a `notFound()` raised after the layout starts rendering, and it is the same for every module. Not changed.
- **`motion.spec` M1/M2/M7 failed once under full-suite load** (a 17 ms background-colour transition sampled mid-flight on a sheet trigger). It passed three times on its own and in the two later full runs. Treated as timing noise; not changed.
- **The developer server and the production build share `.next`.** One end-to-end run could not start because the build was missing, and in another the test server stopped mid-run. Both were retried and passed. Running end-to-end tests while `next dev` is running can do this.

## 6. Not tested

- Real phones and tablets, Safari and Firefox. Responsive checks used Chromium at 375 px and 768 px.
- The daily reminder job on its real schedule. Its function was called directly in the database tests (reminders sent, none for a paused initiative, none twice).
- E-mail delivery of notifications. The app creates in-app notifications only.
- Many users at once, large data volumes and performance.
- The hosted Supabase project. Migrations have not been applied there.
- Malware scanning of uploads. The existing upload path is reused unchanged; it checks type and size only.
