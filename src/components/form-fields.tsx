import type { ComponentProps, ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

const controlClass =
  "w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50";

/** `className` styles the field's wrapper; `inputClassName` styles the input itself (e.g. `uppercase`, which must not reach the label). */
export function Field({ label, name, hint, className, inputClassName, ...props }: { label: string; name: string; hint?: ReactNode; inputClassName?: string } & ComponentProps<typeof Input>) {
  return (
    <div className={cn("grid gap-1.5", className)}>
      <Label htmlFor={props.id ?? name}>{label}</Label>
      <Input id={props.id ?? name} name={name} className={inputClassName} {...props} />
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function TextAreaField({ label, name, className, ...props }: { label: string; name: string } & ComponentProps<"textarea">) {
  return (
    <div className={cn("grid gap-1.5", className)}>
      <Label htmlFor={props.id ?? name}>{label}</Label>
      <textarea id={props.id ?? name} name={name} rows={3} className={cn(controlClass, "py-2")} {...props} />
    </div>
  );
}

export type Option = { value: string; label: string };

export function SelectField({
  label,
  name,
  options,
  placeholder,
  className,
  ...props
}: { label: string; name: string; options: Option[]; placeholder?: string } & ComponentProps<"select">) {
  return (
    <div className={cn("grid gap-1.5", className)}>
      <Label htmlFor={props.id ?? name}>{label}</Label>
      <NativeSelect id={props.id ?? name} name={name} options={options} placeholder={placeholder} {...props} />
    </div>
  );
}

/** Native select (keeps form submission and keyboard/mobile behaviour), styled to match `Input`. */
export function NativeSelect({ options, placeholder, className, ...props }: { options: Option[]; placeholder?: string } & ComponentProps<"select">) {
  return (
    <div className={cn("relative", className)}>
      <select
        className="h-9 w-full min-w-0 appearance-none rounded-md border border-input bg-transparent py-1 pr-9 pl-3 text-sm shadow-xs transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 dark:bg-input/30"
        {...props}
      >
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
      <ChevronDown aria-hidden className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground" />
    </div>
  );
}
