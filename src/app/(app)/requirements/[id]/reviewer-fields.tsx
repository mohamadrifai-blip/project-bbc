"use client";

import { useState } from "react";
import { TextAreaField } from "@/components/form-fields";
import { Checkbox } from "@/components/ui/checkbox";
import { DEPARTMENTS } from "@/lib/status";

/** Who reviews the quotations technically (D-05): any of the departments, or no one, with Procurement's reason. */
export function ReviewerFields() {
  const [none, setNone] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);

  return (
    <fieldset className="grid gap-2">
      <legend className="mb-1 text-sm font-medium">Technical review by</legend>
      {DEPARTMENTS.map((d) => (
        <label key={d.value} className="flex items-center gap-2 text-sm has-disabled:text-muted-foreground">
          <Checkbox
            name="reviewers"
            value={d.value}
            disabled={none}
            checked={!none && picked.includes(d.value)}
            onCheckedChange={(on) => setPicked((p) => (on ? [...p, d.value] : p.filter((v) => v !== d.value)))}
          />
          {d.label}
        </label>
      ))}
      <label className="mt-1 flex items-center gap-2 border-t pt-3 text-sm">
        <Checkbox name="no_review" value="on" checked={none} onCheckedChange={(on) => setNone(on === true)} />
        No technical review needed
      </label>
      {none && (
        <TextAreaField
          label="Why no review is needed"
          name="no_review_reason"
          required
          placeholder="Procurement takes the technical responsibility for this purchase"
        />
      )}
    </fieldset>
  );
}
