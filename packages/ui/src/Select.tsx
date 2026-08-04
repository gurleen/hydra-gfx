import { cn } from "./cn";

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  className?: string;
  disabled?: boolean;
}

export function Select({ value, onChange, options, className, disabled }: SelectProps) {
  return (
    <select
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      className={cn(
        "w-full rounded-md border border-hydra-border bg-hydra-bg px-2.5 py-1.5 text-sm text-hydra-text",
        "focus:outline-none focus:ring-1 focus:ring-hydra-accent focus:border-hydra-accent disabled:opacity-40",
        className,
      )}
    >
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
  );
}

export function SegmentedControl({ value, onChange, options, className, disabled }: SelectProps) {
  return (
    <div className={cn("inline-flex rounded-md border border-hydra-border bg-hydra-bg p-0.5", className)}>
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          disabled={disabled}
          onClick={() => onChange(opt.value)}
          className={cn(
            "rounded px-2.5 py-1 text-xs font-medium transition-colors disabled:opacity-40",
            opt.value === value ? "bg-hydra-accent text-white" : "text-hydra-muted hover:text-hydra-text",
          )}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
