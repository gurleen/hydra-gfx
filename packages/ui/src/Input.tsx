import type { InputHTMLAttributes, TextareaHTMLAttributes } from "react";
import { cn } from "./cn";

const fieldClasses =
  "w-full rounded-md border border-hydra-border bg-hydra-bg px-2.5 py-1.5 text-sm text-hydra-text " +
  "placeholder:text-hydra-muted focus:outline-none focus:ring-1 focus:ring-hydra-accent focus:border-hydra-accent " +
  "disabled:opacity-40";

export function Input({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(fieldClasses, className)} {...rest} />;
}

export function Textarea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(fieldClasses, "min-h-20 resize-y", className)} {...rest} />;
}

export interface NumberInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "onChange" | "value" | "type"> {
  value: number;
  onChange: (value: number) => void;
}

export function NumberInput({ value, onChange, className, ...rest }: NumberInputProps) {
  return (
    <input
      type="number"
      className={cn(fieldClasses, className)}
      value={Number.isFinite(value) ? value : ""}
      onChange={(e) => {
        const next = e.target.valueAsNumber;
        onChange(Number.isNaN(next) ? 0 : next);
      }}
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
  className?: string;
}

export function Slider({ value, min = 0, max = 100, step = 1, onChange, className }: SliderProps) {
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(e.target.valueAsNumber)}
        className="w-full accent-hydra-accent"
      />
      <span className="w-12 shrink-0 text-right text-xs tabular-nums text-hydra-muted">{value}</span>
    </div>
  );
}

export interface ColorInputProps {
  value: string;
  onChange: (value: string) => void;
  className?: string;
}

export function ColorInput({ value, onChange, className }: ColorInputProps) {
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <input
        type="color"
        value={/^#[0-9a-fA-F]{6}$/.test(value) ? value : "#000000"}
        onChange={(e) => onChange(e.target.value)}
        className="h-8 w-8 shrink-0 cursor-pointer rounded border border-hydra-border bg-transparent p-0"
      />
      <Input value={value} onChange={(e) => onChange(e.target.value)} className="font-mono" />
    </div>
  );
}
