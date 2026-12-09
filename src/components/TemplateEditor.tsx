import { useState } from "react";
import type { FormEvent } from "react";
import type { ColorKey, Template } from "../lib/types";
import { ColorPicker } from "./ColorPicker";
import { Icon } from "./Icon";
import { Modal } from "./Modal";
import { LockToggle } from "./LockToggle";

const DURATIONS = [30, 45, 60, 90, 120, 150, 180, 240];

interface Props {
  tpl: Template;
  isNew: boolean;
  onSave(t: Template): void;
  onDelete(id: string): void;
  onClose(): void;
}

export function TemplateEditor(p: Props) {
  const [title, setTitle] = useState(p.tpl.title);
  const [color, setColor] = useState<ColorKey>(p.tpl.color);
  const [hours, setHours] = useState(Math.floor(p.tpl.duration / 60));
  const [minutes, setMinutes] = useState(p.tpl.duration % 60);
  const [place, setPlace] = useState(p.tpl.place ?? "");
  const [locked, setLocked] = useState(!!p.tpl.locked);
  const duration = hours * 60 + minutes;
  const valid = title.trim() !== "" && duration >= 15 && duration <= 1440;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    p.onSave({ id: p.tpl.id, title: title.trim(), color, duration, ...(place.trim() ? { place: place.trim() } : {}), ...(locked ? { locked: true } : {}) });
  };

  return (
    <Modal title={p.isNew ? "Nouveau bloc" : "Modifier le bloc"} onClose={p.onClose}>
      <form onSubmit={submit} className="form">
        <div className="form-head" style={{ ["--c" as string]: `var(--${color})` }}>
          <input className="title-input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Nom du bloc" autoFocus aria-label="Nom" />
          <button type="button" className="icon-btn" onClick={p.onClose} aria-label="Fermer">
            <Icon name="close" />
          </button>
        </div>

        <div className="field">
          <span>Durée</span>
          <div className="chips">
            {DURATIONS.map((d) => (
              <button
                key={d}
                type="button"
                className={`chip${d === duration ? " is-on" : ""}`}
                onClick={() => {
                  setHours(Math.floor(d / 60));
                  setMinutes(d % 60);
                }}
              >
                {d < 60 ? `${d} min` : `${Math.floor(d / 60)}h${d % 60 ? String(d % 60).padStart(2, "0") : ""}`}
              </button>
            ))}
          </div>
          <div className="row tight">
            <input type="number" min={0} max={24} value={hours} onChange={(e) => setHours(Math.max(0, Number(e.target.value) || 0))} aria-label="Heures" />
            <span>h</span>
            <input type="number" min={0} max={59} step={5} value={minutes} onChange={(e) => setMinutes(Math.max(0, Number(e.target.value) || 0))} aria-label="Minutes" />
            <span>min</span>
          </div>
        </div>

        <label className="field">
          <span>Lieu par défaut</span>
          <input value={place} onChange={(e) => setPlace(e.target.value)} placeholder="Facultatif" />
        </label>

        <div className="field">
          <span>Couleur</span>
          <ColorPicker value={color} onChange={setColor} />
        </div>

        <LockToggle value={locked} onChange={setLocked} hint="Les créneaux posés depuis ce bloc seront des obligations." />

        <div className="actions">
          {!p.isNew && (
            <button type="button" className="btn danger" onClick={() => p.onDelete(p.tpl.id)}>
              <Icon name="trash" size={16} /> Supprimer
            </button>
          )}
          <span className="spacer" />
          <button type="submit" className="btn primary" disabled={!valid}>
            {p.isNew ? "Créer le bloc" : "Enregistrer"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
