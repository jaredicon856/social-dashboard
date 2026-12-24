"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { FIXTURES } from "./fixtures-flag";
import { createClient } from "./supabase/server";
import {
  applyStoryRule, diffDays, needsPreCheck, generateCastCycle, generateCohortReveals, moveByHand, onEdit, resetToTemplate,
  rescheduleCycle, type EditedField, type Platform, type Status,
} from "./scheduling";
import { runCheck } from "./check";
import type { Labels } from "./labels";
import { toEngineStep, timeFor } from "./seed/build";
import { PLATFORM_NAME } from "./fieldNames";
import { fmtDate, fmtTime } from "./ui";
import { cleanProfileUrls } from "./socialUrls";
import type { CycleRow, EditLogRow, HashtagSetRow, PlatformRow, PostRow, StatusLogRow, StepRow } from "./types";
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
async function whoAmI(sb: Awaited<ReturnType<typeof db>>) {
  const { data } = await sb.auth.getClaims();
  return String(data?.claims?.email ?? "").toLowerCase();
}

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

const TASK_STATUSES: Status[] = ["Idea", "In progress", "Done"];

/** Move posts to any status. Moving forward past "Ready for approval" runs the SOP 02 check first, so nothing skips it. */
export async function transition(ids: string[], to: Status): Promise<Result> {
  return (await guard(async () => {
    const sb = await db();
    const { data: posts } = await sb.from("social_posts").select("*").in("id", ids);
    const [{ data: sets }, { data: dflt }, { data: st }] = await Promise.all([
      sb.from("social_hashtag_sets").select("*"),
      sb.from("social_settings").select("value").eq("key", "default_hashtag_set_id").maybeSingle(),
      sb.from("social_settings").select("value").eq("key", "standing_tags").maybeSingle(),
    ]);
    const failures: NonNullable<Result["failures"]> = [];
    const okIds: string[] = [];
    for (const p of (posts ?? []) as PostRow[]) {
      if (p.item_kind === "task") {
        if (TASK_STATUSES.includes(to)) okIds.push(p.id);
        else failures.push({ id: p.id, title: p.title, messages: [`A task can only be Idea, In progress or Done.`] });
        continue;
      }
      if (p.status === to) { failures.push({ id: p.id, title: p.title, messages: [`Already ${to}.`] }); continue; }
      if (needsPreCheck(p.status, to)) {
        const [{ data: pl }, { data: media }] = await Promise.all([
          sb.from("social_post_platforms").select("*").eq("post_id", p.id),
          sb.from("social_media").select("kind").eq("post_id", p.id),
        ]);
        const check = runCheck({
          post: p, platforms: (pl ?? []) as PlatformRow[], media: (media ?? []) as { kind: "image" }[],
          standingTags: (st?.value as string[]) ?? [], hashtagSets: (sets ?? []) as HashtagSetRow[], defaultSetId: (dflt?.value as string | null) ?? null,
        });
        if (!check.ok) { failures.push({ id: p.id, title: p.title, messages: check.failures.map((f) => f.message) }); continue; }
      }
      okIds.push(p.id);
    }
    if (okIds.length) {
      const { error } = await sb.from("social_posts").update({ status: to }).in("id", okIds);
      if (error) return fail(error.message);
    }
    refresh();
    return { ok: failures.length === 0, failures, error: failures.length ? `${failures.length} not moved.` : undefined } as Result;
  })) as Result;
}

/** Send posts back with a reason. The reason is required and shows on the post for the planner. */
export async function rejectPosts(ids: string[], reason: string): Promise<Result> {
  return (await guard(async () => {
    const sb = await db();
    if (!reason.trim()) return fail("Give a reason so the planner knows what to fix.");
    const { data, error } = await sb.rpc("social_reject_posts", { ids, reason: reason.trim() });
    if (error) return fail(error.message);
    if (!data) return fail("Only posts that are waiting for approval or approved can be rejected.");
    refresh();
    return { ok: true } as Result;
  })) as Result;
}

