import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireUser } from "@/lib/auth/current-user";
import type { Role } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";

// Placeholders until each module ships (IMPROVED_IA §3): what each role will see here.
const PANELS: Record<Role, { title: string; body: string }> = {
  admin: { title: "Administration", body: "Invite users, assign roles and keep the company and master lists up to date." },
  procurement: { title: "Procurement work", body: "Requirements to accept, quotations to compare, POs, invoices and payments. Arrives in Milestones 2–5." },
  rnd: { title: "Technical reviews", body: "Quotations waiting for your technical review. Arrives in Milestone 3." },
  developer: { title: "Technical reviews", body: "Quotations waiting for your technical review. Arrives in Milestone 3." },
  project: { title: "Projects", body: "Your projects and the progress of their purchases. Arrives in Milestone 2." },
  shipping: { title: "Shipments", body: "Draft AWB data, shipments in transit and arrivals. Arrives in Milestone 6." },
  warehouse: { title: "Warehouse", body: "Arrivals to inspect, stock and issues. Arrives in Milestone 6." },
  approver: { title: "Management overview", body: "Spend, open POs and reports. Arrives in Milestone 7." },
};

export default async function HomePage() {
  const user = await requireUser();
  const supabase = await createClient();
  const { data: roles } = await supabase.from("roles").select("code, name").order("sort_order");
  const roleName = new Map((roles ?? []).map((r) => [r.code, r.name]));
  const panels = [...new Map(user.roles.map((r) => [PANELS[r].title, PANELS[r]])).values()];

  return (
    <>
      <PageHeader title={`Welcome, ${user.fullName}`} description={user.email} />
      <div className="mb-6 flex flex-wrap gap-2" aria-label="Your roles">
        {user.roles.map((r) => (
          <Badge key={r} variant="secondary">{roleName.get(r) ?? r}</Badge>
        ))}
      </div>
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
