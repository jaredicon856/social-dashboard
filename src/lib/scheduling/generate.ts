import { addDays, weekdayMon0 } from "./dates";
import type { CastInfo, ISODate, PlannedItem, Scope, TemplateStep } from "./types";

const PLACEHOLDER = /\[[^\]]+\]/g;

/** Unresolved [bracketed] text left in a string. */
export function findPlaceholders(text: string | null | undefined): string[] {
  return text ? text.match(PLACEHOLDER) ?? [] : [];
}

/** Only [Name] is filled automatically. Everything else needs a human. */
export function fillName(text: string | null | undefined, name?: string): string | null {
  if (text == null) return null;
  return name ? text.replace(/\[Name\]/g, name) : text;
}

function toItem(step: TemplateStep, scope: Scope, date: ISODate, cast?: CastInfo, titleSuffix = ""): PlannedItem {
  const name = cast?.name;
  const label = fillName(step.calendarLabel, name);
  return {
    stepId: step.id,
    scope,
    itemKind: step.itemKind,
    title: (step.itemKind === "post" && label ? label : fillName(step.step, name)!) + titleSuffix,
    date,
    phase: step.phase ?? null,
    postType: step.postType ?? null,
    mix: step.mix ?? null,
    goal: step.goal ?? null,
    basePlacement: step.placement ?? null,
    placement: step.placement ?? null,
    placementAutoMoved: false,
    platforms: step.platforms,
    ownerText: step.ownerText ?? null,
    hook: fillName(step.hook, name),
    cta: fillName(step.cta, name),
    sourceFootage: step.sourceFootage ?? null,
    sopRef: step.sopRef ?? null,
    notes: step.notes ?? null,
    castMemberName: name,
  };
}

const byDateThenPosition = (steps: TemplateStep[]) => {
  const pos = new Map(steps.map((s) => [s.id, s.position]));
  return (a: PlannedItem, b: PlannedItem) =>
    a.date.localeCompare(b.date) || (pos.get(a.stepId) ?? 0) - (pos.get(b.stepId) ?? 0);
};

/** Episode date + each step's offset. Optional steps are skipped unless the cast member opts in. */
export function generateCastCycle(steps: TemplateStep[], episodeDate: ISODate, cast: CastInfo): PlannedItem[] {
  return steps
    .filter((s) => s.offsetDays != null)
    .filter((s) => !s.optional || cast.includeOptional)
    .map((s) => toItem(s, "cast", addDays(episodeDate, s.offsetDays!), cast))
    .sort(byDateThenPosition(steps));
}

export interface RevealOptions {
  /** Weekdays reveals may go out on, 0 = Monday. Default Wednesday (the sheet's suggested slot). */
  revealWeekdays?: number[];
}

/**
 * Cohort start + offset. A repeatPerMember step becomes one post per cast member, placed on the
 * allowed weekdays from its start date up to the day before the cohort starts. Members that do not
 * fit come back in warnings instead of being dropped silently.
 */
export function generateCohortReveals(
  steps: TemplateStep[],
  cohortStart: ISODate,
  members: CastInfo[] = [],
  opts: RevealOptions = {},
): { items: PlannedItem[]; warnings: string[] } {
  const weekdays = opts.revealWeekdays ?? [2];
  const warnings: string[] = [];
  const items: PlannedItem[] = [];
  for (const s of steps) {
    if (s.offsetDays == null) continue;
    const start = addDays(cohortStart, s.offsetDays);
    if (!s.repeatPerMember || members.length === 0) {
      items.push(toItem(s, "cohort", start));
      continue;
    }
    const lastDay = addDays(cohortStart, -1);
    const slots: ISODate[] = [];
    for (let d = start; d <= lastDay; d = addDays(d, 1)) {
      if (weekdays.includes(weekdayMon0(d))) slots.push(d);
    }
    members.forEach((m, i) => {
      if (i < slots.length) {
        items.push(toItem(s, "cohort", slots[i], m, ""));
      } else {
        warnings.push(`No reveal slot left for ${m.name}: ${slots.length} slots before ${cohortStart}.`);
      }
    });
  }
  return { items: items.sort(byDateThenPosition(steps)), warnings };
}

/** One post per template row per week, on the row's weekday, for N weeks from a Monday. */
export function generateOrganic(steps: TemplateStep[], startMonday: ISODate, weeks: number): PlannedItem[] {
  if (weekdayMon0(startMonday) !== 0) throw new Error(`Organic start ${startMonday} is not a Monday`);
  const out: PlannedItem[] = [];
  for (let w = 0; w < weeks; w++) {
    for (const s of steps) {
      if (s.weekday == null) continue;
      out.push(toItem(s, "organic", addDays(startMonday, w * 7 + s.weekday)));
    }
  }
  return out.sort(byDateThenPosition(steps));
}
