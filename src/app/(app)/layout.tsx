import Link from "next/link";
import { Bell, LogOut } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { PendingMain } from "@/components/pending-navigation";
import { MobileNav, SidebarNav } from "@/components/sidebar-nav";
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
      <a href="#content" className="sr-only z-50 rounded-md bg-background px-3 py-2 text-sm font-medium focus:not-sr-only focus:fixed focus:top-2 focus:left-2">Skip to content</a>
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 overflow-y-auto border-r bg-sidebar px-3 py-4 lg:block print:hidden">
        <Link href="/" className="mb-6 flex items-center gap-2 px-3 text-[15px] font-semibold tracking-tight">
          <BrandMark className="size-6" />
          Procurement Hub
        </Link>
        <SidebarNav groups={navFor(user.roles)} />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center justify-between gap-4 border-b px-4 sm:px-6 lg:px-8 print:hidden">
          <div className="flex items-center gap-1 lg:hidden">
            <MobileNav groups={navFor(user.roles)} />
            <Link href="/" className="flex items-center gap-2 font-semibold whitespace-nowrap"><BrandMark className="size-5" />Procurement Hub</Link>
          </div>
          <div className="ml-auto flex items-center gap-4 text-sm">
            <Link href="/notifications" className="hidden items-center gap-1.5 text-muted-foreground hover:text-foreground sm:flex">
              <Bell className="size-4 shrink-0" />
              Notifications
              {unread ? (
                <span className="tabular rounded-full bg-primary px-1.5 text-[11px] font-medium leading-4 text-primary-foreground">{unread}</span>
              ) : null}
            </Link>
            <span className="hidden font-medium sm:inline" data-testid="current-user">{user.fullName}</span>
            <form action="/auth/signout" method="post">
              <Button type="submit" variant="outline" size="sm"><LogOut />Sign out</Button>
            </form>
          </div>
        </header>
        <PendingMain id="content" tabIndex={-1} className="w-full outline-none max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">{children}</PendingMain>
      </div>
    </div>
  );
}
