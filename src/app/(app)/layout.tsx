import Link from "next/link";
import { SidebarNav } from "@/components/sidebar-nav";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/current-user";
import { navFor } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  const supabase = await createClient();
  const { count: unread } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .is("read_at", null);

  return (
    <div className="flex min-h-full flex-1">
      <aside className="hidden w-60 shrink-0 border-r bg-muted/30 p-4 md:block">
        <Link href="/" className="mb-6 block px-3 text-base font-semibold">
          Procurement Hub
        </Link>
        <SidebarNav groups={navFor(user.roles)} />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center justify-between gap-4 border-b px-6">
          <nav className="md:hidden" aria-label="Main (compact)">
            <Link href="/" className="font-semibold">Procurement Hub</Link>
          </nav>
          <div className="ml-auto flex items-center gap-4 text-sm">
            <Link href="/notifications" className="hover:underline">
              Notifications{unread ? ` (${unread})` : ""}
            </Link>
            <span className="text-muted-foreground" data-testid="current-user">{user.fullName}</span>
            <form action="/auth/signout" method="post">
              <Button type="submit" variant="outline" size="sm">Sign out</Button>
            </form>
          </div>
        </header>
        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}
