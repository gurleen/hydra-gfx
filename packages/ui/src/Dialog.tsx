import type { CSSProperties, ReactNode } from "react";
import { createPortal } from "react-dom";
import { Button } from "./Button";
import type { ButtonVariant } from "./Button";

export interface DialogProps {
  open?: boolean;
  title?: string;
  message?: ReactNode;
  detail?: ReactNode;
  confirmLabel?: string;
  confirmVariant?: ButtonVariant;
  cancelLabel?: string | null;
  onConfirm?: () => void;
  onCancel?: () => void;
  width?: number;
  children?: ReactNode;
  style?: CSSProperties;
}

/**
 * Modal confirmation dialog. Broadcast tools live and die by not letting an
 * operator fat-finger something onto air — `confirmVariant="take"` colors
 * the confirm button tally red for exactly that "this goes to air" moment.
 */
export function Dialog({
  open = true,
  title = "CONFIRM",
  message,
  detail,
  confirmLabel = "OK",
  confirmVariant = "accent",
  cancelLabel = "CANCEL",
  onConfirm,
  onCancel,
  width = 360,
  children,
  style,
}: DialogProps) {
  if (!open) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      onClick={onCancel}
      style={{
        position: "fixed",
        inset: 0,
        background: "var(--bg-well)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 100,
        fontFamily: "var(--font-mono)",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width,
          background: "var(--grad-panel)",
          border: "1px solid var(--line-3)",
          borderRadius: "var(--radius-1)",
          boxShadow: "var(--shadow-overlay)",
          ...style,
        }}
      >
        <div
          style={{
            height: 24,
            display: "flex",
            alignItems: "center",
            padding: "0 var(--sp-4)",
            borderBottom: "1px solid var(--line-1)",
            fontSize: "var(--fs-10)",
            letterSpacing: "var(--label-tracking-wide)",
            textTransform: "uppercase",
            fontWeight: 600,
            color: confirmVariant === "take" ? "var(--tally-pgm)" : "var(--fg-2)",
          }}
        >
          {title}
        </div>
        <div style={{ padding: "var(--sp-5)" }}>
          {message && <div style={{ fontSize: "var(--fs-12)", fontWeight: 600, letterSpacing: "0.04em", color: "var(--fg-1)" }}>{message}</div>}
          {detail && <div style={{ fontSize: "var(--fs-11)", color: "var(--fg-2)", marginTop: 4 }}>{detail}</div>}
          {children}
        </div>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 6, padding: "var(--sp-4)", borderTop: "1px solid var(--line-1)" }}>
          {cancelLabel && <Button label={cancelLabel} onClick={onCancel} />}
          <Button label={confirmLabel} variant={confirmVariant} onClick={onConfirm} />
        </div>
      </div>
    </div>,
    document.body,
  );
}
