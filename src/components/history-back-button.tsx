"use client";

import { ArrowLeft } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

/** Back to the previous page; home when this tab has no earlier entry (a shared link, a new tab). */
export function HistoryBackButton() {
  const router = useRouter();
  if (usePathname() === "/") return null;
  function back() {
    // Navigation API where available (it ignores entries from other sites); history length otherwise.
    const nav = (window as { navigation?: { canGoBack: boolean } }).navigation;
    const canGoBack = nav?.canGoBack ?? window.history.length > 1;
    if (canGoBack) router.back();
    else router.push("/");
  }
  return (
    <Button type="button" variant="ghost" size="sm" onClick={back} aria-label="Back" className="text-muted-foreground max-sm:px-2">
      <ArrowLeft />
      <span className="max-sm:sr-only">Back</span>
    </Button>
  );
}
