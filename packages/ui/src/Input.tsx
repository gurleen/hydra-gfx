import type { CSSProperties, InputHTMLAttributes, TextareaHTMLAttributes } from "react";

const fieldBase: CSSProperties = {
  width: "100%",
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
};

function focusHandlers(el: HTMLElement) {
  el.style.borderColor = "var(--line-3)";
  el.style.boxShadow = "var(--inset-input), var(--focus-ring)";
}
function blurHandlers(el: HTMLElement) {
  el.style.borderColor = "var(--line-2)";
  el.style.boxShadow = "var(--inset-input)";
}

export function Input({ style, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      style={{ ...fieldBase, ...style }}
      onFocus={(e) => focusHandlers(e.currentTarget)}
      onBlur={(e) => blurHandlers(e.currentTarget)}
      {...rest}
    />
  );
}

export function Textarea({ style, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      style={{ ...fieldBase, height: "auto", minHeight: 64, padding: "var(--sp-3) var(--ctl-pad-x)", resize: "vertical", ...style }}
      onFocus={(e) => focusHandlers(e.currentTarget)}
      onBlur={(e) => blurHandlers(e.currentTarget)}
      {...rest}
    />
  );
}

export interface NumberInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "onChange" | "value" | "type"> {
  value: number;
  onChange: (value: number) => void;
}

export function NumberInput({ value, onChange, style, ...rest }: NumberInputProps) {
  return (
    <input
      type="number"
      style={{ ...fieldBase, fontVariantNumeric: "tabular-nums", ...style }}
      value={Number.isFinite(value) ? value : ""}
      onChange={(e) => {
        const next = e.target.valueAsNumber;
        onChange(Number.isNaN(next) ? 0 : next);
      }}
      onFocus={(e) => focusHandlers(e.currentTarget)}
      onBlur={(e) => blurHandlers(e.currentTarget)}
      {...rest}
    />
  );
}

export interface SliderProps {
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onChange: (value: number) => void;
  style?: CSSProperties;
}

export function Slider({ value, min = 0, max = 100, step = 1, onChange, style }: SliderProps) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, ...style }}>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(e.target.valueAsNumber)}
        style={{ width: "100%", accentColor: "var(--info)" }}
      />
      <span
        style={{
          width: 48,
          flexShrink: 0,
          textAlign: "right",
          fontSize: "var(--fs-10)",
          color: "var(--fg-3)",
          fontVariantNumeric: "tabular-nums",
        }}
      >
        {value}
      </span>
    </div>
  );
}

export interface ColorInputProps {
  value: string;
  onChange: (value: string) => void;
  style?: CSSProperties;
}

export function ColorInput({ value, onChange, style }: ColorInputProps) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, ...style }}>
      <input
        type="color"
        value={/^#[0-9a-fA-F]{6}$/.test(value) ? value : "#000000"}
        onChange={(e) => onChange(e.target.value)}
        style={{
          height: 28,
          width: 28,
          flexShrink: 0,
          padding: 0,
          background: "transparent",
          border: "1px solid var(--line-2)",
          borderRadius: "var(--radius-1)",
          cursor: "pointer",
        }}
      />
      <Input value={value} onChange={(e) => onChange(e.target.value)} style={{ fontFamily: "var(--font-mono)" }} />
    </div>
  );
}
