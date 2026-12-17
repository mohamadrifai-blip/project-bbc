import { ACTION_ICONS } from "@/components/icons";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { PageHeader } from "@/components/page-header";
import { requireUser } from "@/lib/auth/current-user";
import { formatDateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { markAllRead } from "./actions";

export const metadata = { title: "Notifications" };

export default async function NotificationsPage() {
  await requireUser();
  const supabase = await createClient();
  const { data: items } = await supabase
    .from("notifications")
    .select("id, title, body, link_path, read_at, created_at")
    .order("created_at", { ascending: false })
    .limit(100);

  return (
    <>
      <PageHeader
        title="Notifications"
        actions={items?.some((n) => !n.read_at) ? <ActionForm action={markAllRead} submitLabel="Mark all as read" submitIcon={<ACTION_ICONS.markAllRead />}>{null}</ActionForm> : null}
      />
      {!items?.length ? (
        <p className="text-sm text-muted-foreground">No notifications yet.</p>
      ) : (
        <ul className="divide-y border-y">
          {items.map((n) => (
            <li key={n.id} className="p-4">
              <div className="flex items-baseline justify-between gap-4">
                <p className={n.read_at ? "" : "font-semibold"}>
                  {n.link_path ? <Link href={n.link_path} className="hover:underline">{n.title}</Link> : n.title}
                </p>
                <time className="shrink-0 text-xs text-muted-foreground">{formatDateTime(n.created_at)}</time>
              </div>
              {n.body && <p className="mt-1 text-sm text-muted-foreground">{n.body}</p>}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
