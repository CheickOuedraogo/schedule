import { useEffect, useMemo, useState } from "react";
import type { PointerEvent as ReactPointerEvent, RefObject } from "react";
import type { CalEvent, Slot, Template } from "../lib/types";
import { COLORS } from "../lib/types";
import { layoutDay } from "../lib/layout";
import type { DragState } from "../lib/useDrag";
import { HOUR_PX } from "../lib/useDrag";
import { DAY_NAMES, fmtDuration, fmtTime, parseISODate, today } from "../lib/time";
import { Icon } from "./Icon";

interface Props {
  days: string[];
  events: CalEvent[];
  draft: Slot | null;
  drag: DragState | null;
  selected: string | null;
  armed: Template | null;
  colsRef: RefObject<HTMLDivElement | null>;
  scrollRef: RefObject<HTMLDivElement | null>;
  onPointerDownEvent(e: ReactPointerEvent, ev: CalEvent, edge: boolean): void;
  onPointerDownEmpty(e: ReactPointerEvent): void;
}

const HOURS = Array.from({ length: 24 }, (_, i) => i);
/** 0 = Monday. */
const weekday = (iso: string) => (parseISODate(iso).getDay() + 6) % 7;

function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);
  return now;
}

export function WeekGrid(p: Props) {
  const now = useNow();
  const todayIso = today();
  const nowMin = now.getHours() * 60 + now.getMinutes();

  // While moving or resizing, show the event at its preview position.
  const shown = useMemo(() => {
    const d = p.drag;
    if (!d?.active || (d.kind !== "move" && d.kind !== "resize")) return p.events;
    const out = p.events.map((e) => (e.id === d.id && !(d.kind === "move" && d.copy) ? { ...e, ...d.slot } : e));
    if (d.kind === "move" && d.copy) {
      const src = p.events.find((e) => e.id === d.id);
      if (src) out.push({ ...src, ...d.slot, id: "__copy__" });
    }
    return out;
  }, [p.events, p.drag]);

  const byDay = useMemo(() => p.days.map((date) => layoutDay(shown.filter((e) => e.date === date))), [shown, p.days]);

  const totals = useMemo(
    () => p.days.map((date) => p.events.filter((e) => e.date === date).reduce((s, e) => s + e.end - e.start, 0)),
    [p.events, p.days],
  );

  const ghost: { slot: Slot; color: string; title: string } | null = (() => {
    const d = p.drag;
    if (d?.kind === "create" && d.active) return { slot: d.slot, color: COLORS.indigo, title: "Nouveau" };
    if (d?.kind === "template" && d.slot) return { slot: d.slot, color: COLORS[d.tpl.color], title: d.tpl.title };
    if (p.draft) return { slot: p.draft, color: COLORS.indigo, title: "Nouveau" };
    return null;
  })();

  const activeId = p.drag?.active && (p.drag.kind === "move" || p.drag.kind === "resize") ? p.drag.id : null;

  return (
    <div
      className={`grid-scroll${p.days.length === 1 ? " is-day" : ""}`}
      ref={p.scrollRef}
      data-armed={p.armed ? "" : undefined}
      style={{ ["--n" as string]: p.days.length }}
    >
      <div className="grid-head">
        <div className="corner" />
        {p.days.map((date, i) => {
          const d = parseISODate(date);
          return (
            <div key={date} className={`day-head${date === todayIso ? " is-today" : ""}`}>
              <span className="dname">{DAY_NAMES[weekday(date)]}</span>
              <span className="dnum">{d.getDate()}</span>
              <span className="dtotal">{totals[i] ? fmtDuration(totals[i]) : ""}</span>
            </div>
          );
        })}
      </div>

      <div className="grid-body" style={{ height: 24 * HOUR_PX, ["--hour" as string]: `${HOUR_PX}px` }}>
        <div className="hours">
          {HOURS.map((h) => (
            <div key={h} className="hour" style={{ top: h * HOUR_PX }}>
              {h ? `${String(h).padStart(2, "0")}:00` : ""}
            </div>
          ))}
        </div>

        <div className="cols" ref={p.colsRef}>
          {p.days.map((date, i) => (
            <div
              key={date}
              className={`col${date === todayIso ? " is-today" : ""}${weekday(date) >= 5 ? " is-weekend" : ""}`}
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                p.onPointerDownEmpty(e);
              }}
            >
              {byDay[i].map(({ ev, col, cols }) => {
                const h = ((ev.end - ev.start) / 60) * HOUR_PX;
                const compact = ev.end - ev.start < 45;
                const cls = [
                  "event",
                  compact && "is-compact",
                  ev.id === activeId && !ev.locked && "is-dragging",
                  ev.locked && "is-locked",
                  ev.id === "__copy__" && "is-dragging",
                  ev.id === p.selected && "is-selected",
                ]
                  .filter(Boolean)
                  .join(" ");
                return (
                  <div
                    key={ev.id}
                    className={cls}
                    style={{
                      top: (ev.start / 60) * HOUR_PX,
                      height: Math.max(h, 14),
                      left: `calc(${(col / cols) * 100}% + 2px)`,
                      width: `calc(${100 / cols}% - 5px)`,
                      ["--c" as string]: COLORS[ev.color],
                    }}
                    onPointerDown={(e) => {
                      if (e.button !== 0) return;
                      e.stopPropagation();
                      p.onPointerDownEvent(e, ev, (e.target as HTMLElement).classList.contains("resize"));
                    }}
                    title={`${ev.locked ? "Obligation · " : ""}${ev.title || "Sans titre"} · ${fmtTime(ev.start)} – ${fmtTime(ev.end)}${ev.place ? ` · ${ev.place}` : ""}`}
                  >
                    <div className="ev-title">
                      {ev.locked && (
                        <span className="ev-lock" aria-label="Obligation">
                          <Icon name="lock" size={11} />
                        </span>
                      )}
                      {ev.title || "Sans titre"}
                    </div>
                    <div className="ev-meta">
                      {fmtTime(ev.start)} – {fmtTime(ev.end)}
                      {ev.place && !compact ? <span className="ev-place"> · {ev.place}</span> : null}
                    </div>
                    {!ev.locked && <div className="resize" />}
                  </div>
                );
              })}

              {ghost && ghost.slot.date === date && (
                <div
                  className="event is-ghost"
                  style={{
                    top: (ghost.slot.start / 60) * HOUR_PX,
                    height: ((ghost.slot.end - ghost.slot.start) / 60) * HOUR_PX,
                    left: 2,
                    right: 3,
                    ["--c" as string]: ghost.color,
                  }}
                >
                  <div className="ev-title">{ghost.title}</div>
                  <div className="ev-meta">
                    {fmtTime(ghost.slot.start)} – {fmtTime(ghost.slot.end)}
                  </div>
                </div>
              )}

              {date === todayIso && <div className="now" style={{ top: (nowMin / 60) * HOUR_PX }} />}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
