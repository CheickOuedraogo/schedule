import { useCallback, useEffect, useReducer } from "react";
import type { CalEvent, Data, Template } from "./types";
import { COLOR_KEYS, uid } from "./types";
import type { WeekClip } from "./week";

const DATA_KEY = "schedule:data:v1";
const CLIP_KEY = "schedule:clipboard:v1";
const HISTORY_LIMIT = 100;

export const DEFAULT_TEMPLATES: Template[] = [
  { id: "tpl-travail", title: "Travail", color: "indigo", duration: 120 },
  { id: "tpl-rdv", title: "Rendez-vous", color: "rose", duration: 60, locked: true },
  { id: "tpl-tache", title: "Tâche", color: "sky", duration: 60 },
  { id: "tpl-pause", title: "Pause", color: "teal", duration: 30 },
  { id: "tpl-repas", title: "Repas", color: "amber", duration: 60 },
  { id: "tpl-sport", title: "Sport", color: "green", duration: 60 },
  { id: "tpl-trajet", title: "Trajet", color: "slate", duration: 30 },
  { id: "tpl-loisirs", title: "Loisirs", color: "violet", duration: 120 },
];

/** Earlier default lists. A user who never touched them gets the current list instead. */
const PREVIOUS_DEFAULTS: Template[][] = [
  [
    { id: "tpl-cours", title: "Cours", color: "indigo", duration: 90 },
    { id: "tpl-td", title: "TD / TP", color: "sky", duration: 120 },
    { id: "tpl-revisions", title: "Révisions", color: "violet", duration: 60 },
    { id: "tpl-projet", title: "Projet", color: "teal", duration: 120 },
    { id: "tpl-sport", title: "Sport", color: "green", duration: 60 },
    { id: "tpl-repas", title: "Repas", color: "amber", duration: 45 },
    { id: "tpl-job", title: "Job", color: "orange", duration: 180 },
  ],
  [
    { id: "tpl-travail", title: "Travail", color: "indigo", duration: 120 },
    { id: "tpl-reunion", title: "Réunion", color: "sky", duration: 60, locked: true },
    { id: "tpl-rdv", title: "Rendez-vous", color: "rose", duration: 60, locked: true },
    { id: "tpl-formation", title: "Formation", color: "violet", duration: 90 },
    { id: "tpl-sport", title: "Sport", color: "green", duration: 60 },
    { id: "tpl-repas", title: "Repas", color: "amber", duration: 60 },
    { id: "tpl-trajet", title: "Trajet", color: "slate", duration: 30 },
    { id: "tpl-perso", title: "Temps perso", color: "teal", duration: 90 },
  ],
];

const sameTemplates = (a: Template[], b: Template[]) =>
  a.length === b.length &&
  a.every((t, i) => {
    const u = b[i];
    return t.id === u.id && t.title === u.title && t.color === u.color && t.duration === u.duration && !!t.locked === !!u.locked && !t.place;
  });

export function upgradeTemplates(templates: Template[]): Template[] {
  return PREVIOUS_DEFAULTS.some((old) => sameTemplates(templates, old)) ? DEFAULT_TEMPLATES : templates;
}

const emptyData = (): Data => ({ version: 1, events: [], templates: DEFAULT_TEMPLATES });

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

function cleanEvent(v: unknown): CalEvent | null {
  if (!isObj(v)) return null;
  const { date, start, end, title, color, place, note, locked } = v;
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  if (typeof start !== "number" || typeof end !== "number" || !(start >= 0 && end > start && end <= 1440)) return null;
  return {
    id: typeof v.id === "string" ? v.id : uid(),
    date,
    start,
    end,
    title: typeof title === "string" ? title : "",
    color: COLOR_KEYS.includes(color as never) ? (color as CalEvent["color"]) : "indigo",
    ...(typeof place === "string" && place ? { place } : {}),
    ...(typeof note === "string" && note ? { note } : {}),
    ...(locked === true ? { locked: true } : {}),
  };
}

function cleanTemplate(v: unknown): Template | null {
  if (!isObj(v)) return null;
  const { title, color, duration, place, locked } = v;
  if (typeof title !== "string" || typeof duration !== "number" || !(duration > 0 && duration <= 1440)) return null;
  return {
    id: typeof v.id === "string" ? v.id : uid(),
    title,
    color: COLOR_KEYS.includes(color as never) ? (color as Template["color"]) : "indigo",
    duration,
    ...(typeof place === "string" && place ? { place } : {}),
    ...(locked === true ? { locked: true } : {}),
  };
}

/** Validate anything that claims to be saved data (localStorage or an imported file). */
export function parseData(raw: unknown): Data | null {
  if (!isObj(raw) || !Array.isArray(raw.events)) return null;
  const events = raw.events.map(cleanEvent).filter((e): e is CalEvent => e !== null);
  const templates = Array.isArray(raw.templates)
    ? upgradeTemplates(raw.templates.map(cleanTemplate).filter((t): t is Template => t !== null))
    : DEFAULT_TEMPLATES;
  return { version: 1, events, templates };
}

function load(): Data {
  try {
    const raw = localStorage.getItem(DATA_KEY);
    return (raw && parseData(JSON.parse(raw))) || emptyData();
  } catch {
    return emptyData();
  }
}

export function loadClip(): WeekClip | null {
  try {
    const raw = localStorage.getItem(CLIP_KEY);
    return raw ? (JSON.parse(raw) as WeekClip) : null;
  } catch {
    return null;
  }
}

export function saveClip(clip: WeekClip) {
  try {
    localStorage.setItem(CLIP_KEY, JSON.stringify(clip));
  } catch {
    /* storage full or blocked: the clip still lives in memory */
  }
}

interface History {
  past: Data[];
  present: Data;
  future: Data[];
}

type Action = { type: "update"; fn: (d: Data) => Data } | { type: "undo" } | { type: "redo" };

function reducer(h: History, a: Action): History {
  switch (a.type) {
    case "update": {
      const next = a.fn(h.present);
      if (next === h.present) return h;
      return { past: [...h.past.slice(-HISTORY_LIMIT + 1), h.present], present: next, future: [] };
    }
    case "undo":
      if (!h.past.length) return h;
      return { past: h.past.slice(0, -1), present: h.past[h.past.length - 1], future: [h.present, ...h.future] };
    case "redo":
      if (!h.future.length) return h;
      return { past: [...h.past, h.present], present: h.future[0], future: h.future.slice(1) };
  }
}

/** App data with undo/redo, saved to localStorage on every change. */
export function useSchedule() {
  const [h, dispatch] = useReducer(reducer, undefined, () => ({ past: [], present: load(), future: [] }));

  useEffect(() => {
    try {
      localStorage.setItem(DATA_KEY, JSON.stringify(h.present));
    } catch {
      /* ignore quota errors */
    }
  }, [h.present]);

  const update = useCallback((fn: (d: Data) => Data) => dispatch({ type: "update", fn }), []);
  const undo = useCallback(() => dispatch({ type: "undo" }), []);
  const redo = useCallback(() => dispatch({ type: "redo" }), []);

  return { data: h.present, update, undo, redo, canUndo: h.past.length > 0, canRedo: h.future.length > 0 };
}
