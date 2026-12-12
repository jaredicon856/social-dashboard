import { describe, expect, it } from "vitest";
import {
  needsPreCheck,
  addDays, applyStoryRule, canSchedule, canTransition, feedMix, findPlaceholders, generateCastCycle,
  generateCohortReveals, generateOrganic, moveByHand, onEdit, preSubmitCheck, problems, resetToTemplate,
  rescheduleCycle, toInstant, weekdayMon0, DEFAULT_MIX_GOALS,
} from "..";
import { cohort, cohortSteps, organic, organicSteps, speakerSteps } from "./fixtures";

const GLENN = { name: "Glenn Way", season: 1 };

describe("dates", () => {
  it("adds days across month and year ends", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-01-04", -45)).toBe("2026-11-20");
  });
  it("weekday is Monday-based", () => {
    expect(weekdayMon0("2026-12-14")).toBe(0);
    expect(weekdayMon0("2026-12-17")).toBe(3);
  });
  it("converts Chicago wall time across DST", () => {
    expect(toInstant("2027-03-13", "09:00").toISOString()).toBe("2027-03-13T15:00:00.000Z"); // CST
    expect(toInstant("2027-03-15", "09:00").toISOString()).toBe("2027-03-15T14:00:00.000Z"); // CDT
  });
});

describe("speaker cycle", () => {
  const items = generateCastCycle(speakerSteps, "2026-12-17", GLENN);
  it("matches Glenn Way's tab to the day (16 items, Nov 26 to Dec 24)", () => {
    expect(items.map((i) => i.date)).toEqual([
      "2026-11-26", "2026-12-03", "2026-12-07", "2026-12-09", "2026-12-10", "2026-12-10", "2026-12-10",
      "2026-12-13", "2026-12-13", "2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18",
      "2026-12-19", "2026-12-24",
    ]);
  });
  it("shows internal steps as tasks and the rest as posts", () => {
    expect(items.filter((i) => i.itemKind === "task")).toHaveLength(6);
    expect(items.filter((i) => i.itemKind === "post")).toHaveLength(10);
  });
  it("adds the optional upsell only on opt-in", () => {
    const withUpsell = generateCastCycle(speakerSteps, "2026-12-17", { ...GLENN, includeOptional: true });
    expect(withUpsell).toHaveLength(17);
    expect(withUpsell.some((i) => i.date === "2026-12-22")).toBe(true);
  });
  it("fills [Name] and leaves other placeholders for a human", () => {
    const reveal = items.find((i) => i.postType === "Cast reveal podcast w/ Justin")!;
    expect(reveal.title).toContain("Glenn Way");
    expect(reveal.hook).toContain("Meet Glenn Way");
    expect(findPlaceholders(reveal.hook).length).toBeGreaterThan(0);
  });
});

describe("rescheduling and locks", () => {
  const items = generateCastCycle(speakerSteps, "2026-12-17", GLENN);
  const posts = items.map((i, n) => ({ id: `p${n}`, stepId: i.stepId, date: i.date, dateLocked: false }));
  it("moves every unlocked post when the episode date moves", () => {
    const r = rescheduleCycle(posts, speakerSteps, "2026-12-20");
    expect(r.every((x) => x.changed)).toBe(true);
    expect(r.find((x) => x.id === "p12")!.date).toBe("2026-12-20");
  });
  it("keeps a hand-moved post on its date, and reset unlocks it", () => {
    const moved = { ...posts[12], ...moveByHand("2026-12-18") };
    const r = rescheduleCycle([moved, posts[11]], speakerSteps, "2026-12-20");
    expect(r[0]).toMatchObject({ date: "2026-12-18", changed: false });
    const step = speakerSteps.find((s) => s.id === moved.stepId)!;
    expect(resetToTemplate(step, "2026-12-20")).toEqual({ date: "2026-12-20", dateLocked: false });
  });
});

describe("organic and the Story rule", () => {
  const org = generateOrganic(organicSteps, organic.config.start_week, organic.config.repeat_weeks);
  const speaker = generateCastCycle(speakerSteps, "2026-12-17", GLENN);
  const all = [...speaker, ...org];
  it("repeats 6 posts a week for 26 weeks, no Fridays", () => {
    expect(org).toHaveLength(6 * 26);
    expect(org.some((i) => weekdayMon0(i.date) === 4)).toBe(false);
  });
  it("rejects a start date that is not a Monday", () => {
    expect(() => generateOrganic(organicSteps, "2026-12-15", 1)).toThrow();
  });
  it("moves Tue, Wed, Sat organic Feed posts to Story in Glenn's week", () => {
    const out = applyStoryRule(all, { enabled: true }).filter((i) => i.scope === "organic");
    const moved = out.filter((i) => i.placementAutoMoved).map((i) => i.date);
    expect(moved).toEqual(["2026-12-15", "2026-12-16", "2026-12-19"]);
    expect(out.find((i) => i.date === "2026-12-22")!.placement).toBe("Feed"); // Tue after the cycle
  });
  it("is reversible and off when disabled", () => {
    const on = applyStoryRule(all, { enabled: true });
    const off = applyStoryRule(on, { enabled: false });
    expect(off.some((i) => i.placementAutoMoved)).toBe(false);
  });
  it("Brand drops under 30% of feed in December, and recovers when Stories count", () => {
    const moved = applyStoryRule(all, { enabled: true });
    const feedOnly = feedMix(moved, "2026-12", DEFAULT_MIX_GOALS, { includeStories: false });
    const brand = (m: typeof feedOnly) => m.rows.find((r) => r.mix === "Brand")!.pct!;
    const withStories = feedMix(moved, "2026-12", DEFAULT_MIX_GOALS, { includeStories: true });
    expect(brand(feedOnly)).toBeLessThan(30);
    expect(brand(withStories)).toBeGreaterThan(brand(feedOnly));
  });
  it("returns null percentages for an empty month", () => {
    expect(feedMix([], "2026-12", DEFAULT_MIX_GOALS, { includeStories: false }).rows[0].pct).toBeNull();
  });
});

