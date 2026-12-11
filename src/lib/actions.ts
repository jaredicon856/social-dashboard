"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { FIXTURES } from "./fixtures-flag";
import { createClient } from "./supabase/server";
import {
  applyStoryRule, canTransition, generateCastCycle, generateCohortReveals, moveByHand, onEdit, preSubmitCheck, resetToTemplate,
  rescheduleCycle, type EditedField, type Platform, type Status,
} from "./scheduling";
import { toEngineStep, timeFor } from "./seed/build";
import type { CycleRow, PlatformRow, PostRow, StepRow } from "./types";
import { DEFAULT_SETTINGS } from "./data";

export interface Result { ok: boolean; error?: string; failures?: { id: string; title: string; messages: string[] }[]; id?: string }
const fail = (error: string): Result => ({ ok: false, error });

async function db() {
  if (FIXTURES) throw new Error("Demo data is read-only.");
  return createClient();
}
async function guard<T>(fn: () => Promise<T>): Promise<T | Result> {
  try { return await fn(); } catch (e) { return fail(e instanceof Error ? e.message : "Something went wrong."); }
}
const refresh = () => revalidatePath("/", "layout");

/** Re-run the Story rule across the whole schedule after any date or setting change. */
async function recomputePlacements(sb: Awaited<ReturnType<typeof db>>) {
  const [{ data: posts }, { data: cycles }, { data: s }] = await Promise.all([
    sb.from("social_posts").select("id,cycle_id,item_kind,scheduled_date,base_placement,placement,placement_auto_moved").limit(5000),
    sb.from("social_cycles").select("id,kind"),
    sb.from("social_settings").select("value").eq("key", "story_rule_enabled").maybeSingle(),
  ]);
  const kinds = new Map((cycles ?? []).map((c) => [c.id, c.kind]));
  const enabled = s?.value !== false;
  const items = (posts ?? []).map((p) => ({
    id: p.id as string, scope: (kinds.get(p.cycle_id) ?? "organic") as "cast" | "cohort" | "organic", itemKind: p.item_kind,
    date: p.scheduled_date as string, basePlacement: p.base_placement, placement: p.placement, placementAutoMoved: p.placement_auto_moved as boolean,
  }));
  const ruled = applyStoryRule(items, { enabled });
  await Promise.all(
    ruled.filter((r, i) => r.scope === "organic" && (r.placement !== items[i].placement || r.placementAutoMoved !== items[i].placementAutoMoved))
      .map((r) => sb.from("social_posts").update({ placement: r.placement, placement_auto_moved: r.placementAutoMoved }).eq("id", r.id)),
  );
}

export async function signOut() {
  if (!FIXTURES) await (await createClient()).auth.signOut();
  redirect("/login");
}

/* ---------- status and approval ---------- */

export async function transition(ids: string[], to: Status): Promise<Result> {
  return (await guard(async () => {
    const sb = await db();
    const { data: posts } = await sb.from("social_posts").select("*").in("id", ids);
    const failures: NonNullable<Result["failures"]> = [];
    const okIds: string[] = [];
    for (const p of (posts ?? []) as PostRow[]) {
      if (p.item_kind === "task" && to === "Done") { okIds.push(p.id); continue; }
      if (!canTransition(p.status, to)) { failures.push({ id: p.id, title: p.title, messages: [`Can't go from ${p.status} to ${to}.`] }); continue; }
      if (to === "Ready for approval") {
        const [{ data: pl }, { data: media }, { data: st }] = await Promise.all([
          sb.from("social_post_platforms").select("*").eq("post_id", p.id),
          sb.from("social_media").select("kind").eq("post_id", p.id),
          sb.from("social_settings").select("value").eq("key", "standing_tags").maybeSingle(),
        ]);
        const check = preSubmitCheck({
          platforms: ((pl ?? []) as PlatformRow[]).map((x) => ({ platform: x.platform, format: x.format, caption: x.caption, ytTitle: x.yt_title })),
          tags: p.tags, requiredTags: (st?.value as string[]) ?? [], hashtags: ["ok"], media: (media ?? []) as { kind: "image" }[],
          hook: p.hook, cta: p.cta, isCollab: p.collaborators.length > 0, collaborators: p.collaborators,
        });
        if (!check.ok) { failures.push({ id: p.id, title: p.title, messages: check.failures.map((f) => f.message) }); continue; }
      }
      okIds.push(p.id);
    }
    if (okIds.length) await sb.from("social_posts").update({ status: to }).in("id", okIds);
    refresh();
    return { ok: failures.length === 0, failures, error: failures.length ? `${failures.length} not moved.` : undefined } as Result;
  })) as Result;
}

