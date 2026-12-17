import { Skeleton } from "@/components/ui/skeleton";

/** The list's own shape while it loads: header, chips, five rows at real height. */
export default function Loading() {
  return (
    <div className="grid gap-4">
      <p role="status" className="sr-only">Loading purchase requests…</p>
      <Skeleton className="h-8 w-56" />
      <Skeleton className="h-4 w-96 max-w-full" />
      <div className="flex gap-1.5">{[64, 96, 72, 120, 88].map((w) => <Skeleton key={w} className="h-8 rounded-full" style={{ width: w }} />)}</div>
      <div className="grid divide-y rounded-lg border">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="flex h-11 items-center gap-6 px-3">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-4 flex-1" />
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 w-32" />
          </div>
        ))}
      </div>
    </div>
  );
}
