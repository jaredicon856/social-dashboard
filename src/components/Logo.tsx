import Image from "next/image";

/** The Speaker Island lockup. `compact` shows only the leaf mark. */
export function Logo({ height = 44, compact = false }: { height?: number; compact?: boolean }) {
  if (compact) return <Image src="/brand/mark.png" alt="Speaker Island" width={Math.round(height * 1)} height={height} priority />;
  return (
    <span className="inline-flex items-center gap-2.5">
      <Image src="/brand/speaker-island.png" alt="Speaker Island" width={Math.round(height * 1.93)} height={height} priority />
      <span className="rounded-full bg-ink px-2 py-[3px] text-[9.5px] font-bold uppercase tracking-[.16em] text-white">Social</span>
    </span>
  );
}