export async function approveWeek(from: string, to: string): Promise<Result> {
  return (await guard(async () => {
    const sb = await db();
    const { data } = await sb.from("social_posts").select("id").eq("status", "Ready for approval").eq("item_kind", "post").gte("scheduled_date", from).lte("scheduled_date", to);
    const ids = (data ?? []).map((r) => r.id);
    if (!ids.length) return fail("Nothing is waiting for approval that week.");
    await sb.from("social_posts").update({ status: "Approved" }).in("id", ids);
    refresh();
    return { ok: true } as Result;
  })) as Result;
}

/* ---------- editing ---------- */

export async function movePost(id: string, date: string): Promise<Result> {
  return (await guard(async () => {
    const sb = await db();
    const { data: p } = await sb.from("social_posts").select("status,scheduled_date").eq("id", id).single();
    if (!p) return fail("Post not found.");
    const edit = onEdit(p.status, p.scheduled_date !== date ? ["date"] : []);
    await sb.from("social_posts").update({ ...moveByHand(date), status: edit.status }).eq("id", id);
    await recomputePlacements(sb);
    refresh();
    return { ok: true } as Result;
  })) as Result;
}

export async function resetPost(id: string): Promise<Result> {
  return (await guard(async () => {
    const sb = await db();
    const { data: p } = await sb.from("social_posts").select("template_step_id,cycle_id").eq("id", id).single();
    const [{ data: step }, { data: cycle }] = await Promise.all([
      sb.from("social_template_steps").select("*").eq("id", p?.template_step_id ?? "").maybeSingle(),
      sb.from("social_cycles").select("anchor_date").eq("id", p?.cycle_id ?? "").maybeSingle(),
    ]);
    if (!step || !cycle || step.offset_days == null) return fail("This post has no template date to reset to.");
    await sb.from("social_posts").update(resetToTemplate(toEngineStep(step as StepRow), cycle.anchor_date)).eq("id", id);
    await recomputePlacements(sb);
    refresh();
    return { ok: true } as Result;
  })) as Result;
}

export interface PostPatch {
  title?: string; scheduled_date?: string; scheduled_time?: string | null; hook?: string | null; cta?: string | null;
  notes?: string | null; owner_text?: string | null; tags?: string[]; collaborators?: string[]; live_url?: string | null;
  captions?: Record<string, { caption?: string | null; yt_title?: string | null; yt_description?: string | null }>;
}

export async function savePost(id: string, patch: PostPatch): Promise<Result> {
  return (await guard(async () => {
    const sb = await db();
    const { data: cur } = await sb.from("social_posts").select("*").eq("id", id).single();
    if (!cur) return fail("Post not found.");
    const { captions, ...fields } = patch;
    const changed: EditedField[] = [];
    if (fields.scheduled_date && fields.scheduled_date !== cur.scheduled_date) changed.push("date");
    if (fields.tags && fields.tags.join() !== cur.tags.join()) changed.push("tags");
    if (captions) {
      const { data: pl } = await sb.from("social_post_platforms").select("id,caption").eq("post_id", id);
      for (const r of pl ?? []) if (captions[r.id] && (captions[r.id].caption ?? "") !== (r.caption ?? "")) changed.push("caption");
      await Promise.all(Object.entries(captions).map(([rid, c]) => sb.from("social_post_platforms").update(c).eq("id", rid)));
    }
    const edit = onEdit(cur.status, changed);
    const update: Record<string, unknown> = { ...fields, status: edit.status };
    if (fields.scheduled_date && fields.scheduled_date !== cur.scheduled_date) update.date_locked = true;
    const { error } = await sb.from("social_posts").update(update).eq("id", id);
    if (error) return fail(error.message);
    if (changed.includes("date")) await recomputePlacements(sb);
    refresh();
    return { ok: true, error: edit.status !== cur.status ? "Edited, so it went back to Ready for approval." : undefined } as Result;
  })) as Result;
}

