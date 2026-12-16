import type { ComponentProps, ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

const controlClass =
  "w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50";

export function Field({ label, name, hint, className, ...props }: { label: string; name: string; hint?: ReactNode } & ComponentProps<typeof Input>) {
  return (
    <div className={cn("grid gap-1.5", className)}>
      <Label htmlFor={props.id ?? name}>{label}</Label>
      <Input id={props.id ?? name} name={name} {...props} />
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

export function NativeSelect({ options, placeholder, className, ...props }: { options: Option[]; placeholder?: string } & ComponentProps<"select">) {
  return (
    <select className={cn(controlClass, "h-9", className)} {...props}>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((o) => (
        <option key={o.value} value={o.value}>{o.label}</option>
      ))}
    </select>
  );
}
