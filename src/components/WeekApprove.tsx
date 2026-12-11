"use client";

import { useState, useTransition } from "react";
import { Check } from "lucide-react";
import { approveWeek } from "@/lib/actions";
import { btn } from "./ui";

export function WeekApprove({ from, to, count, disabled }: { from: string; to: string; count: number; disabled?: boolean }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <div className="flex items-center gap-3">
      <button
        disabled={pending || count === 0 || disabled}
        onClick={() => start(async () => { const r = await approveWeek(from, to); setMsg(r.ok ? "Approved." : r.error ?? ""); })}
        className={btn.ink}
      >
        <Check size={16} /> {pending ? "Approving…" : "Approve this week"}
      </button>
      {msg && <span role="status" className="text-sm text-muted">{msg}</span>}
    </div>
  );
}
