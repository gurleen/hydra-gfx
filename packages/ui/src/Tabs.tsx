import type { ReactNode } from "react";
import { cn } from "./cn";

export interface TabItem {
  value: string;
  label: string;
}

export interface TabsProps {
  value: string;
  onChange: (value: string) => void;
  items: TabItem[];
  children?: ReactNode;
  className?: string;
}

export function Tabs({ value, onChange, items, children, className }: TabsProps) {
  return (
    <div className={className}>
      <div role="tablist" className="flex gap-1 border-b border-hydra-border">
        {items.map((item) => (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={item.value === value}
            onClick={() => onChange(item.value)}
            className={cn(
              "-mb-px border-b-2 px-3 py-2 text-sm font-medium transition-colors",
              item.value === value
                ? "border-hydra-accent text-hydra-text"
                : "border-transparent text-hydra-muted hover:text-hydra-text",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>
      {children && <div className="pt-3">{children}</div>}
    </div>
  );
}
