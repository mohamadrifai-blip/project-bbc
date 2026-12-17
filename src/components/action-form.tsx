"use client";

import { startTransition, useActionState, useEffect, useRef, type ReactNode } from "react";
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
  submitVariant,
  resetOnSuccess = false,
  onSuccess,
  extraActions,
  className,
}: {
  action: Action;
  children: ReactNode;
  submitLabel: string;
  submitVariant?: "default" | "outline" | "destructive";
  resetOnSuccess?: boolean;
  /** Called once per successful result, e.g. to close the dialog holding the form. */
  onSuccess?: () => void;
  /** Rendered after the submit button, e.g. a Cancel button in a dialog. */
  extraActions?: ReactNode;
  className?: string;
}) {
  // Stamp each result so a repeated message re-enters instead of sitting still.
  const [state, formAction, pending] = useActionState<(ActionResult & { at: number }) | null, FormData>(
    async (prev, formData) => ({ ...(await action(prev, formData)), at: Date.now() }),
    null,
  );
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok && resetOnSuccess) formRef.current?.reset();
  }, [state, resetOnSuccess]);

  // Once per result: a dialog closed on success must not close again when it is reopened.
  const onSuccessRef = useRef(onSuccess);
  useEffect(() => {
    onSuccessRef.current = onSuccess;
  });
  const handledAt = useRef<number | null>(null);
  useEffect(() => {
    if (state?.ok && handledAt.current !== state.at) {
      handledAt.current = state.at;
      onSuccessRef.current?.();
    }
  }, [state]);

  return (
    // Submitting through a transition (not the form's action) keeps what was typed when the
    // action returns an error: React 19 resets a form after every action-prop submission.
    <form
      ref={formRef}
      action={formAction}
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        startTransition(() => formAction(formData));
      }}
      className={className ?? "grid gap-4"}
    >
      {children}
      <div className="flex items-center gap-3">
        <SubmitButton label={submitLabel} variant={submitVariant} pending={pending} />
        {extraActions}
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

export function SubmitButton({
  label,
  variant,
  pending: pendingProp,
}: {
  label: string;
  variant?: "default" | "outline" | "destructive";
  pending?: boolean;
}) {
  const status = useFormStatus();
  const pending = pendingProp ?? status.pending;
  return (
    <Button type="submit" disabled={pending} variant={variant}>
      {pending ? "Saving…" : label}
    </Button>
  );
}