export async function createPost(input: {
  title: string; date: string; time?: string | null; cast_member_id?: string | null; mix?: string | null;
  placement: "Feed" | "Story" | "Reshare"; platforms: Platform[];
}): Promise<Result> {
  return (await guard(async () => {
    const sb = await db();
    if (!input.title.trim()) return fail("Give the post a title.");
    const { data, error } = await sb.from("social_posts").insert({
      title: input.title.trim(), scheduled_date: input.date, scheduled_time: input.time ?? null, cast_member_id: input.cast_member_id ?? null,
      mix: input.mix ?? null, base_placement: input.placement, placement: input.placement, date_locked: true, item_kind: "post",
    }).select("id").single();
    if (error) return fail(error.message);
    if (input.platforms.length) await sb.from("social_post_platforms").insert(input.platforms.map((p) => ({ post_id: data.id, platform: p })));
    refresh();
    return { ok: true, id: data.id } as Result;
  })) as Result;
}

/* ---------- cast members ---------- */

export async function createCast(input: { name: string; business?: string; episodeDate: string; seasonId?: string | null; cohortId?: string | null; templateId?: string | null; includeOptional?: boolean }): Promise<Result> {
  return (await guard(async () => {
    const sb = await db();
    if (!input.name.trim() || !input.episodeDate) return fail("Name and episode date are required.");
    const { data: tpl } = input.templateId
      ? await sb.from("social_templates").select("id").eq("id", input.templateId).eq("kind", "speaker_cycle").single()
      : await sb.from("social_templates").select("id").eq("kind", "speaker_cycle").eq("active", true).order("updated_at").limit(1).single();
    if (!tpl) return fail("No Speaker Cycle template found.");
    const { data: steps } = await sb.from("social_template_steps").select("*").eq("template_id", tpl.id);
    const { data: season } = input.seasonId ? await sb.from("social_seasons").select("number").eq("id", input.seasonId).single() : { data: null };
    const { data: cast, error } = await sb.from("social_cast_members").insert({
      name: input.name.trim(), business: input.business?.trim() || null, season_id: input.seasonId || null, cohort_id: input.cohortId || null, episode_date: input.episodeDate,
    }).select("id").single();
    if (error) return fail(error.message);
    const { data: cycle } = await sb.from("social_cycles").insert({ kind: "cast", template_id: tpl.id, cast_member_id: cast.id, anchor_date: input.episodeDate }).select("id").single();
    const rows = (steps ?? []) as StepRow[];
    const items = generateCastCycle(rows.map(toEngineStep), input.episodeDate, { name: input.name.trim(), season: season?.number, includeOptional: input.includeOptional });
    const { data: posts, error: pe } = await sb.from("social_posts").insert(items.map((i) => ({
      cycle_id: cycle!.id, template_step_id: i.stepId, cast_member_id: cast.id, item_kind: i.itemKind, title: i.title, post_type: i.postType, phase: i.phase,
      mix: i.mix, goal: i.goal, base_placement: i.basePlacement, placement: i.placement, scheduled_date: i.date, scheduled_time: timeFor(i),
      owner_text: i.ownerText, hook: i.hook, cta: i.cta, source_footage: i.sourceFootage, sop_ref: i.sopRef, notes: i.notes,
    }))).select("id,template_step_id,item_kind");
    if (pe) return fail(pe.message);
    const plat = (posts ?? []).filter((p) => p.item_kind === "post").flatMap((p) =>
      (items.find((i) => i.stepId === p.template_step_id)?.platforms ?? []).map((pl) => ({ post_id: p.id, platform: pl })));
    if (plat.length) await sb.from("social_post_platforms").insert(plat);
    await recomputePlacements(sb);
    refresh();
    return { ok: true, id: cast.id } as Result;
  })) as Result;
}

