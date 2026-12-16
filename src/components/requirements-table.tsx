import Link from "next/link";
import { Code } from "@/components/code";
import { Status } from "@/components/status";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate } from "@/lib/format";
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

export function RequirementsTable({ rows, showProject = true }: { rows: RequirementRow[]; showProject?: boolean }) {
  return (
    <div className="overflow-hidden rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Code</TableHead>
            <TableHead>Title</TableHead>
            {showProject && <TableHead>Project</TableHead>}
            <TableHead>Requested by</TableHead>
            <TableHead>Priority</TableHead>
            <TableHead>Needed by</TableHead>
            <TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 && (
            <TableRow><TableCell colSpan={7} className="text-muted-foreground">No requirements.</TableCell></TableRow>
          )}
          {rows.map((r) => (
            <TableRow key={r.id}>
              <TableCell>
                <Link href={`/requirements/${r.id}`} className="text-primary hover:underline">
                  {r.requirement_code ? <Code>{r.requirement_code}</Code> : <span className="text-muted-foreground">Draft</span>}
                </Link>
              </TableCell>
              <TableCell className="max-w-80 truncate font-medium">{r.title}</TableCell>
              {showProject && <TableCell>{r.is_internal ? <span className="text-muted-foreground">Internal</span> : <Code>{r.projects?.project_code}</Code>}</TableCell>}
              <TableCell>{r.requester?.full_name ?? "—"}</TableCell>
              <TableCell><Status map={PRIORITY} value={r.priority} /></TableCell>
              <TableCell className="tabular">{formatDate(r.required_by_date)}</TableCell>
              <TableCell><Status map={REQUIREMENT_STATUS} value={r.status} /></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

export const REQUIREMENT_ROW_SELECT =
  "id, requirement_code, title, status, priority, required_by_date, is_internal, projects(project_code), requester:profiles!requirements_requested_by_fkey(full_name)";
