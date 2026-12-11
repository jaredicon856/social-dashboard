"use client";

import { useState } from "react";
import Link from "next/link";
import { CircleHelp } from "lucide-react";
import { HELP } from "@/lib/help";
import { Modal } from "./SeasonTools";

export function HelpButton({ k }: { k: string }) {
  const [open, setOpen] = useState(false);
  const h = HELP[k];
  if (!h) return null;
  return (
    <Modal title={h.title} open={open} setOpen={setOpen}
      trigger={<button aria-label={`Help: ${h.title}`} className="grid size-9 place-items-center rounded-full border border-line bg-surface text-muted hover:text-accent"><CircleHelp size={18} /></button>}>
      <div className="space-y-3 text-[15px] leading-relaxed text-ink/85">
        {h.body.map((p) => <p key={p}>{p}</p>)}
      </div>
      <Link href="/help" onClick={() => setOpen(false)} className="mt-5 inline-block text-sm font-bold text-accent">Open the full guide</Link>
    </Modal>
  );
}
