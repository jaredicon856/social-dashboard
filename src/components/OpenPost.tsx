"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

/** Opens the post editor as a side panel over whatever screen you're on. */
export function useOpenPost() {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  return (id: string) => {
    const next = new URLSearchParams(params.toString());
    next.set("post", id);
    router.push(`${path}?${next.toString()}`, { scroll: false });
  };
}

export function OpenPost({ id, className, children, label }: { id: string; className?: string; children: React.ReactNode; label?: string }) {
  const open = useOpenPost();
  return (
    <button type="button" onClick={() => open(id)} aria-label={label} className={className}>
      {children}
    </button>
  );
}
