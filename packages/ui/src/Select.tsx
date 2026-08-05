import type { CSSProperties } from "react";

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  label?: string;
  width?: number;
  disabled?: boolean;
  style?: CSSProperties;
}

export function Select({ value, onChange, options, label, width, disabled, style }: SelectProps) {
  const select = (
    <select
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      style={{
        width: width ? `${width}px` : "100%",
        height: "var(--ctl-h)",
        padding: "0 var(--ctl-pad-x)",
        background: "var(--surface-input)",
        color: "var(--fg-1)",
        border: "1px solid var(--line-2)",
        borderRadius: "var(--radius-1)",
        boxShadow: "var(--inset-input)",
        fontFamily: "var(--font-mono)",
        fontSize: "var(--fs-11)",
        outline: "none",
        cursor: disabled ? "default" : "pointer",
        opacity: disabled ? 0.4 : 1,
      }}
    >
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
  );

  if (!label) return select;

  return (
    <label style={{ display: "flex", alignItems: "center", gap: 6, ...style }}>
      <span
        style={{
          fontSize: "var(--fs-10)",
          color: "var(--fg-2)",
          letterSpacing: "var(--label-tracking)",
          textTransform: "uppercase",
          whiteSpace: "nowrap",
        }}
      >
        {label}
      </span>
      {select}
    </label>
  );
}

export function SegmentedControl({ value, onChange, options, disabled, style }: SelectProps) {
  return (
    <div
      style={{
        display: "inline-flex",
        height: "var(--ctl-h)",
        padding: 2,
        background: "var(--surface-input)",
        border: "1px solid var(--line-2)",
        borderRadius: "var(--radius-1)",
        boxShadow: "var(--inset-input)",
        ...style,
      }}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            disabled={disabled}
            onClick={() => onChange(opt.value)}
            style={{
              padding: "0 10px",
              borderRadius: "var(--radius-0)",
              border: "none",
              fontFamily: "var(--font-mono)",
              fontSize: "var(--fs-10)",
              fontWeight: 600,
              letterSpacing: "var(--label-tracking)",
              textTransform: "uppercase",
              cursor: disabled ? "default" : "pointer",
              background: active ? "var(--info-bg)" : "transparent",
              color: active ? "var(--accent-hi)" : "var(--fg-3)",
            }}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
