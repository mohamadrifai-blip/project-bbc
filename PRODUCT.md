# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

About 5–15 internal employees of one company group, each holding one or more roles: Procurement, Project, R&D, Developer, Shipping, Warehouse, Approver (management) and Admin.

- **Primary user: the Procurement team.** They use the app all day, at a desk: accepting requirements, recording RFQs and quotations, requesting technical reviews, raising purchase requests, recording the signed PO, then invoices and payments. When needs conflict (for example density vs simplicity), the redesign favours Procurement (confirmed 16 Dec 2026).
- **R&D and Developer** review quoted lines technically, without seeing prices.
- **Project** teams raise requirements and follow their POs and deliveries.
- **Shipping and Warehouse** record shipments, arrivals, inspections and stock movements. They also work mostly at desk computers; phones are occasional lookups (confirmed 16 Dec 2026).
- **Approvers (management)** sign purchase orders on paper. In the app they read what awaits signature, spend and obligations.
- **Admin** manages users, roles, companies and lists.

## Product Purpose

One place to run purchasing end to end: requirement, sourcing (RFQs, quotations, comparison, technical review), purchase request, recorded paper approval, purchase order, shipping, receiving and inspection, stock and assets, licenses, invoices and payments. Success means anyone can tell where a purchase stands, and who acts next, without asking a colleague.

## Positioning

Built around this company's own process rather than a generic procure-to-pay suite: approval is a paper signature recorded by Procurement, money stays in its own currency (USD and IDR side by side, never silently converted), and commercial data is separated from technical and logistics views by role.

## Operating Context

- Desktop-first. Usable on tablets; phones only for occasional lookups (`docs/PRD.md` §NFR, confirmed by the user).
- English UI labels, `Asia/Jakarta` business time, USD and IDR (D-44 in `docs/OPEN_DECISIONS.md`).
- Paper artifacts are part of the workflow: the signed PO scan, vendor quotation PDFs, invoices, the draft air waybill (AWB) sheet sent to forwarders.
- Goods may move through Singapore as transit. Each leg is its own shipment (Q-12).

## Capabilities and Constraints

- Next.js, React, TypeScript, Tailwind CSS 4, shadcn/ui (new-york) on Radix, Lucide icons, Supabase with row-level security.
- Business logic, database schema, API contracts, auth, RLS and workflows are fixed for the redesign. UI changes must not change backend behaviour.
- No new UI component library. shadcn/ui stays the foundation.
- Role-based visibility is product truth: non-commercial roles never see prices; audit history is Admin and Approver only.
- Terminology to keep: requirement, RFQ, quotation (revision), technical review, purchase request (PR, revision), signed PO, receipt, inspection, stock on hand, reservation, asset, license.

## Brand Commitments

None binding. Procurement Hub is free to have its own look (confirmed 16 Dec 2026). The redesign brief asks for a modern enterprise SaaS feel: neutral surfaces, a restrained blue primary, semantic status colours, compact but readable layouts, and no decorative gradients, heavy card use or charts without business value.

## Evidence on Hand

- Local seed data only (`supabase/seed.sql`, plus records from test runs): 5 requirements, 7 quotations, 3 PRs, 8 POs, 2 invoices, no shipments. Mockups may show this data or clearly labelled illustrative data; never present illustrative data as real.
- No production data, customer logos, metrics or testimonials exist for this internal tool, and none should be invented.

## Product Principles

1. Show the next step, not only the status: every record says where it stands and who acts next.
2. Money is exact and labelled: currency on every amount, never converted silently.
3. One role, one view of the truth: people see what their role may see, presented for their job.
4. Records are the source; screens follow them. A visual change never changes the workflow.
5. Fast to scan for the people who use it all day.

## Accessibility & Inclusion

WCAG 2.2 AA as the target: visible focus, text contrast 4.5:1, colour never the only signal, keyboard operable, reduced motion respected (`docs/DESIGN.md` §1).
