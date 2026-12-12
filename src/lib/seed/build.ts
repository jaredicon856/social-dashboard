import speaker from "../../../data/seed/speaker_cycle.json";
import organicJson from "../../../data/seed/organic_week.json";
import cohortJson from "../../../data/seed/cohort_reveal.json";
import castJson from "../../../data/seed/cast_members.json";
import {
  applyStoryRule, generateCastCycle, generateCohortReveals, generateOrganic,
  type PlannedItem, type Platform, type TemplateStep,
} from "../scheduling";
import type { CastRow, CohortRow, CycleRow, PlatformRow, PostRow, SeasonRow, StepRow, TemplateRow } from "../types";

/* Deterministic ids so the same seed gives the same rows every time. */
let n = 0;
const uid = (prefix: string) => {
  n += 1;
  return `${prefix}-0000-4000-8000-${String(n).padStart(12, "0")}`;
};

type Raw = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const DEFAULT_TIMES = { feed: "12:00", story: "18:00", youtube: "17:00", reshare: "18:00" };

function stepRow(templateId: string, prefix: string, r: Raw): StepRow {
  return {
    id: uid(prefix), template_id: templateId, position: r.position, step: r.step, item_kind: r.item_kind,
    offset_days: r.offset_days ?? null, weekday: r.weekday ?? null, phase: r.phase ?? null, post_type: r.post_type ?? null,
    mix: r.mix ?? null, goal: r.goal ?? null, placement: r.placement ?? null, platforms: r.platforms ?? [],
    owner_text: r.owner_text ?? null, hook: r.hook ?? null, cta: r.cta ?? null, source_footage: r.source_footage ?? null,
    sop_ref: r.sop_ref ?? null, notes: r.notes ?? null, optional: r.optional ?? false,
    repeat_per_member: r.repeat_per_member ?? false, calendar_label: r.calendar_label ?? null,
  };
}

export const toEngineStep = (s: StepRow): TemplateStep => ({
  id: s.id, position: s.position, step: s.step, itemKind: s.item_kind, offsetDays: s.offset_days, weekday: s.weekday,
  phase: s.phase, postType: s.post_type, mix: s.mix, goal: s.goal, placement: s.placement, platforms: s.platforms,
  ownerText: s.owner_text, hook: s.hook, cta: s.cta, sourceFootage: s.source_footage, sopRef: s.sop_ref, notes: s.notes,
  optional: s.optional, repeatPerMember: s.repeat_per_member, calendarLabel: s.calendar_label,
});

export function platformRows(postId: string, platforms: Platform[], platformText: string | null): PlatformRow[] {
  const t = (platformText ?? "").toLowerCase();
  return platforms.map((p) => {
    let format: string | null = null;
    if (p === "instagram") format = /reel/.test(t) ? "reel" : /carousel/.test(t) ? "carousel" : /story/.test(t) ? "story" : null;
    if (p === "youtube") format = /short/.test(t) ? "short" : /full|\(full\)/.test(t) ? "full" : null;
    return { id: uid("aaaaaaaa"), post_id: postId, platform: p, format, caption: null, yt_title: null, yt_description: null, yt_tags: null, yt_playlist: null };
  });
}

export function timeFor(item: Pick<PlannedItem, "itemKind" | "placement" | "platforms">, t = DEFAULT_TIMES): string | null {
  if (item.itemKind === "task") return null;
  if (item.placement === "Story") return t.story;
  if (item.placement === "Reshare") return t.reshare;
  if (item.platforms.length === 1 && item.platforms[0] === "youtube") return t.youtube;
  return t.feed;
}

export function postRow(item: PlannedItem, ctx: { cycleId: string; castId: string | null; cohortId: string | null; platformText: string | null }) {
  const postId = uid("bbbbbbbb");
  const row: PostRow = {
    id: postId, cycle_id: ctx.cycleId, template_step_id: item.stepId, cast_member_id: ctx.castId, cohort_id: ctx.cohortId,
    item_kind: item.itemKind, title: item.title, post_type: item.postType, phase: item.phase, mix: item.mix, goal: item.goal,
    base_placement: item.basePlacement, placement: item.placement, placement_auto_moved: item.placementAutoMoved,
    scheduled_date: item.date, scheduled_time: timeFor(item), timezone: "America/Chicago", date_locked: false, status: "Idea",
    owner_text: item.ownerText, owner_emails: [], hook: item.hook, cta: item.cta, source_footage: item.sourceFootage,
    sop_ref: item.sopRef, notes: item.notes, tags: [], collaborators: [], manual_post: true, live_url: null,
    approved_by: null, approved_at: null, rejection_reason: null, rejected_by: null, rejected_at: null, hashtag_set_id: null,
  };
  return { row, platforms: item.itemKind === "post" ? platformRows(postId, item.platforms, ctx.platformText) : [] };
}