export async function setEpisodeDate(castId: string, date: string): Promise<Result> {
  return (await guard(async () => {
    const sb = await db();
    const { data: cycle } = await sb.from("social_cycles").select("*").eq("cast_member_id", castId).eq("kind", "cast").single();
    if (!cycle) return fail("No cycle for this cast member.");
    const [{ data: posts }, { data: steps }] = await Promise.all([
      sb.from("social_posts").select("id,template_step_id,scheduled_date,date_locked").eq("cycle_id", cycle.id),
      sb.from("social_template_steps").select("*").eq("template_id", (cycle as CycleRow).template_id),
    ]);
    const moves = rescheduleCycle(
      (posts ?? []).map((p) => ({ id: p.id, stepId: p.template_step_id, date: p.scheduled_date, dateLocked: p.date_locked })),
      ((steps ?? []) as StepRow[]).map(toEngineStep), date,
    ).filter((m) => m.changed);
    await Promise.all(moves.map((m) => sb.from("social_posts").update({ scheduled_date: m.date }).eq("id", m.id)));
    await sb.from("social_cycles").update({ anchor_date: date }).eq("id", cycle.id);
    await sb.from("social_cast_members").update({ episode_date: date, episode_date_confirmed: true }).eq("id", castId);
    await recomputePlacements(sb);
    refresh();
    return { ok: true, error: `${moves.length} posts moved.` } as Result;
  })) as Result;
}

/* ---------- media ---------- */

export async function attachMedia(postId: string, input: { path?: string; url?: string; kind: "image" | "video" | "cover" | "other"; mime?: string }): Promise<Result> {
  return (await guard(async () => {
    const sb = await db();
    const { data: p } = await sb.from("social_posts").select("status").eq("id", postId).single();
    const { error } = await sb.from("social_media").insert({ post_id: postId, storage_path: input.path ?? null, drive_url: input.url ?? null, kind: input.kind, mime: input.mime ?? null });
    if (error) return fail(error.message);
    const edit = onEdit(p?.status as Status, ["media"]);
    if (edit.status !== p?.status) await sb.from("social_posts").update({ status: edit.status }).eq("id", postId);
    refresh();
    return { ok: true } as Result;
  })) as Result;
}

export async function signedUrl(path: string): Promise<string | null> {
  if (FIXTURES) return null;
  const { data } = await (await createClient()).storage.from("social_media").createSignedUrl(path, 3600);
  return data?.signedUrl ?? null;
}

/* ---------- settings and team ---------- */

export async function updateSetting(key: keyof typeof DEFAULT_SETTINGS, value: unknown): Promise<Result> {
  return (await guard(async () => {
    const sb = await db();
    const { error } = await sb.from("social_settings").upsert({ key, value });
    if (error) return fail(error.message);
    if (key === "story_rule_enabled") await recomputePlacements(sb);
    refresh();
    return { ok: true } as Result;
  })) as Result;
}

export async function addAllowedEmail(email: string, name: string): Promise<Result> {
  return (await guard(async () => {
    const sb = await db();
    const e = email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) return fail("That doesn't look like an email.");
    const { error } = await sb.from("social_allowed_emails").upsert({ email: e, display_name: name.trim() || null, active: true });
    if (error) return fail(error.message);
    refresh();
    return { ok: true } as Result;
  })) as Result;
}

export async function setEmailActive(email: string, active: boolean): Promise<Result> {
  return (await guard(async () => {
    const sb = await db();
    const { data: me } = await sb.auth.getClaims();
    if (!active && String(me?.claims?.email).toLowerCase() === email.toLowerCase()) return fail("You can't turn off your own access.");
    await sb.from("social_allowed_emails").update({ active }).eq("email", email);
    refresh();
    return { ok: true } as Result;
  })) as Result;
}

/* ---------- templates ---------- */

export interface StepInput {
  id?: string; template_id: string; step: string; item_kind: "post" | "task"; offset_days: number | null; weekday: number | null;
  phase: string | null; post_type: string | null; mix: string | null; goal: string | null; placement: string | null; platforms: string[];
  owner_text: string | null; hook: string | null; cta: string | null; source_footage: string | null; sop_ref: string | null; notes: string | null;
  optional: boolean; repeat_per_member: boolean; calendar_label: string | null;
}

/** Editing a template changes future cycles only. Existing posts keep their copy. */
export async function saveStep(input: StepInput): Promise<Result> {
  return (await guard(async () => {
    const sb = await db();
    if (!input.step.trim()) return fail("Describe the step.");
    const { id, ...row } = input;
    if (row.item_kind === "post" && !row.mix) return fail("Pick a mix for a post.");
    if (id) {
      const { error } = await sb.from("social_template_steps").update(row).eq("id", id);
      if (error) return fail(error.message);
    } else {
      const { data: last } = await sb.from("social_template_steps").select("position").eq("template_id", row.template_id).order("position", { ascending: false }).limit(1);
      const { error } = await sb.from("social_template_steps").insert({ ...row, position: (last?.[0]?.position ?? 0) + 1 });
      if (error) return fail(error.message);
    }
    await sb.from("social_templates").update({ updated_at: new Date().toISOString() }).eq("id", row.template_id);
    refresh();
    return { ok: true } as Result;
  })) as Result;
}

