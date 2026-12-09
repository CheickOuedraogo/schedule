import type { PointerEvent as ReactPointerEvent } from "react";
import type { ColorKey, Template } from "../lib/types";
import { COLORS } from "../lib/types";
import { fmtDuration } from "../lib/time";
import { Icon } from "./Icon";

export interface Stat {
  title: string;
  color: ColorKey;
  minutes: number;
}

interface Props {
  templates: Template[];
  armed: Template | null;
  stats: Stat[];
  /** Minutes of obligations this week. */
  fixed: number;
  open: boolean;
  onClose(): void;
  onPointerDownTemplate(e: ReactPointerEvent, tpl: Template): void;
  onEditTemplate(tpl: Template): void;
  onNewTemplate(): void;
}

export function Sidebar(p: Props) {
  const total = p.stats.reduce((s, x) => s + x.minutes, 0);
  const max = Math.max(1, ...p.stats.map((s) => s.minutes));

  return (
    <aside className={`sidebar${p.open ? " is-open" : ""}`}>
      <div className="brand">
        <span className="logo" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </span>
        <div>
          <strong>Schedule</strong>
          <small>Ta semaine, en blocs</small>
        </div>
        <button className="icon-btn only-mobile" onClick={p.onClose} aria-label="Fermer">
          <Icon name="close" />
        </button>
      </div>

      <section>
        <header className="section-head">
          <h2>Blocs</h2>
          <button className="icon-btn" onClick={p.onNewTemplate} aria-label="Nouveau bloc" title="Nouveau bloc">
            <Icon name="plus" />
          </button>
        </header>
        <p className="hint">Glisse un bloc sur la semaine, ou touche-le puis touche un créneau. Le cadenas marque une obligation.</p>
        <ul className="templates">
          {p.templates.map((t) => (
            <li
              key={t.id}
              className={`tpl${p.armed?.id === t.id ? " is-armed" : ""}`}
              style={{ ["--c" as string]: COLORS[t.color] }}
              onPointerDown={(e) => {
                if (e.button !== 0 || (e.target as HTMLElement).closest("button")) return;
                p.onPointerDownTemplate(e, t);
              }}
            >
              <span className="tpl-swatch" />
              <span className="tpl-title">{t.title}</span>
              {t.locked && (
                <span className="tpl-lock" title="Obligation" aria-label="Obligation">
                  <Icon name="lock" size={13} />
                </span>
              )}
              <span className="tpl-dur">{fmtDuration(t.duration)}</span>
              <button className="tpl-edit" onClick={() => p.onEditTemplate(t)} aria-label={`Modifier ${t.title}`}>
                <Icon name="edit" size={15} />
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <header className="section-head">
          <h2>Cette semaine</h2>
          <span className="total">{fmtDuration(total)}</span>
        </header>
        {p.fixed > 0 && (
          <p className="fixed">
            <Icon name="lock" size={13} /> {fmtDuration(p.fixed)} obligatoires
            {total > p.fixed ? ` · ${fmtDuration(total - p.fixed)} libres` : ""}
          </p>
        )}
        {p.stats.length === 0 ? (
          <p className="hint">Rien de prévu pour l'instant.</p>
        ) : (
          <ul className="stats">
            {p.stats.map((s) => (
              <li key={s.title} style={{ ["--c" as string]: COLORS[s.color] }}>
                <div className="stat-row">
                  <span>{s.title || "Sans titre"}</span>
                  <span>{fmtDuration(s.minutes)}</span>
                </div>
                <div className="bar">
                  <i style={{ width: `${(s.minutes / max) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="shortcuts">
        <h2>Raccourcis</h2>
        <dl>
          <dt>Glisser dans le vide</dt>
          <dd>créer</dd>
          <dt>Alt + glisser</dt>
          <dd>dupliquer</dd>
          <dt>Ctrl C / Ctrl V</dt>
          <dd>copier un bloc</dd>
          <dt>Suppr</dt>
          <dd>supprimer</dd>
          <dt>L</dt>
          <dd>obligation</dd>
          <dt>Ctrl Z</dt>
          <dd>annuler</dd>
          <dt>← →</dt>
          <dd>changer de semaine</dd>
          <dt>T</dt>
          <dd>aujourd'hui</dd>
        </dl>
      </section>

      <footer className="credit">
        par <a href="https://cheick.dev">Cheick Ouedraogo</a> · <a href="https://github.com/CheickOuedraogo/schedule">code source</a>
      </footer>
    </aside>
  );
}
