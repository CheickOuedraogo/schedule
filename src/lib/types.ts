export const COLORS = {
  indigo: "#6366f1",
  sky: "#0ea5e9",
  teal: "#14b8a6",
  green: "#22c55e",
  amber: "#f59e0b",
  orange: "#f97316",
  rose: "#f43f5e",
  violet: "#a855f7",
  slate: "#64748b",
} as const;

export type ColorKey = keyof typeof COLORS;
export const COLOR_KEYS = Object.keys(COLORS) as ColorKey[];

export interface CalEvent {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  /** Minutes since midnight. */
  start: number;
  end: number;
  title: string;
  color: ColorKey;
  place?: string;
  note?: string;
  /** An obligation: fixed, so it cannot be dragged, stretched or deleted by accident, and clearing a week keeps it. */
  locked?: boolean;
}

/** A reusable block, dragged from the sidebar onto the week. */
export interface Template {
  id: string;
  title: string;
  color: ColorKey;
  duration: number;
  place?: string;
  /** Blocks dropped from this template are obligations. */
  locked?: boolean;
}

export interface Data {
  version: 1;
  events: CalEvent[];
  templates: Template[];
}

export interface Slot {
  date: string;
  start: number;
  end: number;
}

export const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);
