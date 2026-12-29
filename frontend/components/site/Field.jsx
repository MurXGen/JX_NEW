/* Labelled number input and two-way switch used by the calculators and samples. */
import s from "./Page.module.css";

export function Field({ id, label, value, onChange, unit, end, type = "text", inputMode = "decimal", ...rest }) {
  return (
    <div className={s.field}>
      <label htmlFor={id}>{label}</label>
      <span className={unit ? s.unit : undefined} data-end={end ? "" : undefined}>
        {unit && <i aria-hidden="true">{unit}</i>}
        <input id={id} className={s.input} type={type} inputMode={inputMode} autoComplete="off" value={value} onChange={(e) => onChange(e.target.value)} {...rest} />
      </span>
    </div>
  );
}

/* options: [value, label, tone?] */
export function Seg({ label, value, onChange, options }) {
  return (
    <div className={s.seg} role="group" aria-label={label}>
      {options.map(([v, l, tone]) => (
        <button key={v} type="button" data-tone={tone} aria-pressed={value === v} onClick={() => onChange(v)}>{l}</button>
      ))}
    </div>
  );
}
