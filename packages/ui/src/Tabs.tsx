import { useState } from "react";
import type { CSSProperties } from "react";

export interface TabsProps {
  tabs: string[];
  active?: number;
  defaultActive?: number;
  onChange?: (index: number) => void;
  style?: CSSProperties;
}

export function Tabs({ tabs, active, defaultActive = 0, onChange, style }: TabsProps) {
  const [internal, setInternal] = useState(defaultActive);
  const current = active ?? internal;

  function select(index: number) {
    if (active === undefined) setInternal(index);
    onChange?.(index);
  }

  return (
    <div role="tablist" style={{ display: "flex", gap: 2, ...style }}>
      {tabs.map((label, index) => {
        const isActive = index === current;
        return (
          <button
            key={label}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => select(index)}
            style={{
              height: "var(--ctl-h)",
              padding: "0 var(--sp-4)",
              background: "transparent",
              border: "none",
              borderBottom: isActive ? "2px solid var(--info)" : "2px solid transparent",
              fontFamily: "var(--font-mono)",
              fontSize: "var(--fs-11)",
              fontWeight: 600,
              letterSpacing: "var(--label-tracking)",
              textTransform: "uppercase",
              color: isActive ? "var(--fg-1)" : "var(--fg-3)",
              cursor: "pointer",
            }}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}
