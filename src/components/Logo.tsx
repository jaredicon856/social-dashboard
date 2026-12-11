/** Placeholder wordmark. Replace with the Speaker Island logo when it arrives. */
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
        <circle cx="16" cy="16" r="16" fill="var(--accent)" />
        <circle cx="21" cy="11" r="4.2" fill="var(--sun)" />
        <path d="M3 22c4-3.5 8-3.5 13 0s9 3.5 13 0v10H3z" fill="var(--bg)" opacity=".92" />
      </svg>
      <span className="display text-[17px] font-semibold leading-none">
        Speaker Island<span className="block text-[10px] font-sans font-semibold uppercase tracking-[.16em] text-muted mt-1">Social</span>
      </span>
    </span>
  );
}
