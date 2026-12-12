"use client";

import { createContext, useContext, useEffect } from "react";
import { DEFAULT_LABELS, type Labels } from "@/lib/labels";

const Ctx = createContext<Labels>(DEFAULT_LABELS);
const PeopleCtx = createContext<Record<string, string>>({});
const TypesCtx = createContext<string[]>([]);

/** Hands the team's custom names and colors to every client component. */
export function LabelsProvider({ labels, people = {}, contentTypes = [], children }: { labels: Labels; people?: Record<string, string>; contentTypes?: string[]; children: React.ReactNode }) {
  // Dots and chips read their color from these variables. Set them on the page root so dialogs pick them up too.
  useEffect(() => {
    for (const [k, v] of Object.entries(labels.kinds)) document.documentElement.style.setProperty(`--t-${k}`, v.color);
  }, [labels]);
  return <Ctx.Provider value={labels}><PeopleCtx.Provider value={people}><TypesCtx.Provider value={contentTypes}>{children}</TypesCtx.Provider></PeopleCtx.Provider></Ctx.Provider>;
}

export const useLabels = () => useContext(Ctx);

/** Turns an email into the team member's name from Settings. Falls back to the part before the @. */
export function usePeople() {
  const people = useContext(PeopleCtx);
  return (email: string | null | undefined) => (email ? people[email.toLowerCase()] ?? email.split("@")[0].replace(/^./, (c) => c.toUpperCase()) : "");
}

/** The shared list of content types from Settings. */
export const useContentTypes = () => useContext(TypesCtx);
