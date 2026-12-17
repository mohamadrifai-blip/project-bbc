"use client";

import { ACTION_ICONS } from "@/components/icons";
import { Button } from "@/components/ui/button";

export function PrintButton() {
  return (
    <Button type="button" variant="outline" onClick={() => window.print()}>
      <ACTION_ICONS.print />
      Print
    </Button>
  );
}