export async function deleteStep(id: string): Promise<Result> {
  return (await guard(async () => {
    const sb = await db();
    const { error } = await sb.from("social_template_steps").delete().eq("id", id);
    if (error) return fail(error.message);
    refresh();
    return { ok: true } as Result;
  })) as Result;
}

export async function updateTemplateConfig(id: string, config: Record<string, unknown>): Promise<Result> {
  return (await guard(async () => {
    const sb = await db();
    const { error } = await sb.from("social_templates").update({ config, updated_at: new Date().toISOString() }).eq("id", id);
    if (error) return fail(error.message);
    refresh();
    return { ok: true } as Result;
  })) as Result;
}

/* ---------- seasons and cohorts ---------- */

export async function addSeason(name: string): Promise<Result> {
  return (await guard(async () => {
    const sb = await db();
    if (!name.trim()) return fail("Name the season.");
    const { data: last } = await sb.from("social_seasons").select("number").order("number", { ascending: false }).limit(1);
    const { error } = await sb.from("social_seasons").insert({ name: name.trim(), number: (last?.[0]?.number ?? 0) + 1 });
    if (error) return fail(error.message);
    refresh();
    return { ok: true } as Result;
  })) as Result;
}

export async function addCohort(seasonId: string, name: string, startDate: string | null): Promise<Result> {
  return (await guard(async () => {
    const sb = await db();
    if (!name.trim()) return fail("Name the cohort.");
    const { data, error } = await sb.from("social_cohorts").insert({ season_id: seasonId, name: name.trim(), start_date: startDate || null }).select("id").single();
    if (error) return fail(error.message);
    refresh();
    return { ok: true, id: data.id } as Result;
  })) as Result;
}

async function cohortContext(sb: Awaited<ReturnType<typeof db>>, cohortId: string) {
  const [{ data: cohort }, { data: tpl }, { data: members }, { data: setting }] = await Promise.all([
    sb.from("social_cohorts").select("*").eq("id", cohortId).single(),
    sb.from("social_templates").select("id").eq("kind", "cohort_reveal").eq("active", true).limit(1).single(),
    sb.from("social_cast_members").select("id,name,season_id").eq("cohort_id", cohortId).order("name"),
    sb.from("social_settings").select("value").eq("key", "reveal_weekdays").maybeSingle(),
  ]);
  const { data: steps } = await sb.from("social_template_steps").select("*").eq("template_id", tpl?.id ?? "");
  return { cohort, tpl, members: members ?? [], steps: (steps ?? []) as StepRow[], weekdays: (setting?.value as number[] | undefined) ?? [2] };
}