describe("cohort reveals", () => {
  it("counts back from Jan 4 2027: Nov 20 through Jan 3", () => {
    const { items } = generateCohortReveals(cohortSteps, cohort.cohort.start_date);
    expect(items[0].date).toBe("2026-11-20");
    expect(items.at(-1)!.date).toBe("2027-01-03");
  });
  it("gives each member a Wednesday slot and warns when slots run out", () => {
    const members = Array.from({ length: 4 }, (_, i) => ({ name: `M${i}` }));
    const { items, warnings } = generateCohortReveals(cohortSteps, "2027-01-04", members);
    const reveals = items.filter((i) => i.castMemberName);
    expect(reveals.map((r) => r.date)).toEqual(["2026-12-23", "2026-12-30"]);
    expect(warnings).toHaveLength(2);
  });
});

describe("approval rules", () => {
  it("allows forward steps and sends-back, nothing else", () => {
    expect(canTransition("Idea", "In progress")).toBe(true);
    expect(canTransition("Idea", "Approved")).toBe(false);
    expect(canTransition("Approved", "Ready for approval")).toBe(true);
    expect(canTransition("Live", "Idea")).toBe(false);
  });
  it("only Approved posts can be scheduled", () => {
    expect(canSchedule("Ready for approval")).toBe(false);
    expect(canSchedule("Approved")).toBe(true);
  });
  it("editing an approved caption sends the post back", () => {
    expect(onEdit("Approved", ["caption"])).toEqual({ status: "Ready for approval", clearApproval: true, pullFromQueue: false });
    expect(onEdit("Scheduled", ["date"]).pullFromQueue).toBe(true);
    expect(onEdit("Approved", ["other"]).status).toBe("Approved");
  });
  it("blocks submit on missing items and unresolved placeholders", () => {
    const r = preSubmitCheck({
      platforms: [{ platform: "instagram", format: "reel", caption: "Join with [KEYWORD]" }],
      tags: [], requiredTags: ["@jared"], hashtags: [], media: [], hook: "Tomorrow: [episode day]",
      isCollab: true, collaborators: [],
    });
    const codes = r.failures.map((f) => f.code);
    expect(r.ok).toBe(false);
    expect(codes).toEqual(expect.arrayContaining(["placeholder", "media_shape", "cover", "media", "hashtags", "collab"]));
    expect(codes).not.toContain("tag");
  });
  it("passes a complete post", () => {
    const r = preSubmitCheck({
      platforms: [{ platform: "instagram", format: "reel", caption: "Live now" }],
      tags: ["@jared"], requiredTags: ["@jared"], hashtags: ["#speakerisland"],
      media: [{ kind: "video" }, { kind: "cover" }], hook: "Live", cta: "Watch",
      isCollab: true, collaborators: ["@glenn"],
    });
    expect(r).toEqual({ ok: true, failures: [] });
  });
});

describe("the SOP 02 gate", () => {
  it("applies to every forward route past Ready for approval", () => {
    expect(needsPreCheck("Idea", "Approved")).toBe(true);
    expect(needsPreCheck("Idea", "Ready for approval")).toBe(true);
    expect(needsPreCheck("In progress", "Live")).toBe(true);
  });
  it("does not apply to moves that start at or after the gate, or stay before it", () => {
    expect(needsPreCheck("Ready for approval", "Approved")).toBe(false);
    expect(needsPreCheck("Approved", "Scheduled")).toBe(false);
    expect(needsPreCheck("Idea", "In progress")).toBe(false);
    expect(needsPreCheck("Done", "Idea")).toBe(false);
  });
});

describe("problems", () => {
  const base = { itemKind: "post" as const, placement: "Feed" as const, hasMedia: true, hasCaption: true };
  it("flags unapproved posts due within 48h, incomplete approved posts, and empty days", () => {
    const now = new Date("2026-12-11T16:00:00Z");
    const out = problems(
      [
        { id: "a", date: "2026-12-12", status: "Idea", ...base },
        { id: "b", date: "2026-12-20", status: "Idea", ...base },
        { id: "c", date: "2026-12-13", status: "Approved", ...base, hasMedia: false },
      ],
      now,
      { from: "2026-12-11", to: "2026-12-13" },
    );
    expect(out.filter((p) => p.type === "due_not_approved").map((p) => p.postId)).toEqual(["a"]);
    expect(out.filter((p) => p.type === "approved_incomplete").map((p) => p.postId)).toEqual(["c"]);
    expect(out.filter((p) => p.type === "no_feed_post").map((p) => p.date)).toEqual(["2026-12-11"]);
  });
});
