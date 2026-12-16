"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { revealCredential } from "./actions";

/** Shows a stored secret on request. Each reveal is audited by the database (D-23). */
export function RevealSecret({ credentialId }: { credentialId: string }) {
  const [secret, setSecret] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (secret !== null) {
    return (
      <span className="flex flex-wrap items-center gap-2">
        <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs break-all select-all">{secret}</code>
        <Button type="button" variant="outline" size="sm" onClick={() => setSecret(null)}>Hide</Button>
      </span>
    );
  }
  return (
    <span className="flex flex-wrap items-center gap-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const r = await revealCredential(credentialId);
            if ("secret" in r) {
              setSecret(r.secret);
              setError(null);
            } else setError(r.error);
          })
        }
      >
        {pending ? "Revealing…" : "Reveal"}
      </Button>
      {error && <span role="alert" className="text-xs text-destructive">{error}</span>}
    </span>
  );
}