/** Make sure the cohort has a reveal cycle, then (re)build it. Posts you moved by hand are kept. */
export async function rebuildReveals(cohortId: string, startDate?: string): Promise<Result & { warnings?: string[] }> {
  return (await guard(async () => {
    const sb = await db();
    const ctx = await cohortContext(sb, cohortId);
    if (!ctx.cohort || !ctx.tpl) return fail("Cohort or cohort template not found.");
    const start = startDate ?? ctx.cohort.start_date;
    if (!start) return fail("Set the cohort start date first.");
    if (startDate) await sb.from("social_cohorts").update({ start_date: startDate, start_date_confirmed: true }).eq("id", cohortId);

    let { data: cycle } = await sb.from("social_cycles").select("*").eq("cohort_id", cohortId).eq("kind", "cohort").maybeSingle();
    if (!cycle) {
      const made = await sb.from("social_cycles").insert({ kind: "cohort", template_id: ctx.tpl.id, cohort_id: cohortId, anchor_date: start }).select("*").single();
      cycle = made.data;
    } else await sb.from("social_cycles").update({ anchor_date: start }).eq("id", cycle.id);
    if (!cycle) return fail("Couldn't create the reveal plan.");

    const { data: existing } = await sb.from("social_posts").select("id,title,template_step_id,scheduled_date,date_locked,status").eq("cycle_id", cycle.id);
    const engineSteps = ctx.steps.map(toEngineStep);
    const repeatIds = new Set(ctx.steps.filter((x) => x.repeat_per_member).map((x) => x.id));
    const planned = generateCohortReveals(engineSteps, start, ctx.members.map((m) => ({ name: m.name })), { revealWeekdays: ctx.weekdays });
    // One-off steps follow the start date unless you moved them by hand.
    const oneOff = (existing ?? []).filter((p) => !repeatIds.has(p.template_step_id ?? ""));
    const moves = rescheduleCycle(oneOff.map((p) => ({ id: p.id, stepId: p.template_step_id, date: p.scheduled_date, dateLocked: p.date_locked })), engineSteps, start).filter((m) => m.changed);
    await Promise.all(moves.map((m) => sb.from("social_posts").update({ scheduled_date: m.date }).eq("id", m.id)));
    // Reveal posts are rebuilt per cast member. Locked posts and anything past Idea stay as they are.
    const drop = (existing ?? []).filter((p) => repeatIds.has(p.template_step_id ?? "") && !p.date_locked && p.status === "Idea").map((p) => p.id);
    if (drop.length) await sb.from("social_posts").delete().in("id", drop);
    const kept = (existing ?? []).filter((p) => !drop.includes(p.id));
    const have = new Set(kept.map((p) => p.template_step_id));
    const keptTitles = new Set(kept.map((p) => p.title));
    const fresh = planned.items.filter((i) => (repeatIds.has(i.stepId) ? !keptTitles.has(i.title) : !have.has(i.stepId)));
    if (fresh.length) {
      const { data: posts, error } = await sb.from("social_posts").insert(fresh.map((i) => ({
        cycle_id: cycle!.id, template_step_id: i.stepId, cohort_id: cohortId, item_kind: i.itemKind, title: i.title, post_type: i.postType, phase: i.phase,
        mix: i.mix, goal: i.goal, base_placement: i.basePlacement, placement: i.placement, scheduled_date: i.date, scheduled_time: timeFor(i),
        owner_text: i.ownerText, hook: i.hook, cta: i.cta, source_footage: i.sourceFootage, sop_ref: i.sopRef, notes: i.notes,
      }))).select("id,template_step_id,item_kind");
      if (error) return fail(error.message);
      const plat = (posts ?? []).filter((p) => p.item_kind === "post").flatMap((p) =>
        (fresh.find((i) => i.stepId === p.template_step_id)?.platforms ?? []).map((pl) => ({ post_id: p.id, platform: pl })));
      if (plat.length) await sb.from("social_post_platforms").insert(plat);
    }
    await recomputePlacements(sb);
    refresh();
    return { ok: true, warnings: planned.warnings } as Result & { warnings?: string[] };
  })) as Result & { warnings?: string[] };
}

/** Lets a signed-in team member set or change their own password (for email sign-in). */
export async function updatePassword(password: string): Promise<Result> {
  return (await guard(async () => {
    if (password.length < 10) return fail("Use at least 10 characters.");
    const sb = await db();
    const { error } = await sb.auth.updateUser({ password });
    return error ? fail(error.message) : { ok: true as const };
  })) as Result;
}


/* ---------- manage seasons, cohorts and templates ---------- */

const named = (v: string) => v.trim();

export async function renameSeason(id: string, name: string): Promise<Result> {
  return (await guard(async () => {
    if (!named(name)) return fail("Name the season.");
    const { error } = await (await db()).from("social_seasons").update({ name: named(name) }).eq("id", id);
    if (error) return fail(error.message);
    refresh();
    return { ok: true } as Result;
  })) as Result;
}

export async function deleteSeason(id: string): Promise<Result> {
  return (await guard(async () => {
    const sb = await db();
    const { count } = await sb.from("social_cast_members").select("id", { count: "exact", head: true }).eq("season_id", id);
    if (count) return fail(`${count} cast ${count === 1 ? "member belongs" : "members belong"} to this season. Move or remove them first.`);
    const { error } = await sb.from("social_seasons").delete().eq("id", id);
    if (error) return fail(error.message);
    refresh();
    return { ok: true } as Result;
  })) as Result;
}

