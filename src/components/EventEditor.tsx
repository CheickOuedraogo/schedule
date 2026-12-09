import { useState } from "react";
import type { FormEvent } from "react";
import type { CalEvent, ColorKey, Template } from "../lib/types";
import { DAY_NAMES_LONG, fmtTime, parseISODate, parseTime } from "../lib/time";
import { ColorPicker } from "./ColorPicker";
import { Icon } from "./Icon";
import { LockToggle } from "./LockToggle";
import { Modal } from "./Modal";

interface Props {
  ev: CalEvent;
  isNew: boolean;
  days: string[];
  templates: Template[];
  titles: string[];
  onSave(ev: CalEvent): void;
  onDelete(id: string): void;
  onDuplicate(ev: CalEvent): void;
  onSaveAsTemplate(ev: CalEvent): void;
  onClose(): void;
}

export function EventEditor(p: Props) {
  const [title, setTitle] = useState(p.ev.title);
  const [date, setDate] = useState(p.ev.date);
  const [start, setStart] = useState(fmtTime(p.ev.start));
  const [end, setEnd] = useState(fmtTime(p.ev.end % 1440));
  const [color, setColor] = useState<ColorKey>(p.ev.color);
  const [place, setPlace] = useState(p.ev.place ?? "");
  const [note, setNote] = useState(p.ev.note ?? "");
  const [locked, setLocked] = useState(!!p.ev.locked);

  const s = parseTime(start);
  const e = parseTime(end === "00:00" ? "24:00" : end);
  const valid = s !== null && e !== null && e > s;

  const current = (): CalEvent => ({
    id: p.ev.id,
    date,
    start: s ?? p.ev.start,
    end: e ?? p.ev.end,
    title: title.trim(),
    color,
    ...(place.trim() ? { place: place.trim() } : {}),
    ...(note.trim() ? { note: note.trim() } : {}),
    ...(locked ? { locked: true } : {}),
  });

  const submit = (ev: FormEvent) => {
    ev.preventDefault();
    if (valid) p.onSave(current());
  };

  // Picking a known block's title also picks its colour.
  const onTitle = (v: string) => {
    setTitle(v);
    const tpl = p.templates.find((t) => t.title.toLowerCase() === v.trim().toLowerCase());
    if (tpl) {
      setColor(tpl.color);
      setLocked(!!tpl.locked);
    }
  };

  return (
    <Modal title={p.isNew ? "Nouvel événement" : "Modifier l'événement"} onClose={p.onClose}>
      <form onSubmit={submit} className="form">
        <div className="form-head" style={{ ["--c" as string]: `var(--${color})` }}>
          <input
            className="title-input"
            value={title}
            onChange={(ev) => onTitle(ev.target.value)}
            placeholder="Titre (ex. Réunion, Sport, Courses…)"
            list="titles"
            autoFocus
            aria-label="Titre"
          />
          <datalist id="titles">
            {p.titles.map((t) => (
              <option key={t} value={t} />
            ))}
          </datalist>
          <button type="button" className="icon-btn" onClick={p.onClose} aria-label="Fermer">
            <Icon name="close" />
          </button>
        </div>

        <div className="row">
          <label className="field grow">
            <span>Jour</span>
            <select value={date} onChange={(ev) => setDate(ev.target.value)}>
              {!p.days.includes(date) && <option value={date}>{date}</option>}
              {p.days.map((d, i) => (
                <option key={d} value={d}>
                  {DAY_NAMES_LONG[i]} {parseISODate(d).getDate()}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Début</span>
            <input type="time" step={300} value={start} onChange={(ev) => setStart(ev.target.value)} required />
          </label>
          <label className="field">
            <span>Fin</span>
            <input type="time" step={300} value={end} onChange={(ev) => setEnd(ev.target.value)} required />
          </label>
        </div>
        {!valid && <p className="error">La fin doit être après le début.</p>}

        <label className="field">
          <span>Lieu</span>
          <input value={place} onChange={(ev) => setPlace(ev.target.value)} placeholder="Adresse, salle, lien visio…" />
        </label>

        <div className="field">
          <span>Couleur</span>
          <ColorPicker value={color} onChange={setColor} />
        </div>

        <LockToggle value={locked} onChange={setLocked} hint="Fixe : ne se déplace pas par erreur et reste quand on vide la semaine." />

        <label className="field">
          <span>Note</span>
          <textarea value={note} onChange={(ev) => setNote(ev.target.value)} rows={2} placeholder="Détails, à préparer, à apporter…" />
        </label>

        <div className="actions">
          {!p.isNew && (
            <>
              <button type="button" className="btn danger" onClick={() => p.onDelete(p.ev.id)} title={locked ? "Supprimer cette obligation" : undefined}>
                <Icon name="trash" size={16} /> Supprimer
              </button>
              <button type="button" className="btn ghost" onClick={() => valid && p.onDuplicate(current())} title="Dupliquer au jour suivant">
                <Icon name="duplicate" size={16} /> Dupliquer
              </button>
            </>
          )}
          <button
            type="button"
            className="btn ghost"
            onClick={() => valid && title.trim() && p.onSaveAsTemplate(current())}
            disabled={!title.trim() || !valid}
            title="Ajouter aux blocs réutilisables"
          >
            <Icon name="bookmark" size={16} /> En faire un bloc
          </button>
          <span className="spacer" />
          <button type="submit" className="btn primary" disabled={!valid}>
            {p.isNew ? "Ajouter" : "Enregistrer"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
