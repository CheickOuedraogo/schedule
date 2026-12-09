import { Icon } from "./Icon";
import { Modal } from "./Modal";

const SHORTCUTS: [string[], string][] = [
  [["Glisser dans le vide"], "créer un créneau"],
  [["Alt", "glisser"], "dupliquer un créneau"],
  [["Ctrl", "C"], "copier le créneau sélectionné"],
  [["Ctrl", "V"], "le coller sous la souris"],
  [["Suppr"], "supprimer le créneau sélectionné"],
  [["L"], "en faire une obligation, ou l'inverse"],
  [["Ctrl", "Z"], "annuler"],
  [["Ctrl", "Maj", "Z"], "rétablir"],
  [["←", "→"], "semaine précédente, suivante"],
  [["T"], "revenir à aujourd'hui"],
  [["Échap"], "désélectionner, annuler un glisser"],
  [["?"], "afficher cette aide"],
];

export function ShortcutsDialog({ onClose }: { onClose(): void }) {
  return (
    <Modal title="Raccourcis clavier" onClose={onClose}>
      <div className="form">
        <div className="form-head plain">
          <h2 className="dialog-title">Raccourcis clavier</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Fermer" autoFocus>
            <Icon name="close" />
          </button>
        </div>
        <dl className="keys">
          {SHORTCUTS.map(([keys, what]) => (
            <div key={what} className="key-row">
              <dt>
                {keys.map((k, i) =>
                  // Gestures ("glisser…") are words, not keys.
                  k.length > 1 && k === k.toLowerCase() ? (
                    <span key={k}>
                      <span className="plus">+</span>
                      <span className="key-text">{k}</span>
                    </span>
                  ) : k.includes(" ") ? (
                    <span key={k} className="key-text">
                      {k}
                    </span>
                  ) : (
                    <span key={k}>
                      {i > 0 && keys[i - 1] !== "←" && <span className="plus">+</span>}
                      <kbd>{k}</kbd>
                    </span>
                  ),
                )}
              </dt>
              <dd>{what}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Modal>
  );
}
