import type { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { formatDateTime } from "@/lib/format";
import { describeFilters, filterOptions, reportById, runReport, toCsv, type Filters } from "@/lib/reports";
import { createClient } from "@/lib/supabase/server";

/**
 * CSV export of one report with the page's filters. It runs the same query as the page with the user's own
 * client, so RLS applies and a role without commercial access gets no amount columns (matrix row 27).
 */
export async function GET(request: NextRequest, ctx: RouteContext<"/reports/[id]/export">) {
  const user = await getCurrentUser();
  if (!user || user === "inactive") return new Response("Sign in to export.", { status: 401 });
  const { id } = await ctx.params;
  const def = reportById(id);
  if (!def) return new Response("Not found", { status: 404 });
  const supabase = await createClient();
  const filters = Object.fromEntries(def.filters.map((f) => [f, request.nextUrl.searchParams.get(f) ?? ""])) as Filters;
  const report = await runReport(id, supabase, user.roles, filters);
  if (!report) return new Response("Not found", { status: 404 });
  const filterText = describeFilters(report.filters, await filterOptions(supabase, def));
  const now = new Date();
  const csv = toCsv(def.title, def.measure(report.filters), filterText, `${formatDateTime(now)} (Asia/Jakarta) by ${user.fullName}`, report);
  const stamp = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(now);
  return new Response(`﻿${csv}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${id}-${stamp}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