export async function renameCohort(id: string, name: string): Promise<Result> {
  return (await guard(async () => {
    if (!named(name)) return fail("Name the cohort.");
    const { error } = await (await db()).from("social_cohorts").update({ name: named(name) }).eq("id", id);
    if (error) return fail(error.message);
    refresh();
    return { ok: true } as Result;
  })) as Result;
}

export async function deleteCohort(id: string): Promise<Result> {
  return (await guard(async () => {
    const sb = await db();
    const { count } = await sb.from("social_cast_members").select("id", { count: "exact", head: true }).eq("cohort_id", id);
    if (count) return fail(`${count} cast ${count === 1 ? "member is" : "members are"} in this cohort. Move or remove them first.`);
    const { error } = await sb.from("social_cohorts").delete().eq("id", id);
    if (error) return fail(error.message);
    refresh();
    return { ok: true } as Result;
  })) as Result;
}

export async function createTemplate(input: { name: string; kind: "speaker_cycle" | "organic_week" | "cohort_reveal"; copyFromId?: string | null }): Promise<Result> {
  return (await guard(async () => {
    const sb = await db();
    if (!named(input.name)) return fail("Name the template.");
    let config: Record<string, unknown> = {};
    let steps: Record<string, unknown>[] = [];
    if (input.copyFromId) {
      const [{ data: src }, { data: srcSteps }] = await Promise.all([
        sb.from("social_templates").select("kind,config").eq("id", input.copyFromId).single(),
        sb.from("social_template_steps").select("*").eq("template_id", input.copyFromId),
      ]);
      if (!src || src.kind !== input.kind) return fail("Pick a template of the same type to copy.");
      config = src.config ?? {};
      steps = (srcSteps ?? []).map((r) => { const { id: _id, template_id: _t, ...rest } = r as Record<string, unknown>; void _id; void _t; return rest; });
    }
    const { data: tpl, error } = await sb.from("social_templates").insert({ name: named(input.name), kind: input.kind, config, active: true }).select("id").single();
    if (error) return fail(error.message);
    if (steps.length) {
      const { error: e2 } = await sb.from("social_template_steps").insert(steps.map((r) => ({ ...r, template_id: tpl.id })));
      if (e2) { await sb.from("social_templates").delete().eq("id", tpl.id); return fail(e2.message); }
    }
    refresh();
    return { ok: true, id: tpl.id } as Result;
  })) as Result;
}

export async function renameTemplate(id: string, name: string): Promise<Result> {
  return (await guard(async () => {
    if (!named(name)) return fail("Name the template.");
    const { error } = await (await db()).from("social_templates").update({ name: named(name), updated_at: new Date().toISOString() }).eq("id", id);
    if (error) return fail(error.message);
    refresh();
    return { ok: true } as Result;
  })) as Result;
}

/** Archived templates stay on old plans but disappear from the pickers. */
export async function setTemplateActive(id: string, active: boolean): Promise<Result> {
  return (await guard(async () => {
    const sb = await db();
    const { data: t } = await sb.from("social_templates").select("kind").eq("id", id).single();
    if (!t) return fail("Template not found.");
    if (active && t.kind === "cohort_reveal") await sb.from("social_templates").update({ active: false }).eq("kind", "cohort_reveal").neq("id", id);
    if (!active) {
      const { count } = await sb.from("social_templates").select("id", { count: "exact", head: true }).eq("kind", t.kind).eq("active", true).neq("id", id);
      if (!count) return fail("Keep at least one active template of each type.");
    }
    const { error } = await sb.from("social_templates").update({ active, updated_at: new Date().toISOString() }).eq("id", id);
    if (error) return fail(error.message);
    refresh();
    return { ok: true } as Result;
  })) as Result;
}

export async function deleteTemplate(id: string): Promise<Result> {
  return (await guard(async () => {
    const sb = await db();
    const { count } = await sb.from("social_cycles").select("id", { count: "exact", head: true }).eq("template_id", id);
    if (count) return fail(`${count} ${count === 1 ? "plan uses" : "plans use"} this template, so it can't be deleted. Archive it instead.`);
    const { error } = await sb.from("social_templates").delete().eq("id", id);
    if (error) return fail(error.message);
    refresh();
    return { ok: true } as Result;
  })) as Result;
}
