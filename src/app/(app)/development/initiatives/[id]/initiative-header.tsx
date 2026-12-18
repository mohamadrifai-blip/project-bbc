import { Lock, NotebookPen } from "lucide-react";
import type { ReactNode } from "react";
import { BackLink } from "@/components/back-link";
import { PageHeader } from "@/components/page-header";
import { SectionNav } from "@/components/section-nav";
import { StageLine } from "@/components/stage-line";
import { Status } from "@/components/status";
import { devStage, type AttentionItem } from "@/lib/development";
import { dev, mainOwner, type InitiativeData } from "@/lib/development-data";
import { formatDate } from "@/lib/format";
import { DEV_TYPES, INITIATIVE_STATUS, labelOf, OUTCOMES } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";

export type Section = "summary" | "timeline" | "tasks" | "sessions" | "criteria" | "issues" | "logs" | "documents";

const AREA: Record<AttentionItem["kind"], Section> = {
  overdue: "timeline",
  blocked: "tasks",
  evaluate: "sessions",
  failing: "criteria",
  critical: "issues",
  decision: "summary",
};

/**
 * The initiative header every sub-page shares: code, name, status, the stage line, the Next sentence
 * and the sub-navigation with counts and attention dots (03_UI_UX_SPECIFICATION.md §2, §3.4).
 */
export async function InitiativeHeader({ data, current, attention, actions, next }: {
  data: InitiativeData;
  current: Section;
  attention: AttentionItem[];
  actions?: ReactNode;
  next?: ReactNode;
}) {
  const { initiative: i, stages, progress } = data;
  const base = dev(i.id);
  const supabase = await createClient();
  const head = { count: "exact" as const, head: true };
  const [sessions, logs, docs, issues] = await Promise.all([
    supabase.from("dev_sessions").select("id", head).eq("initiative_id", i.id),
    supabase.from("activities").select("id", head).eq("initiative_id", i.id).neq("activity_type", "demo_session"),
    supabase.from("documents").select("id", head).eq("initiative_id", i.id).eq("status", "active"),
    supabase.from("dev_issues").select("id", head).eq("initiative_id", i.id).in("status", ["open", "in_progress", "blocked", "mitigating"]),
  ]);
  const flagged = new Set(attention.map((a) => AREA[a.kind]));
  const vendors = i.initiative_vendors.filter((v) => v.status === "active").map((v) => v.vendors?.name).filter(Boolean);
  const owner = mainOwner(i);
  const dates = [i.start_date, i.target_completion_date].filter((d): d is string => !!d).map(formatDate).join(" – ");
  const items = [
    { key: "summary", href: base, label: "Summary", attention: flagged.has("summary") },
    { key: "timeline", href: `${base}/timeline`, label: "Timeline", count: progress?.milestones_planned ?? 0, attention: flagged.has("timeline") },
    { key: "tasks", href: `${base}/tasks`, label: "Tasks", count: progress?.tasks_total ?? 0, attention: flagged.has("tasks") },
    { key: "sessions", href: `${base}/sessions`, label: "Sessions", count: sessions.count ?? 0, attention: flagged.has("sessions") },
    { key: "criteria", href: `${base}/criteria`, label: "Criteria", count: progress?.mandatory_total ?? 0, attention: flagged.has("criteria") },
    { key: "issues", href: `${base}/issues`, label: "Issues", count: issues.count ?? 0, attention: flagged.has("issues") },
    { key: "logs", href: `${base}/logs`, label: "Logs", count: logs.count ?? 0 },
    { key: "documents", href: `${base}/documents`, label: "Documents", count: docs.count ?? 0 },
  ];

  return (
    <>
      <BackLink href="/development/initiatives">Initiatives</BackLink>
      <PageHeader
        code={`${i.initiative_number} · ${labelOf(DEV_TYPES, i.development_type)}`}
        title={i.title}
        meta={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Status map={INITIATIVE_STATUS} value={i.status} />
            {i.is_restricted && (
              <span className="inline-flex items-center gap-1 text-xs"><Lock aria-hidden className="size-3.5" />Restricted</span>
            )}
            {[
              owner?.full_name,
              vendors.join(", "),
              dates,
              i.outcome && `${labelOf(OUTCOMES, i.outcome)}${i.actual_completion_date ? ` on ${formatDate(i.actual_completion_date)}` : ""}`,
            ]
              .filter(Boolean)
              .map((x) => <span key={String(x)}>· {x}</span>)}
          </span>
        }
        actions={actions}
        stage={<StageLine stage={devStage(i.stage_code, i.status, stages)} variant="full" stations={stages.map((s) => s.name)} />}
        next={next}
      />
      <SectionNav label="Initiative sections" items={items} current={items.find((x) => x.key === current)!.href} />
    </>
  );
}

export const LogIcon = NotebookPen;
