// Small labelled inputs shared by the forms.

import { useEffect, useState } from "react";
import type { ReactNode } from "react";

import { InfoTip } from "./InfoTip";

interface BaseProps {
  label: string;
  id: string;
  /** Shown as the input's placeholder (e.g. "empty = off"). */
  hint?: string;
  /** Longer explanation, shown on demand via an info button next to the label. */
  info?: string;
}

/** Vertical bar between two pieces of inline status text, in place of a plain "·". */
export function Sep() {
  return <span className="sep" aria-hidden="true" />;
}

function Label({ label, info }: { label: string; info?: string }) {
  return (
    <span className="field-label">
      {label}
      {info && <InfoTip text={info} />}
    </span>
  );
}

/** Plain single-line text input with a label and, optionally, a hint and an info tip. */
export function TextField({ label, id, value, onChange, hint, info }: BaseProps & { value: string; onChange: (v: string) => void }) {
  return (
    <label className="field" htmlFor={id}>
      <Label label={label} info={info} />
      <input id={id} type="text" value={value} placeholder={hint} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

/**
 * Matches a (possibly incomplete) decimal number, accepting either "." or "," as the
 * separator. A plain `<input type="number">` only accepts ".", but on a Spanish Windows
 * keyboard layout the numpad's decimal key commonly sends "," instead (it follows the
 * regional number format, not the physical key), which made every such field silently
 * refuse decimals. Kept as its own text input (not type="number") so this is enforced
 * here instead of at the mercy of the browser's locale-dependent parsing.
 */
const PARTIAL_NUMBER = /^-?\d*[.,]?\d*$/;

function formatNumber(value: number | null): string {
  return value === null ? "" : String(value);
}

/** Numeric input where an empty box means "unknown" (null). Accepts "," or "." as the
 * decimal separator (see `PARTIAL_NUMBER`). */
export function NumberField({ label, id, value, onChange, hint, info }: BaseProps & { value: number | null; onChange: (v: number | null) => void }) {
  const [text, setText] = useState(() => formatNumber(value));
  // Re-sync when the value changes from outside (e.g. loaded from the device or
  // settings); harmless while the user is mid-keystroke, since committing the same
  // number back does not change `value` and so does not re-run this effect.
  useEffect(() => setText(formatNumber(value)), [value]);

  const handleChange = (raw: string) => {
    if (!PARTIAL_NUMBER.test(raw)) return; // stray character: leave the field as it was
    setText(raw);
    if (raw === "") return onChange(null);
    if (/[-.,]$/.test(raw)) return; // incomplete ("-", "12.", "12,"): wait for more digits
    const parsed = Number(raw.replace(",", "."));
    if (!Number.isNaN(parsed)) onChange(parsed);
  };

  return (
    <label className="field" htmlFor={id}>
      <Label label={label} info={info} />
      <input id={id} type="text" inputMode="decimal" value={text} placeholder={hint} onChange={(e) => handleChange(e.target.value)} />
    </label>
  );
}

export function SelectField<T extends string | number>({ label, id, value, options, onChange, allowEmpty, info }: BaseProps & { value: T | null | ""; options: { value: T; label: string }[]; onChange: (v: T | null) => void; allowEmpty?: boolean }) {
  return (
    <label className="field" htmlFor={id}>
      <Label label={label} info={info} />
      <select
        id={id}
        value={value ?? ""}
        onChange={(e) => {
          const picked = options.find((o) => String(o.value) === e.target.value);
          onChange(picked ? picked.value : null);
        }}
      >
        {allowEmpty && <option value="">—</option>}
        {options.map((o) => <option key={String(o.value)} value={String(o.value)}>{o.label}</option>)}
      </select>
    </label>
  );
}

/**
 * Two-way switch for a setting that is, and will always be, exactly one of two
 * states (an enable flag, a polarity), as opposed to `SelectField`'s open list.
 */
export function ToggleField<T extends string | number>({
  label,
  id,
  value,
  options,
  onChange,
  info,
  disabled,
}: BaseProps & { value: T; options: [{ value: T; label: string }, { value: T; label: string }]; onChange: (v: T) => void; disabled?: boolean }) {
  const [off, on] = options;
  const isOn = value === on.value;
  return (
    <label className="field" htmlFor={id}>
      <Label label={label} info={info} />
      <span className="toggle-row">
        <button type="button" id={id} role="switch" aria-checked={isOn} className="toggle" data-on={isOn} disabled={disabled} onClick={() => onChange(isOn ? off.value : on.value)}>
          <span className="toggle-knob" />
        </button>
        <span className="toggle-text">{isOn ? on.label : off.label}</span>
      </span>
    </label>
  );
}

/** Titled card grouping related fields; `aside` sits beside the title (e.g. a count or a button). */
export function Section({ title, children, aside, info, icon, danger }: { title: string; children: ReactNode; aside?: ReactNode; info?: string; icon?: ReactNode; danger?: boolean }) {
  return (
    <section className={danger ? "panel panel-danger" : "panel"}>
      <div className="panel-head">
        <h3>{icon}{title}{info && <InfoTip text={info} />}</h3>
        {aside}
      </div>
      {children}
    </section>
  );
}
