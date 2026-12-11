/** Dates are 'YYYY-MM-DD' strings so time zones can never shift a day. */
export type ISODate = string;
export type Mix = "Speaker" | "Brand" | "Inspiration";
export type Placement = "Feed" | "Story" | "Reshare";
export type Goal = "Grow" | "Apply";
export type ItemKind = "post" | "task";
export type Scope = "cast" | "cohort" | "organic";
export type Platform = "instagram" | "facebook" | "youtube" | "linkedin";

export const STATUS_ORDER = [
  "Idea",
  "In progress",
  "Ready for approval",
  "Approved",
  "Scheduled",
  "Live",
  "Done",
] as const;
export type Status = (typeof STATUS_ORDER)[number];

export interface TemplateStep {
  id: string;
  position: number;
  step: string;
  itemKind: ItemKind;
  /** Speaker and cohort templates: days from the anchor date. */
  offsetDays?: number | null;
  /** Organic template: 0 = Monday. */
  weekday?: number | null;
  phase?: string | null;
  postType?: string | null;
  mix?: Mix | null;
  goal?: Goal | null;
  placement?: Placement | null;
  platforms: Platform[];
  ownerText?: string | null;
  hook?: string | null;
  cta?: string | null;
  sourceFootage?: string | null;
  sopRef?: string | null;
  notes?: string | null;
  /** Optional steps (the Jason Blair upsell) are generated only for cast members flagged for them. */
  optional?: boolean;
  /** Cohort template: one post per cast member instead of one post. */
  repeatPerMember?: boolean;
  calendarLabel?: string | null;
}

export interface PlannedItem {
  stepId: string;
  scope: Scope;
  itemKind: ItemKind;
  title: string;
  date: ISODate;
  phase: string | null;
  postType: string | null;
  mix: Mix | null;
  goal: Goal | null;
  /** What the template says. */
  basePlacement: Placement | null;
  /** After the Story rule. */
  placement: Placement | null;
  placementAutoMoved: boolean;
  platforms: Platform[];
  ownerText: string | null;
  hook: string | null;
  cta: string | null;
  sourceFootage: string | null;
  sopRef: string | null;
  notes: string | null;
  castMemberName?: string;
}

export interface CastInfo {
  name: string;
  season?: number | null;
  /** Include steps marked optional. Default false. */
  includeOptional?: boolean;
}
