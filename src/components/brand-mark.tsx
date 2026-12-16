/** Small product mark: a ledger page with a tick. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className}>
      <rect x="3" y="2.5" width="18" height="19" rx="4" className="fill-primary" />
      <path d="M7.5 8h9M7.5 12h5" stroke="white" strokeWidth="1.6" strokeLinecap="round" opacity="0.7" />
      <path d="m12.5 16 1.8 1.8 3.4-3.6" stroke="white" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
