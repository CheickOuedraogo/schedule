import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { RefObject, PointerEvent as ReactPointerEvent } from "react";
import type { CalEvent, Slot, Template } from "./types";
import { DAY_MINUTES, SNAP, clamp, snap } from "./time";

export const HOUR_PX = 52;
const THRESHOLD = 4;
const EDGE = 48;

export type DragState =
  | { kind: "move"; id: string; copy: boolean; slot: Slot; active: boolean }
  | { kind: "resize"; id: string; slot: Slot; active: boolean }
  | { kind: "create"; slot: Slot; active: boolean }
  | { kind: "template"; tpl: Template; x: number; y: number; slot: Slot | null; active: boolean };

interface Options {
  colsRef: RefObject<HTMLDivElement | null>;
  scrollRef: RefObject<HTMLDivElement | null>;
  days: string[];
  onMove(id: string, slot: Slot, copy: boolean): void;
  onResize(id: string, slot: Slot): void;
  onCreate(slot: Slot): void;
  onDropTemplate(tpl: Template, slot: Slot): void;
  onClickEvent(id: string): void;
  /** Someone tried to drag an obligation. */
  onBlocked(id: string): void;
  onClickTemplate(tpl: Template): void;
  onTemplateDragStart(): void;
}

interface Hit {
  day: number;
  minute: number;
  inside: boolean;
}

/**
 * Pointer-based drag and drop for the week grid. One gesture is one undo step:
 * nothing is committed until the pointer is released.
 */
