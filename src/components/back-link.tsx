import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** The "back to …" link above a record header. */
export function BackLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return (
    <Link href={href} className={cn("inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground hover:underline", className)}>
      <ArrowLeft className="size-3.5 shrink-0" />
      <span>{children}</span>
    </Link>
  );
}
