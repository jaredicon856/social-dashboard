/** Names and colors the team can change in Settings. The values stored on posts never change, only what the screens call them. */
export type KindKey = "speaker" | "reveal" | "organic" | "story" | "reshare" | "task";

export interface Labels {
  kinds: Record<KindKey, { label: string; color: string }>;
  mix: Record<"Speaker" | "Brand" | "Inspiration", string>;
  goal: Record<"Grow" | "Apply", string>;
  placement: Record<"Feed" | "Story" | "Reshare", string>;
  itemKind: { post: string; task: string };
  phases: { name: string; color: string }[];
}

export const DEFAULT_LABELS: Labels = {
  kinds: {
    speaker: { label: "Spotlight", color: "#8e3b90" },
    reveal: { label: "Cast reveal", color: "#0e97b8" },
    organic: { label: "Organic feed", color: "#c8895a" },
    story: { label: "Story", color: "#3b64b0" },
    reshare: { label: "Reshare", color: "#6f8450" },
    task: { label: "Task", color: "#8c8a99" },
  },
  mix: { Speaker: "Speaker", Brand: "Brand", Inspiration: "Inspiration" },
  goal: { Grow: "Grow", Apply: "Apply" },
  placement: { Feed: "Feed", Story: "Story", Reshare: "Reshare" },
  itemKind: { post: "A post", task: "An internal task" },
  phases: [
    { name: "Prep", color: "#9bb9b6" },
    { name: "Approve", color: "#c9a227" },
    { name: "Pre-episode / Press", color: "#8e3b90" },
    { name: "Episode", color: "#0e97b8" },
    { name: "Post-episode", color: "#7aa7a3" },
    { name: "Upsell", color: "#8c867a" },
    { name: "Review", color: "#8c867a" },
  ],
};

const text = (v: unknown, fallback: string) => (typeof v === "string" && v.trim() ? v.trim() : fallback);

/** Fill any gap with the defaults, so a half-saved setting can't blank a screen. */
export function mergeLabels(raw: unknown): Labels {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<Record<keyof Labels, Record<string, unknown>>>;
  const d = DEFAULT_LABELS;
  const kinds = { ...d.kinds };
  for (const k of Object.keys(kinds) as KindKey[]) {
    const v = (r.kinds?.[k] ?? {}) as { label?: unknown; color?: unknown };
    kinds[k] = { label: text(v.label, d.kinds[k].label), color: text(v.color, d.kinds[k].color) };
  }
  const pick = <T extends string>(src: Record<string, unknown> | undefined, base: Record<T, string>) =>
    Object.fromEntries((Object.keys(base) as T[]).map((k) => [k, text(src?.[k], base[k])])) as Record<T, string>;
  const phases = Array.isArray(r.phases)
    ? (r.phases as unknown as { name?: unknown; color?: unknown }[])
        .map((p) => ({ name: text(p?.name, ""), color: text(p?.color, "#8c867a") }))
        .filter((p) => p.name)
    : d.phases;
  return {
    kinds, mix: pick(r.mix, d.mix), goal: pick(r.goal, d.goal), placement: pick(r.placement, d.placement),
    itemKind: pick(r.itemKind, d.itemKind), phases: phases.length ? phases : d.phases,
  };
}
