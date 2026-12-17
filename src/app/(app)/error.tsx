"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function AppError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="grid justify-items-start gap-3">
      <h1 className="text-xl font-semibold">Something went wrong</h1>
      <p className="text-sm text-muted-foreground">The page could not be loaded. Try again, or go back to Needs you.</p>
      <div className="flex items-center gap-3">
        <Button onClick={reset} variant="outline">Try again</Button>
        <Link href="/" className="text-sm font-medium text-primary hover:underline">Go to Needs you</Link>
      </div>
    </div>
  );
}