export function useDrag(o: Options) {
  const opts = useRef(o);
  useLayoutEffect(() => {
    opts.current = o;
  });
  const [drag, setDrag] = useState<DragState | null>(null);
  const cleanup = useRef<(() => void) | null>(null);

  useEffect(() => () => cleanup.current?.(), []);

  const hit = useCallback((x: number, y: number): Hit | null => {
    const cols = opts.current.colsRef.current;
    const scroller = opts.current.scrollRef.current;
    if (!cols || !scroller) return null;
    const r = cols.getBoundingClientRect();
    const s = scroller.getBoundingClientRect();
    const n = opts.current.days.length;
    const day = clamp(Math.floor(((x - r.left) / r.width) * n), 0, n - 1);
    const minute = ((y - r.top) / HOUR_PX) * 60;
    const inside = x >= Math.max(r.left, s.left) && x <= Math.min(r.right, s.right) && y >= s.top && y <= s.bottom;
    return { day, minute, inside };
  }, []);

  /** Shared gesture plumbing: threshold, auto-scroll, release and cancel. */
  const run = useCallback(
    (
      e: ReactPointerEvent,
      initial: DragState,
      compute: (prev: DragState, x: number, y: number, ev: PointerEvent | null) => DragState,
      finish: (last: DragState) => void,
    ) => {
      cleanup.current?.();
      const x0 = e.clientX;
      const y0 = e.clientY;
      let last = { x: x0, y: y0 };
      let state = initial;
      let raf = 0;
      setDrag(state);

      const apply = (ev: PointerEvent | null) => {
        state = compute(state, last.x, last.y, ev);
        setDrag(state);
      };

      const tick = () => {
        const scroller = opts.current.scrollRef.current;
        if (scroller && state.active) {
          const r = scroller.getBoundingClientRect();
          const dy = last.y < r.top + EDGE ? -1 : last.y > r.bottom - EDGE ? 1 : 0;
          if (dy && last.x >= r.left && last.x <= r.right) {
            const depth = dy < 0 ? r.top + EDGE - last.y : last.y - (r.bottom - EDGE);
            const before = scroller.scrollTop;
            scroller.scrollTop += dy * Math.min(18, 4 + depth / 3);
            if (scroller.scrollTop !== before) apply(null);
          }
        }
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);

      const onMove = (ev: PointerEvent) => {
        last = { x: ev.clientX, y: ev.clientY };
        if (!state.active) {
          if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < THRESHOLD) return;
          state = { ...state, active: true };
          document.body.dataset.dragging = state.kind;
          if (state.kind === "template") opts.current.onTemplateDragStart();
        }
        apply(ev);
      };
      const end = (commit: boolean) => {
        stop();
        if (commit) finish(state);
      };
      const onUp = () => end(true);
      const onCancel = () => end(false);
      const onKey = (ev: KeyboardEvent) => {
        if (ev.key === "Escape") end(false);
      };
      const stop = () => {
        cancelAnimationFrame(raf);
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onCancel);
        window.removeEventListener("keydown", onKey);
        delete document.body.dataset.dragging;
        cleanup.current = null;
        setDrag(null);
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onCancel);
      window.addEventListener("keydown", onKey);
      cleanup.current = stop;
    },
    [],
  );

  const startMove = useCallback(
    (e: ReactPointerEvent, ev: CalEvent) => {
      const h = hit(e.clientX, e.clientY);
      if (!h) return;
      const grab = h.minute - ev.start;
      const dur = ev.end - ev.start;
      if (ev.locked) {
        // Obligations do not move: a click still opens them, a drag only says why nothing happens.
        run(
          e,
          { kind: "move", id: ev.id, copy: false, slot: { date: ev.date, start: ev.start, end: ev.end }, active: false },
          (prev) => prev,
          (last) => (last.active ? opts.current.onBlocked(ev.id) : opts.current.onClickEvent(ev.id)),
        );
        return;
      }
      run(
        e,
        { kind: "move", id: ev.id, copy: e.altKey, slot: { date: ev.date, start: ev.start, end: ev.end }, active: false },
        (prev, x, y, pe) => {
          const p = hit(x, y);
          if (!p || prev.kind !== "move") return prev;
          const start = clamp(snap(p.minute - grab), 0, DAY_MINUTES - dur);
          return { ...prev, copy: pe ? pe.altKey : prev.copy, slot: { date: opts.current.days[p.day], start, end: start + dur } };
        },
        (last) => {
          if (last.kind !== "move") return;
          if (!last.active) opts.current.onClickEvent(ev.id);
          else opts.current.onMove(ev.id, last.slot, last.copy);
        },
      );
    },
    [hit, run],
  );

  const startResize = useCallback(
    (e: ReactPointerEvent, ev: CalEvent) => {
      run(
        e,
        { kind: "resize", id: ev.id, slot: { date: ev.date, start: ev.start, end: ev.end }, active: false },
        (prev, x, y) => {
          const p = hit(x, y);
          if (!p || prev.kind !== "resize") return prev;
          const end = clamp(snap(p.minute), ev.start + SNAP, DAY_MINUTES);
          return { ...prev, slot: { ...prev.slot, end } };
        },
        (last) => {
          if (last.kind === "resize" && last.active) opts.current.onResize(ev.id, last.slot);
        },
      );
    },
    [hit, run],
  );

  const startCreate = useCallback(
    (e: ReactPointerEvent) => {
      const h = hit(e.clientX, e.clientY);
      if (!h) return;
      const date = opts.current.days[h.day];
      const touch = e.pointerType === "touch";
      const anchor = clamp(Math.floor(h.minute / SNAP) * SNAP, 0, DAY_MINUTES - SNAP);
      const tap: Slot = { date, start: Math.min(anchor, DAY_MINUTES - 60), end: Math.min(anchor, DAY_MINUTES - 60) + 60 };
      run(
        e,
        { kind: "create", slot: tap, active: false },
        (prev, x, y) => {
          const p = hit(x, y);
          if (!p || prev.kind !== "create" || touch) return prev;
          const cur = clamp(snap(p.minute), 0, DAY_MINUTES);
          const start = Math.min(anchor, cur);
          const end = Math.max(anchor + SNAP, cur, start + SNAP);
          return { ...prev, slot: { date, start, end } };
        },
        (last) => {
          // With a finger, dragging on empty space scrolls or swipes between days: only a tap creates.
          if (last.kind === "create" && !(touch && last.active)) opts.current.onCreate(last.slot);
        },
      );
    },
    [hit, run],
  );

  const startTemplate = useCallback(
    (e: ReactPointerEvent, tpl: Template) => {
      const grab = Math.min(30, tpl.duration / 2);
      run(
        e,
        { kind: "template", tpl, x: e.clientX, y: e.clientY, slot: null, active: false },
        (prev, x, y) => {
          if (prev.kind !== "template") return prev;
          const p = hit(x, y);
          if (!p?.inside) return { ...prev, x, y, slot: null };
          const start = clamp(snap(p.minute - grab), 0, DAY_MINUTES - tpl.duration);
          return { ...prev, x, y, slot: { date: opts.current.days[p.day], start, end: start + tpl.duration } };
        },
        (last) => {
          if (last.kind !== "template") return;
          if (!last.active) opts.current.onClickTemplate(tpl);
          else if (last.slot) opts.current.onDropTemplate(tpl, last.slot);
        },
      );
    },
    [hit, run],
  );

  return { drag, startMove, startResize, startCreate, startTemplate };
}
