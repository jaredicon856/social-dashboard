"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { AlertTriangle } from "lucide-react";
import { btn } from "./ui";

/** A pop-up that asks once before something is deleted for good. */
export function ConfirmDelete({ open, onOpenChange, what, busy, onConfirm }: { open: boolean; onOpenChange: (o: boolean) => void; what: string; busy?: boolean; onConfirm: () => void }) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[80] bg-black/40" />
        <Dialog.Content aria-describedby="confirm-delete-desc" className="fixed z-[90] left-1/2 top-1/2 w-[min(440px,92vw)] -translate-x-1/2 -translate-y-1/2 rounded-[24px] bg-bg p-6 shadow-xl outline-none">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-hot-soft text-hot"><AlertTriangle size={20} /></span>
            <div>
              <Dialog.Title className="display text-xl font-semibold">Are you sure you want to delete?</Dialog.Title>
              <p id="confirm-delete-desc" className="mt-1.5 text-sm text-muted">{what} You cannot undo this action.</p>
            </div>
          </div>
          <div className="mt-6 flex justify-end gap-2">
            <button type="button" onClick={() => onOpenChange(false)} className={btn.small}>Cancel</button>
            <button type="button" disabled={busy} onClick={onConfirm} className="h-10 rounded-xl bg-hot px-5 text-sm font-bold text-white disabled:opacity-50">{busy ? "Deleting…" : "Yes, delete"}</button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
