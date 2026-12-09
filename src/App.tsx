import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import type { CalEvent, Data, Slot, Template } from "./lib/types";
import { uid } from "./lib/types";
import { loadClip, parseData, saveClip, useSchedule } from "./lib/store";
import { clearWeek, copyWeek, eventsOfWeek, pasteWeek } from "./lib/week";
import type { WeekClip } from "./lib/week";
import { HOUR_PX, useDrag } from "./lib/useDrag";
import { DAY_MINUTES, addDays, clamp, parseISODate, fmtWeekRange, isoWeek, snap, startOfWeek, today, weekDays } from "./lib/time";
import { WeekGrid } from "./components/WeekGrid";
import { Sidebar } from "./components/Sidebar";
import type { Stat } from "./components/Sidebar";
import { EventEditor } from "./components/EventEditor";
import { TemplateEditor } from "./components/TemplateEditor";
import { Icon } from "./components/Icon";
import type { IconName } from "./components/Icon";

interface Toast {
  id: number;
  text: string;
  undo?: boolean;
}

const weekFromHash = () => {
  const m = /^#(\d{4}-\d{2}-\d{2})$/.exec(location.hash);
  return startOfWeek(m ? m[1] : today());
};

const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

const isTyping = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName));

export default function App() {
  const { data, update, undo, redo, canUndo, canRedo } = useSchedule();
  const [monday, setMonday] = useState(weekFromHash);
  const [selected, setSelected] = useState<string | null>(null);
  const [editor, setEditor] = useState<{ ev: CalEvent; isNew: boolean } | null>(null);
  const [tplEditor, setTplEditor] = useState<{ tpl: Template; isNew: boolean } | null>(null);
  const [clip, setClip] = useState<WeekClip | null>(loadClip);
  const [eventClip, setEventClip] = useState<CalEvent | null>(null);
  const [armed, setArmed] = useState<Template | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const colsRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const hover = useRef<{ day: number; minute: number } | null>(null);

  const days = useMemo(() => weekDays(monday), [monday]);
  const weekEvents = useMemo(() => eventsOfWeek(data.events, monday), [data.events, monday]);

  useEffect(() => {
    history.replaceState(null, "", monday === startOfWeek(today()) ? location.pathname : `#${monday}`);
  }, [monday]);

  useEffect(() => {
    const onHash = () => setMonday(weekFromHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  // Open on the morning, not at midnight.
  useLayoutEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 7 * HOUR_PX;
  }, []);

  const notify = useCallback((text: string, withUndo = false) => setToast({ id: Date.now(), text, undo: withUndo }), []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), toast.undo ? 6000 : 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const setEvents = useCallback((fn: (events: CalEvent[]) => CalEvent[]) => update((d) => ({ ...d, events: fn(d.events) })), [update]);

  /* ---------- drag and drop ---------- */

  const addFromTemplate = useCallback(
    (tpl: Template, slot: Slot) => {
      const ev: CalEvent = {
        id: uid(),
        ...slot,
        title: tpl.title,
        color: tpl.color,
        ...(tpl.place ? { place: tpl.place } : {}),
        ...(tpl.locked ? { locked: true } : {}),
      };
      setEvents((evs) => [...evs, ev]);
      setSelected(ev.id);
    },
    [setEvents],
  );

  const { drag, startMove, startResize, startCreate, startTemplate } = useDrag({
    colsRef,
    scrollRef,
    days,
    onMove(id, slot, copy) {
      if (copy) {
        const src = data.events.find((e) => e.id === id);
        if (!src) return;
        const ev = { ...src, ...slot, id: uid() };
        setEvents((evs) => [...evs, ev]);
        setSelected(ev.id);
        return;
      }
      update((d) => {
        const src = d.events.find((e) => e.id === id);
        if (!src || (src.date === slot.date && src.start === slot.start)) return d;
        return { ...d, events: d.events.map((e) => (e.id === id ? { ...e, ...slot } : e)) };
      });
    },
    onResize(id, slot) {
      update((d) => {
        const src = d.events.find((e) => e.id === id);
        if (!src || src.end === slot.end) return d;
        return { ...d, events: d.events.map((e) => (e.id === id ? { ...e, end: slot.end } : e)) };
      });
    },
    onCreate(slot) {
      if (armed) {
        const start = clamp(slot.start, 0, DAY_MINUTES - armed.duration);
        addFromTemplate(armed, { date: slot.date, start, end: start + armed.duration });
        return;
      }
      setSelected(null);
      setEditor({ ev: { id: uid(), ...slot, title: "", color: "indigo" }, isNew: true });
    },
    onDropTemplate: addFromTemplate,
    onClickEvent(id) {
      const ev = data.events.find((e) => e.id === id);
      if (ev) setEditor({ ev, isNew: false });
    },
    onBlocked() {
      notify("C'est une obligation : ouvre-la et décoche « Obligation » pour la déplacer (ou touche L).");
    },
    onClickTemplate(tpl) {
      setArmed((a) => (a?.id === tpl.id ? null : tpl));
      setSidebarOpen(false);
    },
    onTemplateDragStart() {
      setSidebarOpen(false);
      setArmed(null);
    },
  });

  const onPointerDownEvent = (e: ReactPointerEvent, ev: CalEvent, edge: boolean) => {
    setSelected(ev.id);
    if (edge) startResize(e, ev);
    else startMove(e, ev);
  };

  const trackHover = (e: ReactPointerEvent) => {
    const r = colsRef.current?.getBoundingClientRect();
    if (!r) return;
    hover.current = {
      day: clamp(Math.floor(((e.clientX - r.left) / r.width) * 7), 0, 6),
      minute: ((e.clientY - r.top) / HOUR_PX) * 60,
    };
  };

  /* ---------- single events ---------- */

  const deleteEvent = useCallback(
    (id: string) => {
      setEvents((evs) => evs.filter((e) => e.id !== id));
      setSelected(null);
      setEditor(null);
      notify("Bloc supprimé.", true);
    },
    [setEvents, notify],
  );

  const toggleLock = useCallback(
    (id: string) => {
      const ev = data.events.find((e) => e.id === id);
      if (!ev) return;
      setEvents((evs) => evs.map((e) => (e.id === id ? { ...e, locked: !e.locked || undefined } : e)));
      notify(ev.locked ? `« ${ev.title || "Sans titre"} » n'est plus une obligation.` : `« ${ev.title || "Sans titre"} » est maintenant une obligation.`, true);
    },
    [data.events, setEvents, notify],
  );

  const pasteEvent = useCallback(() => {
    if (!eventClip) return;
    const dur = eventClip.end - eventClip.start;
    const h = hover.current;
    const date = days[h ? h.day : (parseISODate(eventClip.date).getDay() + 6) % 7];
    const start = clamp(h ? snap(h.minute) : eventClip.start, 0, DAY_MINUTES - dur);
    const ev = { ...eventClip, id: uid(), date, start, end: start + dur };
    setEvents((evs) => [...evs, ev]);
    setSelected(ev.id);
  }, [eventClip, days, setEvents]);

  /* ---------- weeks ---------- */

  const goWeek = useCallback((delta: number) => setMonday((m) => addDays(m, delta * 7)), []);
  const goToday = useCallback(() => setMonday(startOfWeek(today())), []);

  const doCopyWeek = () => {
    const c = copyWeek(data.events, monday);
    if (!c.items.length) return notify("Rien à copier : la semaine est vide.");
    setClip(c);
    saveClip(c);
    notify(`Semaine copiée (${plural(c.items.length, "bloc", "blocs")}). Va sur une autre semaine et colle-la.`);
  };

  const doPaste = (mode: "merge" | "replace") => {
    if (!clip) return;
    const before = data.events.length;
    const next = pasteWeek(data.events, clip, monday, mode);
    if (next === data.events) return notify("Tout y est déjà.");
    update((d) => ({ ...d, events: next }));
    const added = next.length - (mode === "replace" ? clearWeek(data.events, monday).length : before);
    notify(mode === "replace" ? "Semaine remplacée." : added ? `${plural(added, "bloc collé", "blocs collés")}.` : "Tout y est déjà.", true);
  };

  const duplicateToNext = () => {
    const c = copyWeek(data.events, monday);
    if (!c.items.length) return notify("Rien à dupliquer : la semaine est vide.");
    const next = addDays(monday, 7);
    setEvents((evs) => pasteWeek(evs, c, next, "merge"));
    setMonday(next);
    notify("Semaine dupliquée sur la suivante.", true);
  };

  const fixedCount = weekEvents.filter((e) => e.locked).length;

  const doClearWeek = (withObligations: boolean) => {
    const removed = withObligations ? weekEvents.length : weekEvents.length - fixedCount;
    if (!removed) return notify("Il ne reste que des obligations : utilise « Tout vider » pour les retirer aussi.");
    setEvents((evs) => clearWeek(evs, monday, withObligations));
    const kept = withObligations || !fixedCount ? "" : ` ${plural(fixedCount, "obligation gardée", "obligations gardées")}.`;
    notify(`Semaine vidée (${plural(removed, "bloc", "blocs")}).${kept}`, true);
  };

  const doExport = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `schedule-${today()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const doImport = async (file: File) => {
    try {
      const parsed = parseData(JSON.parse(await file.text()));
      if (!parsed) throw new Error();
      update((): Data => parsed);
      notify(`Importé : ${plural(parsed.events.length, "bloc", "blocs")}.`, true);
    } catch {
      notify("Ce fichier n'est pas une sauvegarde valide.");
    }
  };

  // The menu is built during render, so reach the hidden input by id rather than through a ref.
  const openImport = () => document.getElementById("import-file")?.click();

  /* ---------- keyboard ---------- */

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (editor || tplEditor || isTyping(e.target)) return;
      const mod = e.ctrlKey || e.metaKey;
      const k = e.key.toLowerCase();
      if (mod && k === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (mod && k === "y") {
        e.preventDefault();
        redo();
      } else if (mod && k === "c" && selected) {
        const ev = data.events.find((x) => x.id === selected);
        if (ev) {
          setEventClip(ev);
          notify(`« ${ev.title || "Sans titre"} » copié. Survole un créneau et fais Ctrl V.`);
        }
      } else if (mod && k === "v" && eventClip) {
        e.preventDefault();
        pasteEvent();
      } else if ((e.key === "Delete" || e.key === "Backspace") && selected) {
        if (data.events.find((x) => x.id === selected)?.locked) notify("C'est une obligation : ouvre-la pour la supprimer, ou touche L pour la déverrouiller.");
        else deleteEvent(selected);
      } else if (!mod && k === "l" && selected) {
        toggleLock(selected);
      } else if (e.key === "Escape") {
        setSelected(null);
        setArmed(null);
        setMenuOpen(false);
      } else if (!mod && e.key === "ArrowLeft") goWeek(-1);
      else if (!mod && e.key === "ArrowRight") goWeek(1);
      else if (!mod && k === "t") goToday();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [editor, tplEditor, selected, data.events, eventClip, undo, redo, pasteEvent, deleteEvent, toggleLock, goWeek, goToday, notify]);

  /* ---------- derived ---------- */

  const stats: Stat[] = useMemo(() => {
    const m = new Map<string, Stat>();
    for (const e of weekEvents) {
      const key = e.title.trim().toLowerCase();
      const s = m.get(key) ?? { title: e.title.trim(), color: e.color, minutes: 0 };
      s.minutes += e.end - e.start;
      m.set(key, s);
    }
    return [...m.values()].sort((a, b) => b.minutes - a.minutes);
  }, [weekEvents]);

  const titles = useMemo(
    () => [...new Set([...data.templates.map((t) => t.title), ...data.events.map((e) => e.title.trim())].filter(Boolean))].slice(0, 50),
    [data],
  );

  const isThisWeek = monday === startOfWeek(today());
  const clipLabel = clip ? `semaine du ${fmtWeekRange(clip.from)}` : "";

  const menu: { icon: IconName; label: string; run(): void; disabled?: boolean; danger?: boolean }[] = [
    { icon: "next", label: "Dupliquer sur la semaine suivante", run: duplicateToNext, disabled: !weekEvents.length },
    { icon: "paste", label: "Coller en remplaçant cette semaine", run: () => doPaste("replace"), disabled: !clip },
    { icon: "eraser", label: fixedCount ? "Vider la semaine (garder les obligations)" : "Vider cette semaine", run: () => doClearWeek(false), disabled: weekEvents.length === fixedCount, danger: true },
    ...(fixedCount
      ? [{ icon: "eraser" as IconName, label: "Tout vider, obligations comprises", run: () => doClearWeek(true), danger: true }]
      : []),
    { icon: "download", label: "Exporter une sauvegarde", run: doExport },
    { icon: "upload", label: "Importer une sauvegarde", run: openImport },
    { icon: "print", label: "Imprimer la semaine", run: () => window.print() },
  ];

  return (
    <div className="app">
      <Sidebar
        templates={data.templates}
        armed={armed}
        stats={stats}
        fixed={weekEvents.filter((e) => e.locked).reduce((s, e) => s + e.end - e.start, 0)}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onPointerDownTemplate={startTemplate}
        onEditTemplate={(tpl) => setTplEditor({ tpl, isNew: false })}
        onNewTemplate={() => setTplEditor({ tpl: { id: uid(), title: "", color: "teal", duration: 60 }, isNew: true })}
      />
      {sidebarOpen && <div className="scrim" onClick={() => setSidebarOpen(false)} />}

      <main className="main">
        <header className="toolbar">
          <button className="icon-btn only-mobile" onClick={() => setSidebarOpen(true)} aria-label="Blocs">
            <Icon name="menu" />
          </button>
          <div className="nav">
            <button className="icon-btn" onClick={() => goWeek(-1)} aria-label="Semaine précédente" title="Semaine précédente (←)">
              <Icon name="left" />
            </button>
            <button className="btn ghost" onClick={goToday} disabled={isThisWeek} title="Aujourd'hui (T)">
              Aujourd'hui
            </button>
            <button className="icon-btn" onClick={() => goWeek(1)} aria-label="Semaine suivante" title="Semaine suivante (→)">
              <Icon name="right" />
            </button>
          </div>
          <h1 className="week-title">
            {fmtWeekRange(monday)}
            <span className="week-num">S{isoWeek(monday)}</span>
          </h1>

          <span className="spacer" />

          <div className="group">
            <button className="icon-btn" onClick={undo} disabled={!canUndo} aria-label="Annuler" title="Annuler (Ctrl Z)">
              <Icon name="undo" />
            </button>
            <button className="icon-btn" onClick={redo} disabled={!canRedo} aria-label="Rétablir" title="Rétablir (Ctrl Maj Z)">
              <Icon name="redo" />
            </button>
          </div>

          <div className="group">
            <button className="btn ghost" onClick={doCopyWeek} title="Copier tous les blocs de cette semaine">
              <Icon name="copy" size={16} />
              <span className="label">Copier la semaine</span>
            </button>
            <button
              className="btn primary"
              onClick={() => doPaste("merge")}
              disabled={!clip || clip.from === monday}
              title={clip ? `Coller la ${clipLabel} ici` : "Copie d'abord une semaine"}
            >
              <Icon name="paste" size={16} />
              <span className="label">Coller</span>
            </button>
          </div>

          <div className="menu-wrap">
            <button className="icon-btn" onClick={() => setMenuOpen((o) => !o)} aria-label="Plus d'actions" aria-expanded={menuOpen}>
              <Icon name="more" />
            </button>
            {menuOpen && (
              <>
                <div className="menu-catch" onClick={() => setMenuOpen(false)} />
                <ul className="menu" role="menu">
                  {menu.map((m) => (
                    <li key={m.label}>
                      <button
                        role="menuitem"
                        className={m.danger ? "danger" : ""}
                        disabled={m.disabled}
                        onClick={() => {
                          setMenuOpen(false);
                          m.run();
                        }}
                      >
                        <Icon name={m.icon} size={16} />
                        {m.label}
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
          <input
            id="import-file"
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void doImport(f);
              e.target.value = "";
            }}
          />
        </header>

        {armed && (
          <div className="armed-bar" style={{ ["--c" as string]: `var(--${armed.color})` }}>
            <span>
              Touche un créneau pour poser <strong>{armed.title}</strong>
            </span>
            <button className="btn ghost" onClick={() => setArmed(null)}>
              Terminer
            </button>
          </div>
        )}

        <div className="grid-wrap" onPointerMove={trackHover}>
          <WeekGrid
            days={days}
            events={weekEvents}
            draft={editor?.isNew ? editor.ev : null}
            drag={drag}
            selected={selected}
            armed={armed}
            colsRef={colsRef}
            scrollRef={scrollRef}
            onPointerDownEvent={onPointerDownEvent}
            onPointerDownEmpty={(e) => {
              setSelected(null);
              startCreate(e);
            }}
          />
          {weekEvents.length === 0 && !drag?.active && !editor && (
            <div className="empty">
              <strong>Semaine vide</strong>
              <span className="only-desktop">Glisse un bloc depuis la gauche, ou clique-glisse dans la grille pour créer un créneau.</span>
              <span className="only-mobile">Ouvre le menu ☰ et touche un bloc, ou touche un créneau pour le créer.</span>
              {clip && clip.from !== monday && (
                <button className="btn primary" onClick={() => doPaste("merge")}>
                  <Icon name="paste" size={16} /> Coller la {clipLabel}
                </button>
              )}
            </div>
          )}
        </div>
      </main>

      {drag?.kind === "template" && drag.active && !drag.slot && (
        <div className="drag-chip" style={{ left: drag.x, top: drag.y, ["--c" as string]: `var(--${drag.tpl.color})` }}>
          {drag.tpl.title}
        </div>
      )}

      {toast && (
        <div className="toast" key={toast.id} role="status">
          <span>{toast.text}</span>
          {toast.undo && (
            <button
              onClick={() => {
                undo();
                setToast(null);
              }}
            >
              Annuler
            </button>
          )}
        </div>
      )}

      {editor && (
        <EventEditor
          key={editor.ev.id}
          ev={editor.ev}
          isNew={editor.isNew}
          days={days}
          templates={data.templates}
          titles={titles}
          onClose={() => setEditor(null)}
          onSave={(ev) => {
            setEvents((evs) => (editor.isNew ? [...evs, ev] : evs.map((e) => (e.id === ev.id ? ev : e))));
            setSelected(ev.id);
            setEditor(null);
          }}
          onDelete={deleteEvent}
          onDuplicate={(ev) => {
            const copy = { ...ev, id: uid(), date: addDays(ev.date, 1) };
            setEvents((evs) => [...evs.map((e) => (e.id === ev.id ? ev : e)), copy]);
            setSelected(copy.id);
            setEditor(null);
            notify("Dupliqué au jour suivant.", true);
          }}
          onSaveAsTemplate={(ev) => {
            const tpl: Template = { id: uid(), title: ev.title, color: ev.color, duration: ev.end - ev.start, ...(ev.place ? { place: ev.place } : {}) };
            update((d) => ({ ...d, templates: [...d.templates, tpl] }));
            notify(`« ${tpl.title} » ajouté aux blocs.`);
          }}
        />
      )}

      {tplEditor && (
        <TemplateEditor
          key={tplEditor.tpl.id}
          tpl={tplEditor.tpl}
          isNew={tplEditor.isNew}
          onClose={() => setTplEditor(null)}
          onSave={(tpl) => {
            update((d) => ({
              ...d,
              templates: tplEditor.isNew ? [...d.templates, tpl] : d.templates.map((t) => (t.id === tpl.id ? tpl : t)),
            }));
            setTplEditor(null);
          }}
          onDelete={(id) => {
            update((d) => ({ ...d, templates: d.templates.filter((t) => t.id !== id) }));
            setTplEditor(null);
            if (armed?.id === id) setArmed(null);
            notify("Bloc retiré de la liste.", true);
          }}
        />
      )}
    </div>
  );
}
