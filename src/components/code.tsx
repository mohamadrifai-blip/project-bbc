import { cn } from "@/lib/utils";

/** Codes and identifiers: PO numbers, company codes, record IDs. */
export function Code({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cn("font-mono text-[13px] tracking-tight", className)}>{children}</span>;
}
