import Link from "next/link";
import { Code } from "@/components/code";
import { NextStep } from "@/components/next-step";
import { StageLine } from "@/components/stage-line";
import { Status } from "@/components/status";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Role } from "@/lib/auth/permissions";
import { formatDate } from "@/lib/format";
import { isMine, type Progress } from "@/lib/stage";
import { PRIORITY, REQUIREMENT_STATUS } from "@/lib/status";

export type RequirementRow = {
  id: string;
  requirement_code: string | null;
  title: string;
  status: string;
  priority: string;
  required_by_date: string | null;
  is_internal: boolean;
  projects?: { project_code: string } | null;
  requester?: { full_name: string } | null;
};

/**
 * Requirements as a work list. With `progress` (from lib/stage-data.ts) the table shows where each
 * one is on the purchase line and the next step; without it, the plain status.
 */
export function RequirementsTable({
  rows,
  showProject = true,
  progress,
  roles = [],
}: {
  rows: RequirementRow[];
  showProject?: boolean;
  progress?: Map<string, Progress>;
  roles?: readonly Role[];
}) {
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Code</TableHead>
            <TableHead>Title</TableHead>
            <TableHead>Priority</TableHead>
            <TableHead>Needed by</TableHead>
            {progress ? (
              <>
                <TableHead>Where it is</TableHead>
                <TableHead>Next</TableHead>
              </>
            ) : (
              <TableHead>Status</TableHead>
            )}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => {
            const p = progress?.get(r.id);
            const mine = !!p?.next && isMine(p.next.owner, roles);
            return (
              <TableRow key={r.id} className={mine ? "bg-row-selected/60" : undefined}>
                <TableCell>
                  <Link href={`/requirements/${r.id}`} className="text-primary hover:underline">
                    {r.requirement_code ? <Code>{r.requirement_code}</Code> : <span>Draft</span>}
                  </Link>
                </TableCell>
                <TableCell className="max-w-80 whitespace-normal">
                  <span className="font-medium">{r.title}</span>
                  <span className="block text-xs text-muted-foreground">
                    {showProject && (r.is_internal ? "Internal" : <Code className="text-xs">{r.projects?.project_code}</Code>)}
                    {showProject && " · "}
                    {r.requester?.full_name ?? "—"}
                  </span>
                </TableCell>
                <TableCell><Status map={PRIORITY} value={r.priority} /></TableCell>
                <TableCell className="tabular">{formatDate(r.required_by_date)}</TableCell>
                {progress ? (
                  <>
                    <TableCell>{p ? <StageLine stage={p.stage} next={p.next} /> : <Status map={REQUIREMENT_STATUS} value={r.status} />}</TableCell>
                    <TableCell>{p && <NextStep step={p.next} mine={mine} />}</TableCell>
                  </>
                ) : (
                  <TableCell><Status map={REQUIREMENT_STATUS} value={r.status} /></TableCell>
                )}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

export const REQUIREMENT_ROW_SELECT =
  "id, requirement_code, title, status, priority, required_by_date, is_internal, projects(project_code), requester:profiles!requirements_requested_by_fkey(full_name)";
