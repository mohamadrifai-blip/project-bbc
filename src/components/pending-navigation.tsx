"use client";

import Form from "next/form";
import Link, { useLinkStatus } from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useState, type ComponentProps } from "react";
import { cn } from "@/lib/utils";

/*
 * Pending feedback for navigations that replace the page's results: filters, search, view chips and
 * pagination (docs/motion/02_MOTION_SYSTEM.md §4.2). The old content stays in place and dims only if
 * the new page takes longer than --delay-pending; aria-busy carries the state for assistive tech.
 */

const PendingContext = createContext<(pending: boolean) => void>(() => {});

/** Table-first index pages use the full window width; forms and record pages keep <main>'s max width. */
const LIST_PATHS = new Set([
  "/action-items", "/activities", "/assets", "/inventory", "/inventory/movements", "/invoices", "/licenses",
  "/locations", "/notifications", "/payments", "/products", "/projects", "/purchase-orders", "/purchase-requests", "/receiving",
  "/requirements", "/settings/audit-log", "/settings/companies", "/settings/users", "/shipments", "/vendors",
]);

/** The page's <main>, dimmed while a results navigation started inside it is pending. */
export function PendingMain({ className, children, ...props }: ComponentProps<"main">) {
  const [count, setCount] = useState(0);
  const pathname = usePathname();
  const isList = LIST_PATHS.has(pathname) || /^\/reports\/[^/]+$/.test(pathname); // each report is one table
  const report = useCallback((pending: boolean) => setCount((c) => Math.max(0, c + (pending ? 1 : -1))), []);
  return (
    <PendingContext.Provider value={report}>
      <main {...props} aria-busy={count > 0 || undefined} className={cn(className, isList && "max-w-none", "pending-dim")}>
        {children}
      </main>
    </PendingContext.Provider>
  );
}

/** Reports `pending` while it is true, and stops reporting when it turns false or unmounts. */
function useReportPending(pending: boolean) {
  const report = useContext(PendingContext);
  useEffect(() => {
    if (!pending) return;
    report(true);
    return () => report(false);
  }, [pending, report]);
}

/**
 * A GET filter form that navigates on the client (next/form): the layout stays, only the results
 * change, and the query string still makes the view shareable. Submits to the current route.
 */
export function FilterForm(props: Omit<ComponentProps<typeof Form>, "action">) {
  const pathname = usePathname();
  const query = useSearchParams().toString();
  // The URL a submission started from; once the URL changes, the navigation has landed.
  const here = `${pathname}?${query}`;
  const [from, setFrom] = useState<string | null>(null);
  if (from !== null && from !== here) setFrom(null);
  useReportPending(from !== null);
  return (
    <Form
      {...props}
      action=""
      onSubmit={(event) => {
        const target = new URLSearchParams(
          [...new FormData(event.currentTarget)].map(([k, v]) => [k, typeof v === "string" ? v : v.name]),
        ).toString();
        // Re-submitting the current filters changes no URL, so there is nothing to wait for.
        if (target !== query) setFrom(here);
      }}
    />
  );
}

function LinkPending() {
  const { pending } = useLinkStatus();
  useReportPending(pending);
  return null;
}

/** A link that changes the page's results (a view chip, a page of a list). */
export function ResultsLink({ children, ...props }: ComponentProps<typeof Link>) {
  return (
    <Link {...props}>
      {children}
      <LinkPending />
    </Link>
  );
}
