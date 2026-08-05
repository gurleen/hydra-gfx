import type { CSSProperties, ReactNode } from "react";

export interface PanelProps {
  title?: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
  padded?: boolean;
  style?: CSSProperties;
  bodyStyle?: CSSProperties;
  children?: ReactNode;
}

/** Panel chrome: title bar (uppercase, tracked, optional meta/actions) over a hairline-bordered body. */
export function Panel({ title, meta, actions, padded = true, style, bodyStyle, children }: PanelProps) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        minHeight: 0,
        background: "var(--surface-panel)",
        border: "1px solid var(--line-1)",
        borderRadius: "var(--radius-1)",
        boxShadow: "var(--shadow-panel)",
        ...style,
      }}
    >
      {title && (
        <div
          style={{
            height: "var(--panel-title-h)",
            flexShrink: 0,
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "0 var(--sp-4)",
            borderBottom: "1px solid var(--line-1)",
          }}
        >
          <span
            style={{
              fontSize: "var(--fs-11)",
              fontWeight: 600,
              letterSpacing: "var(--label-tracking)",
              textTransform: "uppercase",
              color: "var(--fg-1)",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {title}
          </span>
          {meta && (
            <span style={{ fontSize: "var(--fs-10)", color: "var(--fg-3)", letterSpacing: "var(--label-tracking)", whiteSpace: "nowrap" }}>
              {meta}
            </span>
          )}
          <span style={{ flex: 1 }} />
          {actions}
        </div>
      )}
      <div style={{ flex: 1, minHeight: 0, padding: padded ? "var(--sp-4)" : 0, ...bodyStyle }}>{children}</div>
    </div>
  );
}
