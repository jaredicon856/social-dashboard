import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { TemplateStep } from "../types";

/* eslint-disable @typescript-eslint/no-explicit-any */
const seed = (f: string) => JSON.parse(readFileSync(join(process.cwd(), "data/seed", f), "utf8"));

function toSteps(raw: any[], prefix: string): TemplateStep[] {
  return raw.map((r) => ({
    id: `${prefix}${r.position}`,
    position: r.position,
    step: r.step,
    itemKind: r.item_kind,
    offsetDays: r.offset_days ?? null,
    weekday: r.weekday ?? null,
    phase: r.phase,
    postType: r.post_type,
    mix: r.mix,
    goal: r.goal,
    placement: r.placement,
    platforms: r.platforms,
    ownerText: r.owner_text,
    hook: r.hook,
    cta: r.cta,
    sourceFootage: r.source_footage,
    sopRef: r.sop_ref,
    notes: r.notes,
    optional: r.optional ?? false,
    repeatPerMember: r.repeat_per_member ?? false,
    calendarLabel: r.calendar_label,
  }));
}

export const speakerSteps = toSteps(seed("speaker_cycle.json").steps, "sp");
export const organic = seed("organic_week.json");
export const organicSteps = toSteps(organic.steps, "or");
export const cohort = seed("cohort_reveal.json");
export const cohortSteps = toSteps(cohort.steps, "co");
