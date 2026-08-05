import type { CSSProperties, ReactNode } from "react";

export type StatusKind = "ok" | "warn" | "err" | "info" | "neutral";

export interface StatusBarItem {
  label: string;
  value: ReactNode;
  kind?: StatusKind;
}

export interface StatusBarProps {
  items: StatusBarItem[];
  style?: CSSProperties;
}

const kindColor: Record<StatusKind, string> = {
  ok: "var(--ok-text)",
  warn: "var(--warn)",
  err: "var(--tally-pgm)",
  info: "var(--info)",
  neutral: "var(--fg-2)",
};

/** App-level status strip — cheap operational confidence that things are actually connected/watched. */
export function StatusBar({ items, style }: StatusBarProps) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: "var(--sp-6)",
        height: "var(--statusbar-h)",
        padding: "0 var(--sp-4)",
        background: "var(--bg-0)",
        borderTop: "1px solid var(--line-2)",
        fontFamily: "var(--font-mono)",
        fontSize: "var(--fs-10)",
        flexShrink: 0,
        ...style,
      }}
    >
      {items.map((item, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: fixed, positionally-ordered status list
        <span key={i} style={{ display: "flex", alignItems: "center", gap: 5, whiteSpace: "nowrap" }}>
          <span style={{ color: "var(--fg-3)", letterSpacing: "var(--label-tracking)" }}>{item.label}</span>
          <span style={{ color: kindColor[item.kind ?? "neutral"] }}>{item.value}</span>
        </span>
      ))}
    </div>
  );
}
