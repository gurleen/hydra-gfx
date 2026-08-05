import { useState } from "react";
import type { CSSProperties } from "react";

export interface SwitchProps {
  checked?: boolean;
  defaultChecked?: boolean;
  onChange?: (checked: boolean) => void;
  /** Uppercase label left of the rocker */
  label?: string;
  /** Position captions, default ["OFF","ON"] */
  labels?: [string, string];
  disabled?: boolean;
  style?: CSSProperties;
}

/** Two-position rocker switch with text positions (OFF/ON, AUTO/MAN, …). */
export function Switch({ checked, defaultChecked = false, onChange, label, labels = ["OFF", "ON"], disabled, style }: SwitchProps) {
  const [internal, setInternal] = useState(defaultChecked);
  const isChecked = checked ?? internal;

  function toggle() {
    if (disabled) return;
    const next = !isChecked;
    if (checked === undefined) setInternal(next);
    onChange?.(next);
  }

  return (
    <div style={{ display: "inline-flex", alignItems: "center", gap: 6, ...style }}>
      {label && (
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
      )}
      <button
        type="button"
        role="switch"
        aria-checked={isChecked}
        disabled={disabled}
        onClick={toggle}
        style={{
          position: "relative",
          display: "inline-flex",
          height: "var(--ctl-h)",
          padding: 2,
          background: "var(--surface-input)",
          border: "1px solid var(--line-2)",
          borderRadius: "var(--radius-1)",
          boxShadow: "var(--inset-input)",
          cursor: disabled ? "default" : "pointer",
          opacity: disabled ? 0.4 : 1,
        }}
      >
        {labels.map((text, i) => {
          const active = (i === 1) === isChecked;
          return (
            <span
              key={text}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: 34,
                borderRadius: "var(--radius-0)",
                fontFamily: "var(--font-mono)",
                fontSize: "var(--fs-10)",
                fontWeight: 700,
                letterSpacing: "var(--label-tracking)",
                background: active ? "var(--grad-btn)" : "transparent",
                boxShadow: active ? "var(--bevel-raised)" : "none",
                color: active ? "var(--fg-1)" : "var(--fg-3)",
              }}
            >
              {text}
            </span>
          );
        })}
      </button>
    </div>
  );
}
