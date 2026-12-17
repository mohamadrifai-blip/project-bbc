import type { ReactNode } from "react";

/** One sentence saying what is missing, and the action that fills it. */
export function EmptyState({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-3 py-6 text-sm text-muted-foreground">
      <p>{children}</p>
      {action}
    </div>
  );
}
