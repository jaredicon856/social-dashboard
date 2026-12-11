import { fromZonedTime } from "date-fns-tz";
import type { ISODate } from "./types";

export const DEFAULT_TZ = "America/Chicago";

function parts(d: ISODate): [number, number, number] {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d);
  if (!m) throw new Error(`Bad date: ${d}`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

function utc(d: ISODate): Date {
  const [y, mo, da] = parts(d);
  return new Date(Date.UTC(y, mo - 1, da));
}

export function addDays(d: ISODate, n: number): ISODate {
  const t = utc(d);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}

/** 0 = Monday ... 6 = Sunday */
export function weekdayMon0(d: ISODate): number {
  return (utc(d).getUTCDay() + 6) % 7;
}

export function mondayOf(d: ISODate): ISODate {
  return addDays(d, -weekdayMon0(d));
}

export function diffDays(a: ISODate, b: ISODate): number {
  return Math.round((utc(a).getTime() - utc(b).getTime()) / 86_400_000);
}

export function monthOf(d: ISODate): string {
  return d.slice(0, 7);
}

/** Wall-clock date + time in a zone to a UTC instant. Missing time means 00:00. */
export function toInstant(date: ISODate, time: string | null | undefined, tz: string = DEFAULT_TZ): Date {
  const hhmm = time && /^\d{2}:\d{2}/.test(time) ? time.slice(0, 5) : "00:00";
  return fromZonedTime(`${date}T${hhmm}:00`, tz);
}
