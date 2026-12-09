import type { CalEvent } from "./types";
import { uid } from "./types";
import { weekDays } from "./time";

/** A copied week: events stripped of their id and date, keyed by weekday (0 = Monday). */
export interface WeekClip {
  from: string;
  items: (Omit<CalEvent, "id" | "date"> & { day: number })[];
}

export function eventsOfWeek(events: CalEvent[], monday: string): CalEvent[] {
  const days = new Set(weekDays(monday));
  return events.filter((e) => days.has(e.date));
}

export function copyWeek(events: CalEvent[], monday: string): WeekClip {
  const days = weekDays(monday);
  const items = eventsOfWeek(events, monday).map(({ id: _id, date, ...rest }) => ({ ...rest, day: days.indexOf(date) }));
  return { from: monday, items };
}

/** Remove a week's events. Obligations stay unless `withObligations` is set. */
export function clearWeek(events: CalEvent[], monday: string, withObligations = false): CalEvent[] {
  const days = new Set(weekDays(monday));
  return events.filter((e) => !days.has(e.date) || (e.locked && !withObligations));
}

const same = (a: Omit<CalEvent, "id">, b: Omit<CalEvent, "id">) =>
  a.date === b.date && a.start === b.start && a.end === b.end && a.title === b.title;

/**
 * Paste a copied week onto the week starting at `monday`.
 * "merge" keeps what is there and skips exact duplicates, so pasting twice is harmless;
 * "replace" empties the target week first, except its obligations.
 */
export function pasteWeek(events: CalEvent[], clip: WeekClip, monday: string, mode: "merge" | "replace"): CalEvent[] {
  const days = weekDays(monday);
  const base = mode === "replace" ? clearWeek(events, monday) : events;
  const added: CalEvent[] = [];
  for (const { day, ...rest } of clip.items) {
    const candidate = { ...rest, date: days[day] };
    if (base.some((e) => same(e, candidate)) || added.some((e) => same(e, candidate))) continue;
    added.push({ ...candidate, id: uid() });
  }
  if (mode === "merge" && !added.length) return events;
  return [...base, ...added];
}
