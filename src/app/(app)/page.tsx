import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { ACTION_ITEM_SELECT, ActionItemsTable } from "@/components/action-items";
import { Code } from "@/components/code";
import { REQUIREMENT_ROW_SELECT, RequirementsTable } from "@/components/requirements-table";
import { formatDateTime } from "@/lib/format";
import { Status } from "@/components/status";
import { DEPARTMENTS, labelOf, PR_STATUS } from "@/lib/status";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireUser } from "@/lib/auth/current-user";
import { COMMERCIAL_READ_ROLES, hasAnyRole, type Role } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";

// Placeholders until each module ships (IMPROVED_IA §3): what each role will see here.
const PANELS: Record<Role, { title: string; body: string }> = {
  admin: { title: "Administration", body: "Invite users, assign roles and keep the company and master lists up to date." },
  procurement: { title: "Procurement work", body: "Record quotations, request technical reviews and raise purchase requests. Invoices and payments arrive in Milestone 5." },
  rnd: { title: "Technical reviews", body: "Reviews waiting for you are listed above. You see quoted lines and technical documents, never prices." },
  developer: { title: "Technical reviews", body: "Reviews waiting for you are listed above. You see quoted lines and technical documents, never prices." },
  project: { title: "Projects", body: "Your projects and their requirements are under Projects. Purchase progress arrives with PO tracking in Milestone 5." },
  shipping: { title: "Shipments", body: "Draft AWB data, shipments in transit and arrivals. Arrives in Milestone 6." },
  warehouse: { title: "Warehouse", body: "Arrivals to inspect, stock and issues. Arrives in Milestone 6." },
  approver: { title: "Management overview", body: "Submitted purchase requests are listed above, read-only: sign the paper PO and Procurement records it. Spend and reports arrive in Milestone 7." },
};

export default async function HomePage() {
  const user = await requireUser();
  const supabase = await createClient();
  const { data: roles } = await supabase.from("roles").select("code, name").order("sort_order");
  const roleName = new Map((roles ?? []).map((r) => [r.code, r.name]));
  const panels = [...new Map(user.roles.map((r) => [PANELS[r].title, PANELS[r]])).values()];
  const isProcurement = user.roles.includes("procurement");
  const departments = user.roles.filter((r) => r === "rnd" || r === "developer");
  const [{ data: awaiting }, { data: mine }, { data: reviews }, { data: actions }, { data: openPrs }] = await Promise.all([
    isProcurement
      ? supabase.from("requirements").select(REQUIREMENT_ROW_SELECT).eq("status", "submitted").order("submitted_at")
      : Promise.resolve({ data: null }),
    user.roles.length
      ? supabase
          .from("requirements")
          .select(REQUIREMENT_ROW_SELECT)
          .eq("requested_by", user.id)
          .in("status", ["draft", "submitted", "in_progress"])
          .order("created_at", { ascending: false })
          .limit(10)
      : Promise.resolve({ data: null }),
    departments.length
      ? supabase
          .from("technical_reviews")
          .select("id, department, created_at, requirements(id, requirement_code, title)")
          .eq("status", "pending")
          .in("department", departments)
          .order("created_at")
      : Promise.resolve({ data: null }),
    user.roles.length
      ? supabase.from("action_items").select(ACTION_ITEM_SELECT).eq("assigned_to", user.id).in("status", ["open", "in_progress"]).order("due_date").limit(10)
      : Promise.resolve({ data: null }),
    // Procurement follows drafts, submissions and rejections; the approver sees what awaits a signature.
    hasAnyRole(user.roles, COMMERCIAL_READ_ROLES)
      ? supabase
          .from("purchase_requests")
          .select("id, pr_number, status, revision, submitted_at, vendors(name), requirements(requirement_code)")
          .in("status", isProcurement ? ["draft", "submitted", "rejected"] : ["submitted"])
          .order("created_at")
          .limit(20)
      : Promise.resolve({ data: null }),
  ]);

  return (
    <>
      <PageHeader title={`Welcome, ${user.fullName}`} description={user.email} />
      <div className="mb-6 flex flex-wrap gap-2" aria-label="Your roles">
        {user.roles.map((r) => (
          <Badge key={r} variant="secondary">{roleName.get(r) ?? r}</Badge>
        ))}
      </div>
      {reviews && (
        <section className="mb-8 grid gap-3">
          <h2 className="text-base font-semibold">
            Technical reviews waiting for you <span className="tabular text-muted-foreground">{reviews.length}</span>
          </h2>
          {reviews.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nothing waiting.</p>
          ) : (
            <ul className="divide-y rounded-lg border text-sm">
              {reviews.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                  <Link href={`/requirements/${r.requirements?.id}`} className="text-primary hover:underline">
                    <Code>{r.requirements?.requirement_code}</Code> {r.requirements?.title}
                  </Link>
                  <span className="text-muted-foreground">{labelOf(DEPARTMENTS, r.department)} · requested {formatDateTime(r.created_at)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      {actions && actions.length > 0 && (
        <section className="mb-8 grid gap-3">
          <div className="flex items-baseline justify-between">
            <h2 className="text-base font-semibold">My action items</h2>
            <Link href="/action-items" className="text-sm text-primary hover:underline">View all</Link>
          </div>
          <ActionItemsTable rows={actions} />
        </section>
      )}
      {openPrs && (isProcurement || openPrs.length > 0) && (
        <section className="mb-8 grid gap-3">
          <div className="flex items-baseline justify-between">
            <h2 className="text-base font-semibold">
              {isProcurement ? "Open purchase requests" : "Purchase requests awaiting a signed PO"}{" "}
              <span className="tabular text-muted-foreground">{openPrs.length}</span>
            </h2>
            <Link href="/purchase-requests" className="text-sm text-primary hover:underline">View all</Link>
          </div>
          {openPrs.length === 0 ? (
            <p className="text-sm text-muted-foreground">None open. Create one from a quotation.</p>
          ) : (
            <ul className="divide-y rounded-lg border text-sm">
              {openPrs.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                  <Link href={`/purchase-requests/${p.id}`} className="text-primary hover:underline">
                    {p.pr_number ?? "Draft"} · {p.vendors?.name} <span className="text-muted-foreground">for <Code>{p.requirements?.requirement_code}</Code></span>
                  </Link>
                  <Status map={PR_STATUS} value={p.status} />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      {awaiting && (
        <section className="mb-8 grid gap-3">
          <h2 className="text-base font-semibold">
            Requirements awaiting acceptance <span className="tabular text-muted-foreground">{awaiting.length}</span>
          </h2>
          {awaiting.length ? <RequirementsTable rows={awaiting} /> : <p className="text-sm text-muted-foreground">Nothing waiting. New submissions appear here.</p>}
        </section>
      )}
      {mine && mine.length > 0 && (
        <section className="mb-8 grid gap-3">
          <div className="flex items-baseline justify-between">
            <h2 className="text-base font-semibold">My open requirements</h2>
            <Link href="/requirements?scope=mine" className="text-sm text-primary hover:underline">View all</Link>
          </div>
          <RequirementsTable rows={mine} />
        </section>
      )}
      {panels.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>No role yet</CardTitle>
            <CardDescription>Ask an administrator to assign you a role. Until then you can only see this page and your notifications.</CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {panels.map((p) => (
            <Card key={p.title}>
              <CardHeader>
                <CardTitle>{p.title}</CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">{p.body}</CardContent>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
