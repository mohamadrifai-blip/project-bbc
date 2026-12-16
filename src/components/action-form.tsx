"use client";

import { useActionState, useEffect, useRef, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ActionResult } from "@/lib/errors";

type Action = (prev: ActionResult | null, formData: FormData) => Promise<ActionResult>;

/** A form posting to a server action, showing its error or success message. */
export function ActionForm({
  action,
  children,
  submitLabel,
  resetOnSuccess = false,
  className,
}: {
  action: Action;
  children: ReactNode;
  submitLabel: string;
  resetOnSuccess?: boolean;
  className?: string;
}) {
  // Stamp each result so a repeated message re-enters instead of sitting still.
  const [state, formAction] = useActionState<(ActionResult & { at: number }) | null, FormData>(
    async (prev, formData) => ({ ...(await action(prev, formData)), at: Date.now() }),
    null,
  );
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok && resetOnSuccess) formRef.current?.reset();
  }, [state, resetOnSuccess]);

  return (
    <form ref={formRef} action={formAction} className={className ?? "grid gap-4"}>
      {children}
      <div className="flex items-center gap-3">
        <SubmitButton label={submitLabel} />
        {state && (
          <p
            key={state.at}
            role={state.ok ? "status" : "alert"}
            className={cn("enter-rise text-sm", state.ok ? "text-tone-success-fg" : "text-tone-danger-fg")}
          >
            {state.ok ? (state.message ?? "Saved.") : state.error}
          </p>
        )}
      </div>
    </form>
  );
}

export function SubmitButton({ label, variant }: { label: string; variant?: "default" | "outline" | "destructive" }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending} variant={variant}>
      {pending ? "Saving…" : label}
    </Button>
  );
}
