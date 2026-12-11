/** Shown instantly while a page fetches its data, so clicks always feel immediate. */
export default function Loading() {
  const bar = "animate-pulse rounded-2xl bg-black/[.06]";
  return (
    <div aria-busy="true" aria-label="Loading" className="space-y-6">
      <div className="space-y-2.5">
        <div className={`${bar} h-4 w-40`} />
        <div className={`${bar} h-10 w-72`} />
      </div>
      <div className={`${bar} h-44`} />
      <div className="grid gap-6 lg:grid-cols-[1.25fr_1fr]">
        <div className="space-y-4"><div className={`${bar} h-20`} /><div className={`${bar} h-32`} /><div className={`${bar} h-24`} /></div>
        <div className="space-y-4"><div className={`${bar} h-40`} /><div className={`${bar} h-36`} /></div>
      </div>
    </div>
  );
}
