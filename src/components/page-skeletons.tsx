import { Skeleton } from "@/components/ui/skeleton";

/*
 * Loading shapes for route `loading.tsx` files: the page's own layout at real heights, so nothing
 * jumps when content streams in. They fade in only after --delay-skeleton, so fast loads show none. Each announces itself once to assistive tech.
 */

function Heading({ label, code = false }: { label: string; code?: boolean }) {
  return (
    <div className="grid gap-2">
      <p role="status" className="sr-only">Loading {label}…</p>
      {code && <Skeleton className="h-4 w-32" />}
      <Skeleton className="h-8 w-64 max-w-full" />
      <Skeleton className="h-4 w-96 max-w-full" />
    </div>
  );
}

/** A list page: title, toolbar, and a framed table of five rows. */
export function ListSkeleton({ label, chips = false }: { label: string; chips?: boolean }) {
  return (
    <div className="fade-in-delayed grid gap-6">
      <Heading label={label} />
      <div className="flex flex-wrap gap-2">
        {chips
          ? [64, 96, 72, 120, 88].map((w) => <Skeleton key={w} className="h-8 rounded-full" style={{ width: w }} />)
          : <Skeleton className="h-9 w-64 max-w-full" />}
      </div>
      <div className="grid divide-y rounded-lg border">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="flex h-11 items-center gap-6 px-3">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-4 flex-1" />
            <Skeleton className="hidden h-4 w-24 sm:block" />
            <Skeleton className="hidden h-4 w-32 md:block" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** A record page: code and name, optional stage line, main sections and the side column. */
export function DetailSkeleton({ label, stage = false }: { label: string; stage?: boolean }) {
  return (
    <div className="fade-in-delayed grid gap-8">
      <Heading label={label} code />
      {stage && <Skeleton className="hidden h-8 w-full lg:block" />}
      <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="grid content-start gap-3">
          <Skeleton className="h-5 w-24" />
          {Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-11 w-full" />)}
        </div>
        <div className="grid content-start gap-3">
          <Skeleton className="h-5 w-36" />
          <Skeleton className="h-20 w-full" />
        </div>
      </div>
    </div>
  );
}

/** A form page: title and a column of labelled fields. */
export function FormSkeleton({ label }: { label: string }) {
  return (
    <div className="fade-in-delayed grid max-w-3xl gap-6">
      <Heading label={label} />
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="grid gap-1.5">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-9 w-full" />
        </div>
      ))}
    </div>
  );
}
