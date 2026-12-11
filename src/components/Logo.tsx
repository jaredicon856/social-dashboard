import Image from "next/image";

/**
 * Speaker Island lockup, built as live text so it has no cut-out halo and stays sharp on any
 * background: Archivo for SPEAKER, Great Vibes for Island, the leaf from the brand mark.
 * `height` is the overall height in px.
 */
export function Logo({ height = 44, compact = false, badge = true }: { height?: number; compact?: boolean; badge?: boolean }) {
  if (compact) return <Image src="/brand/mark.png" alt="Speaker Island" width={height} height={height} priority />;
  const fs = height * 0.4; // 1em unit for the wordmark
  return (
    <span className="inline-flex items-center gap-2.5" role="img" aria-label="Speaker Island">
      <span className="relative inline-block select-none leading-none" style={{ fontSize: fs, paddingTop: "0.62em", paddingBottom: "0.62em", paddingRight: "0.05em" }}>
        <Image src="/brand/mark.png" alt="" width={100} height={100} priority aria-hidden
          className="absolute" style={{ height: "0.6em", width: "0.6em", top: 0, left: "calc(50% - 0.3em)" }} />
        <span className="brand-text block font-black tracking-[.005em]" style={{ fontFamily: "var(--font-display)", fontSize: "1em", lineHeight: 1, fontWeight: 900 }}>SPEAKER</span>
        <span aria-hidden className="absolute whitespace-nowrap" style={{ fontFamily: "'Great Vibes', cursive", color: "#0e97b8", fontSize: "1.28em", lineHeight: 1, left: "18%", bottom: "-0.06em" }}>Island</span>
      </span>
      {badge && <span className="rounded-full bg-ink px-2 py-[3px] text-[9.5px] font-bold uppercase tracking-[.16em] text-white">Social</span>}
    </span>
  );
}
