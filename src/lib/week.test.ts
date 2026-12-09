import { describe, expect, it } from "vitest";
import { clearWeek, copyWeek, pasteWeek } from "./week";
import { layoutDay } from "./layout";
import { addDays, fmtDuration, isoWeek, parseTime, startOfWeek } from "./time";
import { DEFAULT_TEMPLATES, parseData } from "./store";
import type { CalEvent } from "./types";

const ev = (id: string, date: string, start: number, end: number, title = id): CalEvent => ({
  id,
  date,
  start,
  end,
  title,
  color: "indigo",
});

describe("time", () => {
  it("finds the Monday of a week", () => {
    expect(startOfWeek("2026-12-09")).toBe("2026-12-07");
    expect(startOfWeek("2026-12-13")).toBe("2026-12-07");
    expect(startOfWeek("2026-12-07")).toBe("2026-12-07");
  });
  it("crosses months and years", () => {
    expect(addDays("2026-12-28", 7)).toBe("2027-01-04");
    expect(startOfWeek("2027-01-01")).toBe("2026-12-28");
  });
  it("computes ISO week numbers", () => {
    expect(isoWeek("2026-12-09")).toBe(50);
    expect(isoWeek("2027-01-01")).toBe(53);
    expect(isoWeek("2027-01-04")).toBe(1);
  });
  it("formats and parses", () => {
    expect(fmtDuration(90)).toBe("1h30");
    expect(fmtDuration(45)).toBe("45 min");
    expect(parseTime("08:30")).toBe(510);
    expect(parseTime("nope")).toBeNull();
  });
});

describe("week copy and paste", () => {
  const events = [ev("a", "2026-12-07", 480, 570), ev("b", "2026-12-11", 600, 720), ev("c", "2026-12-14", 0, 60)];

  it("copies only the given week, by weekday", () => {
    const clip = copyWeek(events, "2026-12-07");
    expect(clip.items.map((i) => [i.title, i.day])).toEqual([
      ["a", 0],
      ["b", 4],
    ]);
  });

  it("pastes onto another week with new ids", () => {
    const clip = copyWeek(events, "2026-12-07");
    const out = pasteWeek(events, clip, "2026-12-14", "merge");
    const pasted = out.slice(events.length);
    expect(pasted.map((e) => [e.title, e.date])).toEqual([
      ["a", "2026-12-14"],
      ["b", "2026-12-18"],
    ]);
    expect(new Set(out.map((e) => e.id)).size).toBe(out.length);
  });

  it("does not duplicate when pasted twice", () => {
    const clip = copyWeek(events, "2026-12-07");
    const once = pasteWeek(events, clip, "2026-12-14", "merge");
    // Same reference: nothing changed, so no undo step is recorded.
    expect(pasteWeek(once, clip, "2026-12-14", "merge")).toBe(once);
  });

  it("replace empties the target week first", () => {
    const clip = copyWeek(events, "2026-12-07");
    const out = pasteWeek(events, clip, "2026-12-14", "replace");
    expect(out.find((e) => e.id === "c")).toBeUndefined();
    expect(clearWeek(out, "2026-12-14").map((e) => e.id)).toEqual(["a", "b"]);
  });
});

describe("obligations", () => {
  const events = [{ ...ev("rdv", "2026-12-07", 540, 600), locked: true }, ev("libre", "2026-12-08", 600, 660)];

  it("survive clearing a week", () => {
    expect(clearWeek(events, "2026-12-07").map((e) => e.id)).toEqual(["rdv"]);
    expect(clearWeek(events, "2026-12-07", true)).toEqual([]);
  });

  it("stay put when a week is replaced, and travel when copied", () => {
    const clip = copyWeek([ev("x", "2026-11-30", 0, 60)], "2026-11-30");
    const out = pasteWeek(events, clip, "2026-12-07", "replace");
    expect(out.map((e) => e.title)).toEqual(["rdv", "x"]);
    expect(copyWeek(events, "2026-12-07").items.find((i) => i.title === "rdv")?.locked).toBe(true);
  });

  it("are kept by parseData, and only when true", () => {
    const d = parseData({ events: [{ ...ev("a", "2026-12-07", 0, 60), locked: true }, { ...ev("b", "2026-12-07", 0, 60), locked: "yes" }] });
    expect(d?.events.map((e) => e.locked)).toEqual([true, undefined]);
  });
});

describe("layout", () => {
  it("puts overlapping events side by side", () => {
    const out = layoutDay([ev("a", "d", 0, 60), ev("b", "d", 30, 90), ev("c", "d", 120, 180)]);
    const by = Object.fromEntries(out.map((p) => [p.ev.id, [p.col, p.cols]]));
    expect(by).toEqual({ a: [0, 2], b: [1, 2], c: [0, 1] });
  });
  it("reuses a freed column", () => {
    const out = layoutDay([ev("a", "d", 0, 60), ev("b", "d", 0, 180), ev("c", "d", 60, 120)]);
    const by = Object.fromEntries(out.map((p) => [p.ev.id, [p.col, p.cols]]));
    expect(by).toEqual({ b: [0, 2], a: [1, 2], c: [1, 2] });
  });
});

describe("parseData", () => {
  it("drops invalid events and keeps valid ones", () => {
    const d = parseData({ events: [ev("a", "2026-12-07", 0, 60), { date: "bad" }, ev("b", "2026-12-07", 60, 30)] });
    expect(d?.events.map((e) => e.id)).toEqual(["a"]);
    expect(d?.templates.length).toBeGreaterThan(0);
  });
  it("swaps an untouched old default block list for the current one", () => {
    const old = [
      { id: "tpl-cours", title: "Cours", color: "indigo", duration: 90 },
      { id: "tpl-td", title: "TD / TP", color: "sky", duration: 120 },
      { id: "tpl-revisions", title: "Révisions", color: "violet", duration: 60 },
      { id: "tpl-projet", title: "Projet", color: "teal", duration: 120 },
      { id: "tpl-sport", title: "Sport", color: "green", duration: 60 },
      { id: "tpl-repas", title: "Repas", color: "amber", duration: 45 },
      { id: "tpl-job", title: "Job", color: "orange", duration: 180 },
    ];
    expect(parseData({ events: [], templates: old })?.templates).toEqual(DEFAULT_TEMPLATES);
    const edited = old.map((t, i) => (i === 0 ? { ...t, title: "Maths" } : t));
    expect(parseData({ events: [], templates: edited })?.templates[0].title).toBe("Maths");
  });
  it("rejects garbage", () => {
    expect(parseData("hello")).toBeNull();
  });
});
