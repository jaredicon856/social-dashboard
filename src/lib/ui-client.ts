export { KIND_META, PLATFORM_LABEL, fmtDate, fmtTime } from "./ui";
import { kindOf } from "./ui";
import type { CycleRow, PostRow } from "./types";

export const cycleKindsFrom = (cycles: CycleRow[]) => new Map(cycles.map((c) => [c.id, c.kind as string]));
export const kindOfRows = (p: PostRow, kinds: Map<string, string>) => kindOf(p, kinds);
