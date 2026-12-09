import { Icon } from "./Icon";

/** The obligation switch shared by the event and block editors. */
export function LockToggle({ value, onChange, hint }: { value: boolean; onChange(v: boolean): void; hint: string }) {
  return (
    <button type="button" className={`lock-toggle${value ? " is-on" : ""}`} aria-pressed={value} onClick={() => onChange(!value)}>
      <span className="lock-icon">
        <Icon name={value ? "lock" : "unlock"} size={16} />
      </span>
      <span className="lock-text">
        <strong>Obligation</strong>
        <small>{hint}</small>
      </span>
      <span className="switch" aria-hidden="true" />
    </button>
  );
}
