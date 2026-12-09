import type { CalEvent } from "./types";

export interface Placed {
  ev: CalEvent;
  col: number;
  cols: number;
}

/** Lay out one day's events side by side where they overlap, like most calendars do. */
export function layoutDay(events: CalEvent[]): Placed[] {
  const sorted = [...events].sort((a, b) => a.start - b.start || b.end - a.end);
  const out: Placed[] = [];
  let cluster: Placed[] = [];
  let columns: number[] = [];
  let clusterEnd = -1;

  const flush = () => {
    for (const p of cluster) p.cols = columns.length;
    out.push(...cluster);
    cluster = [];
    columns = [];
  };

  for (const ev of sorted) {
    if (ev.start >= clusterEnd) flush();
    let col = columns.findIndex((end) => end <= ev.start);
    if (col === -1) col = columns.push(ev.end) - 1;
    else columns[col] = ev.end;
    cluster.push({ ev, col, cols: 0 });
    clusterEnd = Math.max(clusterEnd, ev.end);
  }
  flush();
  return out;
}
