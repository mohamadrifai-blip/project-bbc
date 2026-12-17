import { Bell } from "lucide-react";
import { ACTION_ICONS, MODULE_ICONS } from "@/components/icons";
import { ActionForm } from "@/components/action-form";
import { param } from "@/components/list-toolbar";
import { PageHeader } from "@/components/page-header";
import { ResultsLink } from "@/components/pending-navigation";
import { requireUser } from "@/lib/auth/current-user";
import { addDays, formatDate, todayJakarta } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { markAllRead } from "./actions";
import { NotificationLink } from "./notification-link";

export const metadata = { title: "Notifications" };

/** What the notification is about, from the record it links to. */
const SUBJECTS: Record<string, string> = {
  "/requirements": "Requirement",
  "/purchase-requests": "Purchase request",
  "/purchase-orders": "Purchase order",
  "/action-items": "Action item",
  "/licenses": "License",
  "/invoices": "Invoice",
};

/** Icon colours and what they mean; the legend above the list is drawn from the same map. */
const TONES = {
  warning: { label: "Needs attention", icon: "bg-tone-warning-bg text-tone-warning-fg", dot: "bg-amber-400" },
  success: { label: "Accepted or issued", icon: "bg-tone-success-bg text-tone-success-fg", dot: "bg-tone-success-fg" },
  danger: { label: "Rejected", icon: "bg-tone-danger-bg text-tone-danger-fg", dot: "bg-tone-danger-fg" },
  info: { label: "Other updates", icon: "bg-tone-info-bg text-tone-info-fg", dot: "bg-tone-info-fg" },
};

function tone(type: string) {
  if (type.endsWith("_rejected")) return TONES.danger;
  if (type.endsWith("_accepted") || type === "purchase_order_issued") return TONES.success;
  if (/_(submitted|requested|expiring|overdue)$/.test(type) || type.startsWith("invoice_")) return TONES.warning;
  return TONES.info;
}

const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" });
const time = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", timeStyle: "short" });

export default async function NotificationsPage({ searchParams }: PageProps<"/notifications">) {
  await requireUser();
  const unreadOnly = param((await searchParams).view) === "unread";
  const supabase = await createClient();
  let query = supabase
    .from("notifications")
    .select("id, type, title, body, link_path, read_at, created_at")
    .order("created_at", { ascending: false })
    .limit(100);
  if (unreadOnly) query = query.is("read_at", null);
  const [{ data: items }, { count: total }, { count: unread }] = await Promise.all([
    query,
    supabase.from("notifications").select("id", { count: "exact", head: true }),
    supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null),
  ]);

  const today = todayJakarta();
  const labelOf = (date: string) => (date === today ? "Today" : date === addDays(today, -1) ? "Yesterday" : formatDate(date));
  const groups = new Map<string, NonNullable<typeof items>>();
  for (const n of items ?? []) {
    const key = day.format(new Date(n.created_at));
    groups.set(key, [...(groups.get(key) ?? []), n]);
  }

  const chips = [
    { label: "All", href: "/notifications", count: total ?? 0, active: !unreadOnly },
    { label: "Unread", href: "/notifications?view=unread", count: unread ?? 0, active: unreadOnly },
  ];

  return (
    <>
      <PageHeader
        title="Notifications"
        actions={unread ? <ActionForm action={markAllRead} submitLabel="Mark all as read" submitVariant="outline" submitIcon={<ACTION_ICONS.markAllRead />}>{null}</ActionForm> : null}
      />
      <div className="mb-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <nav aria-label="Views" className="flex gap-1.5">
        {chips.map((c) => (
          <ResultsLink
            key={c.label}
            href={c.href}
            aria-current={c.active ? "page" : undefined}
            className={cn("pressable inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-sm", c.active ? "border-foreground bg-foreground text-background" : "bg-background hover:bg-accent")}
          >
            {c.label}
            <span className={cn("tabular text-xs", c.active ? "text-background/80" : "text-muted-foreground")}>{c.count}</span>
          </ResultsLink>
        ))}
      </nav>
      <ul aria-label="Colour key" className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
        {[...Object.values(TONES), { label: "Unread", dot: "rounded-sm border border-primary/30 bg-primary/10" }].map((t) => (
          <li key={t.label} className="flex items-center gap-1.5">
            <span aria-hidden className={cn("size-2.5 rounded-full", t.dot)} />
            {t.label}
          </li>
        ))}
      </ul>
      </div>
      {!groups.size ? (
        <p className="text-sm text-muted-foreground">{unreadOnly ? "You’re all caught up." : "No notifications yet."}</p>
      ) : (
        <div className="grid gap-8">
          {[...groups].map(([date, rows]) => (
            <section key={date} aria-labelledby={`day-${date}`}>
              <h2 id={`day-${date}`} className="mb-2 text-xs text-muted-foreground">{labelOf(date)}</h2>
              <ul className="divide-y overflow-hidden rounded-lg border">
                {rows.map((n) => {
                  const base = n.link_path ? `/${n.link_path.split("/")[1]}` : "";
                  const Icon = MODULE_ICONS[base] ?? Bell;
                  const sub = [SUBJECTS[base], n.body].filter(Boolean).join(" · ");
                  const content = (
                    <>
                      <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", tone(n.type).icon)}>
                        <Icon aria-hidden className="size-[18px]" />
                      </span>
                      <span className="grid min-w-0 flex-1 gap-0.5">
                        <span className={cn("text-sm break-words", !n.read_at && "font-medium")}>
                          {!n.read_at && <span className="sr-only">Unread: </span>}
                          {n.title}
                        </span>
                        {sub && <span className="text-xs text-muted-foreground">{sub}</span>}
                      </span>
                      <time dateTime={n.created_at} className="tabular shrink-0 text-xs text-muted-foreground">{time.format(new Date(n.created_at))}</time>
                    </>
                  );
                  const row = cn("flex items-center gap-3 px-3 py-3 sm:px-4", !n.read_at && "bg-primary/5");
                  return (
                    <li key={n.id}>
                      {n.link_path ? (
                        <NotificationLink id={n.id} unread={!n.read_at} href={n.link_path} className={cn(row, n.read_at ? "hover:bg-muted/50" : "hover:bg-primary/10", "outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset")}>{content}</NotificationLink>
                      ) : (
                        <div className={row}>{content}</div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
