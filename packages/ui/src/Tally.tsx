import type { CSSProperties, ReactNode } from "react";

export type TallyState = "pgm" | "pvw" | "off";

export interface TallyProps {
  state: TallyState;
  label: ReactNode;
  sublabel?: ReactNode;
  style?: CSSProperties;
}

const stateStyle: Record<TallyState, CSSProperties> = {
  pgm: { background: "var(--tally-pgm-bg)", borderColor: "var(--tally-pgm)", color: "var(--tally-pgm)", boxShadow: "var(--glow-pgm)" },
  pvw: { background: "var(--tally-pvw-bg)", borderColor: "var(--tally-pvw)", color: "var(--tally-pvw)", boxShadow: "var(--glow-pvw)" },
  off: { background: "var(--bg-3)", borderColor: "var(--line-2)", color: "var(--fg-3)", boxShadow: "none" },
};

/**
 * Hardware tally lamp: red = program/on-air, green = preview/next, strictly
 * — never used decoratively (design system rule). `off` is the only other
 * state; there is no third color.
 */
export function Tally({ state, label, sublabel, style }: TallyProps) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 2,
        height: 40,
        borderRadius: "var(--radius-1)",
        borderWidth: 1,
        borderStyle: "solid",
        fontFamily: "var(--font-mono)",
        transition: "none" /* tally changes are instantaneous — design system rule */,
        ...stateStyle[state],
        ...style,
      }}
    >
      <div style={{ fontSize: "var(--fs-12)", fontWeight: 700, letterSpacing: "var(--label-tracking)", textTransform: "uppercase" }}>
        {label}
      </div>
      {sublabel && (
        <div style={{ fontSize: "var(--fs-10)", letterSpacing: "var(--label-tracking-wide)", textTransform: "uppercase", opacity: 0.85 }}>
          {sublabel}
        </div>
      )}
    </div>
  );
}