/** Delete posts for good, with their files. The screen asks "are you sure" first, and Live posts can be deleted too. Every delete is written to the activity log. */
export async function deletePosts(ids: string[]): Promise<Result> {
  return (await guard(async () => {
    const sb = await db();
    if (!ids.length) return fail("Pick a post first.");
    const { data: files } = await sb.from("social_media").select("storage_path").in("post_id", ids);
    const paths = (files ?? []).map((f) => f.storage_path).filter(Boolean) as string[];
    if (paths.length) await sb.storage.from("social_media").remove(paths);
    const { error } = await sb.from("social_posts").delete().in("id", ids);
    if (error) return fail(error.message);
    refresh();
    return { ok: true } as Result;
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
  mix?: string | null; goal?: string | null; placement?: "Feed" | "Story" | "Reshare" | null; post_type?: string | null; phase?: string | null;
  hashtag_set_id?: string | null; source_footage?: string | null; sop_ref?: string | null; manual_post?: boolean;
  captions?: Record<string, { caption?: string | null; yt_title?: string | null; yt_description?: string | null; yt_playlist?: string | null; yt_tags?: string[] | null }>;
}

export async function savePost(id: string, patch: PostPatch): Promise<Result> {
  return (await guard(async () => {
    const sb = await db();
    const { data: cur } = await sb.from("social_posts").select("*").eq("id", id).single();
    if (!cur) return fail("Post not found.");
    const { captions, placement, ...fields } = patch;
    const changed: EditedField[] = [];
    if (fields.scheduled_date && fields.scheduled_date !== cur.scheduled_date) changed.push("date");
    if (fields.tags && fields.tags.join() !== cur.tags.join()) changed.push("tags");
    if (captions) {
      const { data: pl } = await sb.from("social_post_platforms").select("id,caption,yt_title,yt_description").eq("post_id", id);
      for (const r of pl ?? []) {
        const c = captions[r.id];
        if (c && ((c.caption ?? "") !== (r.caption ?? "") || (c.yt_title ?? "") !== (r.yt_title ?? "") || (c.yt_description ?? "") !== (r.yt_description ?? ""))) changed.push("caption");
      }
      const results = await Promise.all(Object.entries(captions).map(([rid, c]) => sb.from("social_post_platforms").update(c).eq("id", rid).eq("post_id", id)));
      const bad = results.find((r) => r.error);
      if (bad?.error) return fail(bad.error.message);
    }
    const edit = onEdit(cur.status, changed);
    const update: Record<string, unknown> = { ...fields, status: edit.status };
    if (placement && placement !== cur.base_placement) {
      update.base_placement = placement; update.placement = placement; update.placement_auto_moved = false;
    }
    if (fields.scheduled_date && fields.scheduled_date !== cur.scheduled_date) update.date_locked = true;
    const { error } = await sb.from("social_posts").update(update).eq("id", id);
    if (error) return fail(error.message);
    if (changed.includes("date") || update.base_placement) await recomputePlacements(sb);
    refresh();
    return { ok: true, error: edit.status !== cur.status ? "Edited, so it went back to Ready for approval." : undefined } as Result;
  })) as Result;
}

/** Add or remove the platforms a post goes to. New ones start with an empty caption. */
export async function setPostPlatforms(postId: string, platforms: Platform[]): Promise<Result> {
  return (await guard(async () => {
    const sb = await db();
    const { data: cur } = await sb.from("social_post_platforms").select("id,platform").eq("post_id", postId);
    const have = new Set((cur ?? []).map((r) => r.platform));
    const add = platforms.filter((p) => !have.has(p));
    const drop = (cur ?? []).filter((r) => !platforms.includes(r.platform as Platform)).map((r) => r.id);
    if (drop.length) {
      const { error } = await sb.from("social_post_platforms").delete().in("id", drop);
      if (error) return fail(error.message);
    }
    if (add.length) {
      const { error } = await sb.from("social_post_platforms").insert(add.map((platform) => ({ post_id: postId, platform })));
      if (error) return fail(error.message);
    }
    if (add.length || drop.length) {
      const { data: p } = await sb.from("social_posts").select("status").eq("id", postId).single();
      const edit = onEdit(p?.status as Status, ["caption"]);
      if (edit.status !== p?.status) await sb.from("social_posts").update({ status: edit.status }).eq("id", postId);
    }
    refresh();
    return { ok: true } as Result;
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

type Sb = Awaited<ReturnType<typeof db>>;

/** Build one person's spotlight plan from a Speaker Cycle template, counted from their episode date. */
/** The extra plans: Teaser Package (counted from the send date) and Podcast Release (counted from the release day). */
export async function addExtraPlan(castId: string, templateId: string, anchorDate: string, airDate?: string): Promise<Result> {
  return (await guard(async () => {
    const sb = await db();
    const [{ data: m }, { data: tpl }] = await Promise.all([
      sb.from("social_cast_members").select("id,name,season_id,episode_date").eq("id", castId).single(),
      sb.from("social_templates").select("id,config").eq("id", templateId).eq("kind", "speaker_cycle").single(),
    ]);
    if (!m) return fail("Cast member not found.");
    const anchor = (tpl?.config as { anchor?: string } | null)?.anchor;
    if (!tpl || !anchor) return fail("Pick a Teaser Package or Podcast Release template.");
    if (!anchorDate) return fail(anchor === "package_send" ? "Add the package send date." : "Add the podcast release date.");
    if (anchor === "package_send" && !airDate) return fail("Add the episode air date. The email needs it.");
    if (anchor === "podcast_release" && m.episode_date && Math.abs(diffDays(anchorDate, m.episode_date)) < 5)
      return fail(`The podcast release needs to sit at least 5 days from their Speaker Spotlight episode (${m.episode_date}).`);
    const { data: have } = await sb.from("social_cycles").select("id").eq("cast_member_id", castId).eq("kind", "extra").eq("template_id", templateId).maybeSingle();
    if (have) return fail("This person already has that plan. Remove it first to rebuild it.");
    const { data: steps } = await sb.from("social_template_steps").select("*").eq("template_id", templateId);
    const { data: season } = m.season_id ? await sb.from("social_seasons").select("number").eq("id", m.season_id).single() : { data: null };
    const { data: cycle, error: ce } = await sb.from("social_cycles").insert({ kind: "extra", template_id: templateId, cast_member_id: castId, anchor_date: anchorDate, air_date: airDate || null }).select("id").single();
    if (ce) return fail(ce.message);
    const nice = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
    const fill = (t: string | null) => (t == null ? null : t.replace(/\[episode air date\]/gi, airDate ? nice(airDate) : "[episode air date]").replace(/\[release day\]/gi, anchor === "podcast_release" ? nice(anchorDate) : "[release day]"));
    const items = generateCastCycle(((steps ?? []) as StepRow[]).map(toEngineStep), anchorDate, { name: m.name, season: season?.number, includeOptional: false })
      .map((i) => ({ ...i, hook: fill(i.hook), cta: fill(i.cta) }));
    const { data: posts, error: pe } = await sb.from("social_posts").insert(items.map((i) => ({
      cycle_id: cycle.id, template_step_id: i.stepId, cast_member_id: castId, item_kind: i.itemKind, title: i.title, post_type: i.postType, phase: i.phase,
      mix: i.mix, goal: i.goal, base_placement: i.basePlacement, placement: i.placement, scheduled_date: i.date, scheduled_time: timeFor(i),
      owner_text: i.ownerText, hook: i.hook, cta: i.cta, source_footage: i.sourceFootage, sop_ref: i.sopRef,
      notes: [i.notes, anchor === "package_send" && airDate ? `Episode air date: ${airDate}` : null].filter(Boolean).join("\n") || null,
    }))).select("id,template_step_id,item_kind");
    if (pe) { await sb.from("social_cycles").delete().eq("id", cycle.id); return fail(pe.message); }
    const plat = (posts ?? []).filter((p) => p.item_kind === "post").flatMap((p) =>
      (items.find((i) => i.stepId === p.template_step_id)?.platforms ?? []).map((pl) => ({ post_id: p.id, platform: pl })));
    if (plat.length) await sb.from("social_post_platforms").insert(plat);
    await recomputePlacements(sb);
    refresh();
    return { ok: true } as Result;
  })) as Result;
}

export async function removeExtraPlan(cycleId: string): Promise<Result> {
  return (await guard(async () => {
    const sb = await db();
    const { data: cycle } = await sb.from("social_cycles").select("id,kind").eq("id", cycleId).single();
    if (!cycle || cycle.kind !== "extra") return fail("Plan not found.");
    const { data: posts } = await sb.from("social_posts").select("id").eq("cycle_id", cycleId);
    const ids = (posts ?? []).map((p) => p.id);
    if (ids.length) {
      const { data: files } = await sb.from("social_media").select("storage_path").in("post_id", ids);
      const paths = (files ?? []).map((f) => f.storage_path).filter(Boolean) as string[];
      if (paths.length) await sb.storage.from("social_media").remove(paths);
      const { error } = await sb.from("social_posts").delete().in("id", ids);
      if (error) return fail(error.message);
    }
    const { error } = await sb.from("social_cycles").delete().eq("id", cycleId);
    if (error) return fail(error.message);
    refresh();
    return { ok: true } as Result;
  })) as Result;
}

async function buildCastPlan(sb: Sb, cast: { id: string; name: string; seasonId: string | null }, episodeDate: string, templateId: string | null, includeOptional: boolean): Promise<Result> {
  const { data: tpl } = templateId
    ? await sb.from("social_templates").select("id,config").eq("id", templateId).eq("kind", "speaker_cycle").single()
    : await sb.from("social_templates").select("id,config").eq("kind", "speaker_cycle").eq("active", true).is("config->anchor", null).order("updated_at").limit(1).single();
  if (!tpl) return fail("No Speaker Cycle template found.");
  if ((tpl.config as { anchor?: string } | null)?.anchor) return fail("That template counts from its own date. Add it as an extra plan instead.");
  const { data: steps } = await sb.from("social_template_steps").select("*").eq("template_id", tpl.id);
  const { data: season } = cast.seasonId ? await sb.from("social_seasons").select("number").eq("id", cast.seasonId).single() : { data: null };
  const { data: cycle } = await sb.from("social_cycles").insert({ kind: "cast", template_id: tpl.id, cast_member_id: cast.id, anchor_date: episodeDate }).select("id").single();
  const rows = (steps ?? []) as StepRow[];
  const items = generateCastCycle(rows.map(toEngineStep), episodeDate, { name: cast.name, season: season?.number, includeOptional });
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
  return { ok: true } as Result;
}

/**
 * Add a cast member. `plan` says what they start with:
 * "none" leaves the plan empty so posts are added by hand, "reveal" puts them in their cohort's reveal schedule, and a template id builds a spotlight plan from it.
 */
export async function createCast(input: { name: string; business?: string; episodeDate?: string; seasonId?: string | null; cohortId?: string | null; plan?: string; includeOptional?: boolean; handles?: Record<string, string> }): Promise<Result> {
  return (await guard(async () => {
    const sb = await db();
    const name = input.name.trim();
    if (!name) return fail("Give them a name.");
    const plan = input.plan ?? "none";
    if (plan !== "none" && plan !== "reveal" && !input.episodeDate) return fail("A spotlight plan is counted from the episode date. Add the date, or start with no plan.");
    if (plan === "reveal") {
      if (!input.cohortId) return fail("Pick a cohort to use its reveal schedule.");
      const { data: c } = await sb.from("social_cohorts").select("start_date").eq("id", input.cohortId).single();
      if (!c?.start_date) return fail("That cohort has no start date yet. Set it first, or start with no plan.");
    }
    const links = cleanProfileUrls(input.handles);
    if (links.error) return fail(links.error);
    const { data: cast, error } = await sb.from("social_cast_members").insert({
      name, business: input.business?.trim() || null, season_id: input.seasonId || null, cohort_id: input.cohortId || null, episode_date: input.episodeDate || null, handles: links.urls,
    }).select("id").single();
    if (error) return fail(error.message);
    if (plan === "reveal") {
      const r = await rebuildReveals(input.cohortId!);
      if (!r.ok) return { ok: true, id: cast.id, error: `Added, but the reveal posts didn't build: ${r.error}` } as Result;
    } else if (plan !== "none") {
      const r = await buildCastPlan(sb, { id: cast.id, name, seasonId: input.seasonId || null }, input.episodeDate!, plan, !!input.includeOptional);
      if (!r.ok) return { ok: true, id: cast.id, error: `Added, but the plan didn't build: ${r.error}` } as Result;
    }
    refresh();
    return { ok: true, id: cast.id } as Result;
  })) as Result;
}

/** Give an existing cast member a spotlight plan, for example once their episode is recorded. */
export async function addCastPlan(castId: string, templateId: string, episodeDate?: string, includeOptional = false): Promise<Result> {
  return (await guard(async () => {
    const sb = await db();
    const { data: m } = await sb.from("social_cast_members").select("id,name,season_id,episode_date").eq("id", castId).single();
    if (!m) return fail("Cast member not found.");
    const { data: have } = await sb.from("social_cycles").select("id").eq("cast_member_id", castId).eq("kind", "cast").maybeSingle();
    if (have) return fail("This person already has a plan.");
    const date = episodeDate || m.episode_date;
    if (!date) return fail("Add their episode date first. The plan is counted from it.");
    if (episodeDate) await sb.from("social_cast_members").update({ episode_date: episodeDate }).eq("id", castId);
    const r = await buildCastPlan(sb, { id: m.id, name: m.name, seasonId: m.season_id }, date, templateId, includeOptional);
    if (!r.ok) return r;
    refresh();
    return { ok: true } as Result;
  })) as Result;
}

/** Take a person's spotlight plan away: the posts and tasks it built go, with their files. Posts added by hand stay. */
async function dropCastPlan(sb: Sb, castId: string): Promise<Result> {
  const { data: cycle } = await sb.from("social_cycles").select("id").eq("cast_member_id", castId).eq("kind", "cast").maybeSingle();
  if (!cycle) return { ok: true } as Result;
  const { data: posts } = await sb.from("social_posts").select("id").eq("cycle_id", cycle.id);
  const ids = (posts ?? []).map((p) => p.id);
  if (ids.length) {
    const { data: files } = await sb.from("social_media").select("storage_path").in("post_id", ids);
    const paths = (files ?? []).map((f) => f.storage_path).filter(Boolean) as string[];
    if (paths.length) await sb.storage.from("social_media").remove(paths);
    const { error } = await sb.from("social_posts").delete().in("id", ids);
    if (error) return fail(error.message);
  }
  const { error: ce } = await sb.from("social_cycles").delete().eq("id", cycle.id);
  if (ce) return fail(ce.message);
  return { ok: true } as Result;
}

export async function removeCastPlan(castId: string): Promise<Result> {
  return (await guard(async () => {
    const r = await dropCastPlan(await db(), castId);
    if (r.ok) refresh();
    return r;
  })) as Result;
}

/** Switch a person to another spotlight template. Their plan is rebuilt from it, so edits made to the old plan's posts are lost. */
export async function changeCastPlan(castId: string, templateId: string, includeOptional = false): Promise<Result> {
  return (await guard(async () => {
    const sb = await db();
    const { data: m } = await sb.from("social_cast_members").select("id,name,season_id,episode_date").eq("id", castId).single();
    if (!m) return fail("Cast member not found.");
    if (!m.episode_date) return fail("Add their episode date first. The plan is counted from it.");
    const d = await dropCastPlan(sb, castId);
    if (!d.ok) return d;
    const r = await buildCastPlan(sb, { id: m.id, name: m.name, seasonId: m.season_id }, m.episode_date, templateId, includeOptional);
    if (!r.ok) return r;
    refresh();
    return { ok: true } as Result;
  })) as Result;
}

/** Delete a cast member with their posts and files for good. The screen asks "are you sure" first. */
export async function deleteCast(id: string): Promise<Result> {
  return (await guard(async () => {
    const sb = await db();
    const { data: m } = await sb.from("social_cast_members").select("id,name,cohort_id").eq("id", id).single();
    if (!m) return { ok: true } as Result;
    const { data: posts } = await sb.from("social_posts").select("id,status").eq("cast_member_id", id);
    const ids = (posts ?? []).map((p) => p.id);
    if (ids.length) {
      const { data: files } = await sb.from("social_media").select("storage_path").in("post_id", ids);
      const paths = (files ?? []).map((f) => f.storage_path).filter(Boolean) as string[];
      if (paths.length) await sb.storage.from("social_media").remove(paths);
      const { error: de } = await sb.from("social_posts").delete().in("id", ids);
      if (de) return fail(de.message);
    }
    const { error } = await sb.from("social_cast_members").delete().eq("id", id);
    if (error) return fail(error.message);
    // Their reveal posts were built from the cohort plan, so refresh it.
    if (m.cohort_id) { const { data: c } = await sb.from("social_cohorts").select("start_date").eq("id", m.cohort_id).single(); if (c?.start_date) await rebuildReveals(m.cohort_id); }
    refresh();
    return { ok: true } as Result;
  })) as Result;
}

export async function setEpisodeDate(castId: string, date: string): Promise<Result> {
  return (await guard(async () => {
    const sb = await db();
    const { data: cycle } = await sb.from("social_cycles").select("*").eq("cast_member_id", castId).eq("kind", "cast").maybeSingle();
    if (!cycle) {
      // No plan yet, so there is nothing to move. Keep the date for when one is added.
      const { error } = await sb.from("social_cast_members").update({ episode_date: date, episode_date_confirmed: true }).eq("id", castId);
      if (error) return fail(error.message);
      refresh();
      return { ok: true } as Result;
    }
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

export async function attachMedia(postId: string, input: { path?: string; url?: string; kind: "image" | "video" | "cover" | "other"; mime?: string; bytes?: number }): Promise<Result> {
  return (await guard(async () => {
    const sb = await db();
    if (!input.path && !input.url?.trim()) return fail("Add a file or a link.");
    if (input.url && !/^https?:\/\//i.test(input.url.trim())) return fail("The link needs to start with https://");
    const { data: p } = await sb.from("social_posts").select("status").eq("id", postId).single();
    const { error } = await sb.from("social_media").insert({
      post_id: postId, storage_path: input.path ?? null, drive_url: input.url?.trim() ?? null, kind: input.kind, mime: input.mime ?? null,
      bytes: input.bytes ?? null, uploaded_by: await whoAmI(sb),
    });
    if (error) return fail(error.message);
    const edit = onEdit(p?.status as Status, ["media"]);
    if (edit.status !== p?.status) await sb.from("social_posts").update({ status: edit.status }).eq("id", postId);
    refresh();
    return { ok: true } as Result;
  })) as Result;
}

export async function removeMedia(id: string): Promise<Result> {
  return (await guard(async () => {
    const sb = await db();
    const { data: m } = await sb.from("social_media").select("post_id,storage_path").eq("id", id).single();
    if (!m) return fail("File not found.");
    if (m.storage_path) await sb.storage.from("social_media").remove([m.storage_path]);
    const { error } = await sb.from("social_media").delete().eq("id", id);
    if (error) return fail(error.message);
    const { data: p } = await sb.from("social_posts").select("status").eq("id", m.post_id).single();
    const edit = onEdit(p?.status as Status, ["media"]);
    if (edit.status !== p?.status) await sb.from("social_posts").update({ status: edit.status }).eq("id", m.post_id);
    refresh();
    return { ok: true } as Result;
  })) as Result;
}

/** Status and edit history for one post, newest first. */
export async function postHistory(postId: string): Promise<{ status: StatusLogRow[]; edits: EditLogRow[] }> {
  if (FIXTURES) return { status: [], edits: [] };
  const sb = await createClient();
  const [s, e] = await Promise.all([
    sb.from("social_status_log").select("*").eq("post_id", postId).order("id", { ascending: false }).limit(60),
    sb.from("social_edit_log").select("*").eq("entity_id", postId).order("id", { ascending: false }).limit(80),
  ]);
  return { status: (s.data ?? []) as StatusLogRow[], edits: (e.data ?? []) as EditLogRow[] };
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
    // An empty value clears the setting, so the app falls back to its default.
    const { error } = value === null ? await sb.from("social_settings").delete().eq("key", key) : await sb.from("social_settings").upsert({ key, value });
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

/* ---------- edit anything after it is created ---------- */

export interface CastPatch { name?: string; business?: string | null; season_id?: string | null; cohort_id?: string | null; handles?: Record<string, string> }

/** Edit a cast member. A new name also updates the titles of their posts. */
export async function updateCast(id: string, patch: CastPatch): Promise<Result> {
  return (await guard(async () => {
    const sb = await db();
    const { data: cur } = await sb.from("social_cast_members").select("name,season_id").eq("id", id).single();
    if (!cur) return fail("Cast member not found.");
    const name = patch.name?.trim();
    if (patch.name !== undefined && !name) return fail("A cast member needs a name.");
    if (patch.cohort_id) {
      const { data: c } = await sb.from("social_cohorts").select("season_id").eq("id", patch.cohort_id).single();
      if (!c) return fail("Cohort not found.");
      if ((patch.season_id ?? cur.season_id) !== c.season_id) return fail("That cohort belongs to a different season.");
    }
    const links = patch.handles ? cleanProfileUrls(patch.handles) : null;
    if (links?.error) return fail(links.error);
    const handles = links?.urls;
    const update: Record<string, unknown> = {};
    if (name) update.name = name;
    if (patch.business !== undefined) update.business = patch.business?.trim() || null;
    if (patch.season_id !== undefined) update.season_id = patch.season_id || null;
    if (patch.cohort_id !== undefined) update.cohort_id = patch.cohort_id || null;
    if (handles) update.handles = handles;
    const { error } = await sb.from("social_cast_members").update(update).eq("id", id);
    if (error) return fail(error.message);
    if (name && name !== cur.name) {
      const { data: titled } = await sb.from("social_posts").select("id,title").eq("cast_member_id", id);
      await Promise.all((titled ?? []).filter((p) => p.title.includes(cur.name))
        .map((p) => sb.from("social_posts").update({ title: p.title.split(cur.name).join(name) }).eq("id", p.id)));
    }
    refresh();
    return { ok: true } as Result;
  })) as Result;
}

/** Reassign the owner, or move the date, of many posts at once. */
export async function bulkEdit(ids: string[], change: { owner?: string; date?: string }): Promise<Result> {
  return (await guard(async () => {
    const sb = await db();
    if (!ids.length) return fail("Select at least one post.");
    if (change.owner === undefined && !change.date) return fail("Nothing to change.");
    const { data: posts } = await sb.from("social_posts").select("id,status,scheduled_date").in("id", ids);
    const results = await Promise.all((posts ?? []).map((p) => {
      const dateChanged = !!change.date && change.date !== p.scheduled_date;
      const update: Record<string, unknown> = {};
      if (change.owner !== undefined) update.owner_text = change.owner.trim() || null;
      if (dateChanged) Object.assign(update, moveByHand(change.date as string));
      update.status = onEdit(p.status, dateChanged ? ["date"] : []).status;
      return sb.from("social_posts").update(update).eq("id", p.id);
    }));
    const bad = results.find((r) => r.error);
    if (bad?.error) return fail(bad.error.message);
    if (change.date) await recomputePlacements(sb);
    refresh();
    return { ok: true } as Result;
  })) as Result;
}

/** Hashtag sets live in Settings. A post picks one, or falls back to the default. */
export async function saveHashtagSet(input: { id?: string; name: string; tags: string[] }): Promise<Result & { set?: HashtagSetRow }> {
  return (await guard(async () => {
    const sb = await db();
    const name = input.name.trim();
    if (!name) return fail("Name the set.");
    const tags = [...new Set(input.tags.map((t) => t.trim().replace(/^#*/, "#")).filter((t) => t.length > 1))];
    if (!tags.length) return fail("Add at least one hashtag.");
    const q = input.id ? sb.from("social_hashtag_sets").update({ name, tags }).eq("id", input.id) : sb.from("social_hashtag_sets").insert({ name, tags });
    const { data, error } = await q.select("*").single();
    if (error) return fail(error.message);
    refresh();
    return { ok: true, id: data.id, set: data as HashtagSetRow };
  })) as Result & { set?: HashtagSetRow };
}

export async function deleteHashtagSet(id: string): Promise<Result> {
  return (await guard(async () => {
    const sb = await db();
    const { error } = await sb.from("social_hashtag_sets").delete().eq("id", id);
    if (error) return fail(error.message);
    const { data: d } = await sb.from("social_settings").select("value").eq("key", "default_hashtag_set_id").maybeSingle();
    if (d?.value === id) await sb.from("social_settings").delete().eq("key", "default_hashtag_set_id");
    refresh();
    return { ok: true } as Result;
  })) as Result;
}

/* ---------- content types ---------- */

/** Add a content type to the shared list. Asking for one that exists (any capitalization) returns the existing name. */
export async function createContentType(name: string): Promise<Result & { name?: string }> {
  return (await guard(async () => {
    const sb = await db();
    const n = name.trim().replace(/\s+/g, " ");
    if (!n) return fail("Type a name first.");
    if (n.length > 60) return fail("Keep the name under 60 characters.");
    const { data: all } = await sb.from("social_content_types").select("name");
    const hit = (all ?? []).find((r) => r.name.toLowerCase() === n.toLowerCase());
    if (hit) return { ok: true, name: hit.name } as Result & { name?: string };
    const { error } = await sb.from("social_content_types").insert({ name: n });
    if (error) return fail(error.message);
    refresh();
    return { ok: true, name: n } as Result & { name?: string };
  })) as Result & { name?: string };
}

/** Rename a type everywhere it is used, so posts, templates and the list stay in step. */
export async function renameContentType(id: string, to: string): Promise<Result> {
  return (await guard(async () => {
    const sb = await db();
    const n = to.trim().replace(/\s+/g, " ");
    if (!n) return fail("Name the type.");
    if (n.length > 60) return fail("Keep the name under 60 characters.");
    const { data: cur } = await sb.from("social_content_types").select("name").eq("id", id).maybeSingle();
    if (!cur) return fail("That type is gone. Refresh the page.");
    if (cur.name === n) return { ok: true } as Result;
    const { data: all } = await sb.from("social_content_types").select("id,name");
    if ((all ?? []).some((r) => r.id !== id && r.name.toLowerCase() === n.toLowerCase())) return fail(`"${n}" already exists.`);
    const { error } = await sb.from("social_content_types").update({ name: n }).eq("id", id);
    if (error) return fail(error.message);
    const [a, b] = await Promise.all([
      sb.from("social_posts").update({ post_type: n }).eq("post_type", cur.name),
      sb.from("social_template_steps").update({ post_type: n }).eq("post_type", cur.name),
    ]);
    if (a.error || b.error) return fail((a.error ?? b.error)!.message);
    refresh();
    return { ok: true } as Result;
  })) as Result;
}

/** Remove a type from the list. Blocked while any post or template step still uses it. */
export async function deleteContentType(id: string): Promise<Result> {
  return (await guard(async () => {
    const sb = await db();
    const { data: cur } = await sb.from("social_content_types").select("name").eq("id", id).maybeSingle();
    if (!cur) return { ok: true } as Result;
    const [a, b] = await Promise.all([
      sb.from("social_posts").select("id", { count: "exact", head: true }).eq("post_type", cur.name),
      sb.from("social_template_steps").select("id", { count: "exact", head: true }).eq("post_type", cur.name),
    ]);
    const used = (a.count ?? 0) + (b.count ?? 0);
    if (used) return fail(`"${cur.name}" is still used by ${a.count ?? 0} post${a.count === 1 ? "" : "s"} and ${b.count ?? 0} template step${b.count === 1 ? "" : "s"}. Change those first, or rename the type instead.`);
    const { error } = await sb.from("social_content_types").delete().eq("id", id);
    if (error) return fail(error.message);
    refresh();
    return { ok: true } as Result;
  })) as Result;
}

/** Rename a phase everywhere it is used, so plans, templates and the Settings list stay in step. */
export async function renamePhase(from: string, to: string): Promise<Result> {
  return (await guard(async () => {
    const sb = await db();
    const name = to.trim();
    if (!name) return fail("Name the phase.");
    if (name === from) return { ok: true } as Result;
    const [a, b] = await Promise.all([
      sb.from("social_template_steps").update({ phase: name }).eq("phase", from),
      sb.from("social_posts").update({ phase: name }).eq("phase", from),
    ]);
    if (a.error || b.error) return fail((a.error ?? b.error)!.message);
    refresh();
    return { ok: true } as Result;
  })) as Result;
}

export async function saveLabels(labels: Labels): Promise<Result> {
  return (await guard(async () => {
    const sb = await db();
    const { mergeLabels } = await import("./labels");
    const clean = mergeLabels(labels);
    const { error } = await sb.from("social_settings").upsert({ key: "labels", value: clean });
    if (error) return fail(error.message);
    refresh();
    return { ok: true } as Result;
  })) as Result;
}

/** A cohort's start date drives its reveal schedule, so changing it rebuilds the reveals that haven't been touched. */
export async function setCohortStart(id: string, date: string): Promise<Result> {
  return rebuildReveals(id, date);
}

/* ---------- manual-post ping ---------- */

/** Post the ready-to-publish package to Slack: caption to copy, tags, hashtags and the media links. Needs SLACK_WEBHOOK_URL in the host's environment. */
export async function notifySlack(postId: string): Promise<Result> {
  return (await guard(async () => {
    const sb = await db();
    const hook = process.env.SLACK_WEBHOOK_URL;
    if (!hook) return fail("Slack isn't connected yet. Ask Jared to connect it, then try again.");
    let host = "";
    try { host = new URL(hook).hostname; } catch { /* handled below */ }
    if (host !== "hooks.slack.com") return fail("SLACK_WEBHOOK_URL must be a hooks.slack.com address.");
    const { data: p } = await sb.from("social_posts").select("*").eq("id", postId).single();
    if (!p) return fail("Post not found.");
    if (!["Approved", "Scheduled"].includes(p.status)) return fail("Only approved posts can be sent to Slack.");
    const [{ data: pl }, { data: media }, { data: set }, { data: dflt }] = await Promise.all([
      sb.from("social_post_platforms").select("*").eq("post_id", postId),
      sb.from("social_media").select("*").eq("post_id", postId),
      p.hashtag_set_id ? sb.from("social_hashtag_sets").select("*").eq("id", p.hashtag_set_id).maybeSingle() : Promise.resolve({ data: null }),
      sb.from("social_settings").select("value").eq("key", "default_hashtag_set_id").maybeSingle(),
    ]);
    const tags = set ?? (dflt?.value ? (await sb.from("social_hashtag_sets").select("*").eq("id", dflt.value as string).maybeSingle()).data : null);
    const links = await Promise.all((media ?? []).map(async (m) => {
      if (m.drive_url) return `<${m.drive_url}|${m.kind ?? "file"} (Drive)>`;
      const { data } = await sb.storage.from("social_media").createSignedUrl(m.storage_path as string, 60 * 60 * 24);
      return data?.signedUrl ? `<${data.signedUrl}|${m.kind ?? "file"}: ${(m.storage_path as string).split("/").pop()}>` : null;
    }));
    // Slack limits a text block to 3000 characters, and a triple backtick inside a caption would end the copy box early.
    const box = (t: string) => "```" + t.replace(/```/g, "'''").slice(0, 2800) + "```";
    const sec = (text: string) => ({ type: "section", text: { type: "mrkdwn", text } });
    const when = `${fmtDate(p.scheduled_date, { weekday: "long", month: "short", day: "numeric" })}${p.scheduled_time ? ` · ${fmtTime(p.scheduled_time)} Central` : ""}`;
    const names = (pl ?? []).map((x) => PLATFORM_NAME[x.platform] ?? x.platform);
    const mediaLinks = links.filter(Boolean) as string[];
    const blocks: object[] = [
      sec(`<!channel> *Ready to post*\n*${p.title}*`),
      { type: "context", elements: [{ type: "mrkdwn", text: `:calendar: ${when}   :iphone: ${names.join(", ") || "No platform"}` }] },
      { type: "divider" },
      ...(pl ?? []).flatMap((x) => {
        const n = PLATFORM_NAME[x.platform] ?? x.platform;
        const out = [sec(`*${n} caption*\n${x.caption ? box(x.caption) : "_No caption._"}`)];
        if (x.platform === "youtube") {
          if (x.yt_title) out.push(sec(`*YouTube title*\n${box(x.yt_title)}`));
          if (x.yt_description) out.push(sec(`*YouTube description*\n${box(x.yt_description)}`));
          if (x.yt_playlist) out.push(sec(`*YouTube playlist:* ${x.yt_playlist}`));
        }
        return out;
      }),
      ...(p.tags.length || p.collaborators.length || tags?.tags?.length ? [sec([
        p.tags.length ? `*Tag:* ${p.tags.join(" ")}` : "",
        p.collaborators.length ? `*Collaborators:* ${p.collaborators.join(" ")}` : "",
        tags?.tags?.length ? `*Hashtags*\n${box(tags.tags.join(" "))}` : "",
      ].filter(Boolean).join("\n"))] : []),
      ...(mediaLinks.length ? [sec(`*Media* _(download links work for 24 hours)_\n${mediaLinks.map((l) => `• ${l}`).join("\n")}`)] : []),
      { type: "divider" },
      { type: "actions", elements: [{ type: "button", text: { type: "plain_text", text: "Open in the dashboard" }, url: `https://social.speakersisland.com/?post=${p.id}`, style: "primary" }] },
      { type: "context", elements: [{ type: "mrkdwn", text: "Post it, then paste the live link in the dashboard to mark it Live." }] },
    ];
    const res = await fetch(hook, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: `<!channel> Ready to post: ${p.title}`, blocks: blocks.slice(0, 50) }) });
    if (!res.ok) return fail(`Slack answered ${res.status}.`);
    return { ok: true } as Result;
  })) as Result;
}
