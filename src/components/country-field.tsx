"use client";

import { ChevronDown } from "lucide-react";
import { useId, useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { COUNTRIES, countryFlag, countryName } from "@/lib/countries";
import { cn } from "@/lib/utils";

/**
 * Country picker: type to search by name or code, choose with the mouse or arrow keys.
 * Submits the ISO code as `name`; the visible text is only for the person.
 */
export function CountryField({
  label = "Country",
  name = "country_code",
  defaultValue,
  required,
  className,
}: {
  label?: string;
  name?: string;
  defaultValue?: string | null;
  required?: boolean;
  className?: string;
}) {
  const id = useId();
  const [value, setValue] = useState(defaultValue?.toUpperCase() ?? "");
  const [query, setQuery] = useState<string | null>(null); // null: showing the chosen country, not editing
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const results = useMemo(() => {
    const q = (query ?? "").trim().toLowerCase();
    if (!q) return COUNTRIES;
    const hits = COUNTRIES.filter((c) => c.name.toLowerCase().includes(q) || c.code.toLowerCase() === q);
    return hits.sort((a, b) => Number(b.name.toLowerCase().startsWith(q) || b.code.toLowerCase() === q) - Number(a.name.toLowerCase().startsWith(q) || a.code.toLowerCase() === q));
  }, [query]);

  const shown = value ? `${countryFlag(value)}  ${countryName(value)} (${value})` : "";

  function choose(code: string) {
    setValue(code);
    setQuery(null);
    setOpen(false);
  }

  return (
    <div className={cn("relative grid gap-1.5", className)}>
      <Label htmlFor={id}>{label}</Label>
      <input type="hidden" name={name} value={value} />
      <div className="relative">
        <Input
          id={id}
          role="combobox"
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={open && results[active] ? `${id}-${results[active].code}` : undefined}
          autoComplete="off"
          required={required}
          placeholder="Search country"
          value={query ?? shown}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onBlur={() => {
            if (query !== null && query.trim() === "") setValue("");
            setQuery(null);
            setOpen(false);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              setOpen(true);
              setActive((i) => Math.min(results.length - 1, Math.max(0, i + (e.key === "ArrowDown" ? 1 : -1))));
            } else if (e.key === "Enter" && open && results[active]) {
              e.preventDefault();
              choose(results[active].code);
            } else if (e.key === "Escape" && open) {
              e.stopPropagation();
              setQuery(null);
              setOpen(false);
            }
          }}
          className="pr-9"
        />
        <ChevronDown aria-hidden className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground" />
      </div>
      {open && (
        <ul
          id={`${id}-list`}
          role="listbox"
          aria-label={label}
          className="absolute top-full z-50 mt-1 max-h-56 w-full overflow-auto rounded-md border bg-background py-1 text-sm shadow-md"
        >
          {results.length === 0 && <li className="px-3 py-2 text-muted-foreground">No country found.</li>}
          {results.map((c, i) => (
            <li
              key={c.code}
              id={`${id}-${c.code}`}
              role="option"
              aria-selected={c.code === value}
              // mousedown, not click: the input must not lose focus (and close the list) first.
              onMouseDown={(e) => {
                e.preventDefault();
                choose(c.code);
              }}
              onMouseMove={() => setActive(i)}
              className={cn("flex cursor-pointer items-center gap-2 px-3 py-1.5", i === active && "bg-accent", c.code === value && "font-medium")}
            >
              <span aria-hidden>{c.flag}</span>
              {c.name}
              <span className="ml-auto text-xs text-muted-foreground">{c.code}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
