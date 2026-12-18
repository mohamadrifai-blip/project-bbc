"use client";

import { MenuIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { MODULE_ICONS } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import type { NavGroup } from "@/lib/auth/permissions";
import { cn } from "@/lib/utils";

export function SidebarNav({ groups }: { groups: NavGroup[] }) {
  const pathname = usePathname();
  // The longest matching link wins, so /inventory/movements does not also mark /inventory.
  const current = groups
    .flatMap((g) => g.items.map((i) => i.href))
    .filter((href) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`)))
    .sort((a, b) => b.length - a.length)[0];
  return (
    <nav aria-label="Main" className="grid gap-5">
      {groups.map((group) => (
        <div key={group.label ?? "main"} className="grid gap-1">
          {group.label && (
            <p className="px-3 pb-1 text-xs font-medium text-muted-foreground">{group.label}</p>
          )}
          {group.items.map((item) => {
            const active = item.href === current;
            const Icon = MODULE_ICONS[item.href];
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group/nav flex items-center gap-2.5 rounded-md px-3 py-1.5 text-sm text-sidebar-foreground hover:bg-sidebar-border/60",
                  active && "bg-sidebar-accent font-medium text-sidebar-accent-foreground hover:bg-sidebar-accent",
                )}
              >
                {Icon && <Icon className={cn("size-4 shrink-0", active ? "text-current" : "text-muted-foreground group-hover/nav:text-current")} />}
                {item.label}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

/** Below lg the sidebar is hidden: the same navigation opens as a sheet from the left. */
export function MobileNav({ groups }: { groups: NavGroup[] }) {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Open menu">
          <MenuIcon />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-72 overflow-y-auto bg-sidebar px-3 py-4">
        <SheetTitle className="mb-4 px-3 text-[15px] font-semibold tracking-tight">Procurement Hub</SheetTitle>
        {/* Close after following a link. */}
        <div onClick={(e) => (e.target as HTMLElement).closest("a") && setOpen(false)}>
          <SidebarNav groups={groups} />
        </div>
      </SheetContent>
    </Sheet>
  );
}
