"use client";

import { createContext, useContext, useEffect } from "react";
import { DEFAULT_LABELS, type Labels } from "@/lib/labels";

const Ctx = createContext<Labels>(DEFAULT_LABELS);

/** Hands the team's custom names and colors to every client component. */
export function LabelsProvider({ labels, children }: { labels: Labels; children: React.ReactNode }) {
  // Dots and chips read their color from these variables. Set them on the page root so dialogs pick them up too.
  useEffect(() => {
    for (const [k, v] of Object.entries(labels.kinds)) document.documentElement.style.setProperty(`--t-${k}`, v.color);
  }, [labels]);
  return <Ctx.Provider value={labels}>{children}</Ctx.Provider>;
}

export const useLabels = () => useContext(Ctx);
