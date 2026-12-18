import { countryFlag, countryName } from "@/lib/countries";

/** A country as flag and name, from its ISO code. */
export function Country({ code }: { code: string | null | undefined }) {
  if (!code) return <>—</>;
  return (
    <span className="whitespace-nowrap">
      <span aria-hidden className="mr-1.5">{countryFlag(code)}</span>
      {countryName(code)}
    </span>
  );
}