export function buildSeed() {
  n = 0;
  const seasons: SeasonRow[] = [
    { id: uid("11111111"), name: "Season 1", number: 1 },
    { id: uid("11111111"), name: "Season 2", number: 2 },
  ];
  const cohorts: CohortRow[] = [
    { id: uid("22222222"), season_id: seasons[0].id, name: "Cohort 1", start_date: null, start_date_confirmed: false },
    { id: uid("22222222"), season_id: seasons[1].id, name: cohortJson.cohort.name, start_date: cohortJson.cohort.start_date, start_date_confirmed: false },
  ];
  const templates: TemplateRow[] = [
    { id: uid("33333333"), kind: "speaker_cycle", name: speaker.name, config: {} },
    { id: uid("33333333"), kind: "organic_week", name: organicJson.name, config: organicJson.config },
    { id: uid("33333333"), kind: "cohort_reveal", name: cohortJson.name, config: {} },
  ];
  const steps: StepRow[] = [
    ...speaker.steps.map((r) => stepRow(templates[0].id, "44444444", r)),
    ...organicJson.steps.map((r) => stepRow(templates[1].id, "44444444", r)),
    ...cohortJson.steps.map((r) => stepRow(templates[2].id, "44444444", r)),
  ];
  const textOf = (rows: Raw[], step: StepRow) => rows.find((r) => r.position === step.position)?.platform_text ?? null;
  const stepsOf = (tid: string) => steps.filter((s) => s.template_id === tid);

  const cast: CastRow[] = [];
  const cycles: CycleRow[] = [];
  const posts: PostRow[] = [];
  const platforms: PlatformRow[] = [];

  // Cast members and their speaker cycles
  for (const c of castJson) {
    const row: CastRow = {
      id: uid("55555555"), name: c.name, business: null, season_id: seasons[c.season - 1].id, cohort_id: cohorts[c.season - 1].id,
      episode_date: c.episode_date, episode_date_confirmed: c.episode_date_confirmed, handles: {},
    };
    cast.push(row);
    const cycle: CycleRow = { id: uid("66666666"), kind: "cast", template_id: templates[0].id, cast_member_id: row.id, cohort_id: null, anchor_date: c.episode_date, repeat_weeks: null };
    cycles.push(cycle);
    const tsteps = stepsOf(templates[0].id);
    for (const item of generateCastCycle(tsteps.map(toEngineStep), c.episode_date, { name: c.name, season: c.season })) {
      const st = tsteps.find((s) => s.id === item.stepId)!;
      const p = postRow(item, { cycleId: cycle.id, castId: row.id, cohortId: null, platformText: textOf(speaker.steps, st) });
      posts.push(p.row); platforms.push(...p.platforms);
    }
  }

  // Cohort 2 reveals
  const rcycle: CycleRow = { id: uid("66666666"), kind: "cohort", template_id: templates[2].id, cast_member_id: null, cohort_id: cohorts[1].id, anchor_date: cohortJson.cohort.start_date, repeat_weeks: null };
  cycles.push(rcycle);
  const rsteps = stepsOf(templates[2].id);
  for (const item of generateCohortReveals(rsteps.map(toEngineStep), cohortJson.cohort.start_date).items) {
    const st = rsteps.find((s) => s.id === item.stepId)!;
    const p = postRow(item, { cycleId: rcycle.id, castId: null, cohortId: cohorts[1].id, platformText: textOf(cohortJson.steps, st) });
    posts.push(p.row); platforms.push(...p.platforms);
  }

  // Organic weekly, with the Story rule applied against every cast post
  const ocycle: CycleRow = { id: uid("66666666"), kind: "organic", template_id: templates[1].id, cast_member_id: null, cohort_id: null, anchor_date: organicJson.config.start_week, repeat_weeks: organicJson.config.repeat_weeks };
  cycles.push(ocycle);
  const osteps = stepsOf(templates[1].id);
  const organic = generateOrganic(osteps.map(toEngineStep), organicJson.config.start_week, organicJson.config.repeat_weeks);
  const castItems = posts.filter((p) => cycles.find((c) => c.id === p.cycle_id)?.kind === "cast" && p.item_kind === "post");
  const ruled = applyStoryRule(
    [
      ...castItems.map((p) => ({ scope: "cast" as const, itemKind: p.item_kind, date: p.scheduled_date, basePlacement: p.base_placement, placement: p.placement, placementAutoMoved: false, key: "" })),
      ...organic.map((o) => ({ ...o, key: o.stepId })),
    ],
    { enabled: true },
  ).filter((i) => i.scope === "organic") as unknown as (PlannedItem & { key: string })[];
  for (const item of ruled) {
    const st = osteps.find((s) => s.id === item.stepId)!;
    const p = postRow(item, { cycleId: ocycle.id, castId: null, cohortId: null, platformText: textOf(organicJson.steps, st) });
    posts.push(p.row); platforms.push(...p.platforms);
  }

  return { seasons, cohorts, cast, templates, steps, cycles, posts, platforms };
}
