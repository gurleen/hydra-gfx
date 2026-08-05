import type { CSSProperties, ReactNode } from "react";

export type BadgeKind = "neutral" | "pgm" | "pvw" | "warn" | "info" | "err";

export interface BadgeProps {
  kind?: BadgeKind;
  label: ReactNode;
  dot?: boolean;
  style?: CSSProperties;
}

const kindStyle: Record<BadgeKind, CSSProperties> = {
  neutral: { background: "var(--bg-3)", borderColor: "var(--line-2)", color: "var(--fg-2)" },
  pgm: { background: "var(--tally-pgm-bg)", borderColor: "var(--tally-pgm-dim)", color: "var(--tally-pgm)" },
  pvw: { background: "var(--tally-pvw-bg)", borderColor: "var(--tally-pvw-dim)", color: "var(--tally-pvw)" },
  warn: { background: "var(--warn-bg)", borderColor: "var(--warn)", color: "var(--warn)" },
  info: { background: "var(--info-bg)", borderColor: "var(--info)", color: "var(--accent-hi)" },
  err: { background: "var(--tally-pgm-bg)", borderColor: "var(--tally-pgm)", color: "var(--tally-pgm)" },
};

const dotColor: Record<BadgeKind, string> = {
  neutral: "var(--fg-3)",
  pgm: "var(--tally-pgm)",
  pvw: "var(--tally-pvw)",
  warn: "var(--warn)",
  info: "var(--info)",
  err: "var(--tally-pgm)",
};

/** Small status pill. `pgm`/`err` are tally red — on-air/fault meaning only, never decorative. */
export function Badge({ kind = "neutral", label, dot, style }: BadgeProps) {
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 5,
        height: 18,
        padding: "0 6px",
        borderRadius: "var(--radius-1)",
        borderWidth: 1,
        borderStyle: "solid",
        fontSize: "var(--fs-10)",
        fontWeight: 600,
        letterSpacing: "var(--label-tracking)",
        textTransform: "uppercase",
        fontFamily: "var(--font-mono)",
        whiteSpace: "nowrap",
        ...kindStyle[kind],
        ...style,
      }}
    >
      {dot && (
        <span
          style={{
            width: 6,
            height: 6,
            borderRadius: "50%",
            background: dotColor[kind],
            boxShadow: kind === "pgm" || kind === "err" ? "var(--glow-pgm)" : kind === "pvw" ? "var(--glow-pvw)" : "none",
            flexShrink: 0,
          }}
        />
      )}
      {label}
    </span>
  );
}
