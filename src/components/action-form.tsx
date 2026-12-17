"use client";

import { startTransition, useActionState, useEffect, useRef, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { STATE_ICONS } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ActionResult } from "@/lib/errors";

type Action = (prev: ActionResult | null, formData: FormData) => Promise<ActionResult>;

/** A form posting to a server action, showing its error or success message. */
export function ActionForm({
  action,
  children,
  submitLabel,
  submitIcon,
  submitVariant,
  resetOnSuccess = false,
  onSuccess,
  extraActions,
  className,
}: {
  action: Action;
  children: ReactNode;
  submitLabel: string;
  /**
   * A workflow step's icon from ACTION_ICONS, as an element (`<ACTION_ICONS.submit />`): server pages
   * cannot pass a component to this client form. Generic saves stay text only (ICON_GUIDELINES.md §7).
   */
  submitIcon?: ReactNode;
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
        <SubmitButton label={submitLabel} icon={submitIcon} variant={submitVariant} pending={pending} />
        {extraActions}
        {state && <ResultMessage key={state.at} result={state} />}
      </div>
    </form>
  );
}

/** The result of a save, marked by icon and wording as well as colour. */
function ResultMessage({ result }: { result: ActionResult }) {
  const Icon = result.ok ? STATE_ICONS.success : STATE_ICONS.error;
  return (
    <p
      role={result.ok ? "status" : "alert"}
      className={cn("enter-rise flex items-start gap-1.5 text-sm", result.ok ? "text-tone-success-fg" : "text-tone-danger-fg")}
    >
      <Icon className="mt-0.5 size-4 shrink-0" />
      <span>{result.ok ? (result.message ?? "Saved.") : result.error}</span>
    </p>
  );
}

/**
 * Submit with a pending state that never changes the button's width: the idle and saving faces share
 * one grid cell, so the button is as wide as the wider of the two and nothing beside it moves
 * (docs/motion/02_MOTION_SYSTEM.md §4.2). The button disables at once; the saving face appears only
 * after --delay-pending, so a quick save shows no flicker.
 */
export function SubmitButton({
  label,
  icon,
  variant,
  pending: pendingProp,
}: {
  label: string;
  icon?: ReactNode;
  variant?: "default" | "outline" | "destructive";
  pending?: boolean;
}) {
  const status = useFormStatus();
  const pending = pendingProp ?? status.pending;
  const Saving = STATE_ICONS.saving;
  const face = "col-start-1 row-start-1 inline-flex items-center justify-center gap-2 transition-opacity duration-(--duration-hover)";
  return (
    <Button type="submit" disabled={pending} aria-busy={pending || undefined} variant={variant}>
      <span className="grid">
        <span aria-hidden={pending || undefined} className={cn(face, pending && "opacity-0 delay-(--delay-pending)")}>
          {icon}
          {label}
        </span>
        <span aria-hidden={!pending || undefined} className={cn(face, pending ? "delay-(--delay-pending)" : "opacity-0")}>
          <Saving className={cn(pending && "motion-safe:animate-spin")} />
          Saving…
        </span>
      </span>
    </Button>
  );
}
