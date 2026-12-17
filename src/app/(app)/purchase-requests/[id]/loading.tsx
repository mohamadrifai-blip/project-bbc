import { Skeleton } from "@/components/ui/skeleton";

/** The detail page's shape while it loads: header, stage line, sections and side column. */
export default function Loading() {
  return (
    <div className="grid gap-8">
      <p role="status" className="sr-only">Loading purchase request…</p>
      <div className="grid gap-2">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-8 w-72" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <Skeleton className="hidden h-8 w-full lg:block" />
      <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_20rem]">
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
