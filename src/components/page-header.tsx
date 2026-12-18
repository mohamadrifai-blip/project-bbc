import type { ReactNode } from "react";

/**
 * Page title, actions and, on record pages, the record code, a meta line, the stage line and
 * the next step. With `code`, the h1 reads "CODE · title" to assistive tech while the code sits
 * small above the name.
 */
export function PageHeader({
  title,
  description,
  actions,
  code,
  meta,
  stage,
  next,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  code?: ReactNode;
  meta?: ReactNode;
  stage?: ReactNode;
  next?: ReactNode;
}) {
  return (
    <div className="mb-8 grid gap-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground wrap-anywhere">
            {code && (
              <>
                <span className="block font-mono text-[13px] font-normal tracking-tight text-muted-foreground">{code}</span>
                <span className="sr-only"> · </span>
              </>
            )}
            {title}
          </h1>
          {meta && <div className="mt-1.5 text-sm text-muted-foreground">{meta}</div>}
          {description && <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">{description}</p>}
        </div>
        {actions}
      </div>
      {stage}
      {next}
    </div>
  );
}
