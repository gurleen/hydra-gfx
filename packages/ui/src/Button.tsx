import type { ButtonHTMLAttributes, CSSProperties, ReactNode } from "react";

export type ButtonVariant = "default" | "accent" | "take" | "armed" | "ghost";
export type ButtonSize = "sm" | "md" | "lg" | "xl";

export interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  label?: ReactNode;
  children?: ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const heightBySize: Record<ButtonSize, string> = {
  sm: "20px",
  md: "var(--ctl-h)",
  lg: "var(--ctl-h-lg)",
  xl: "var(--ctl-h-xl)",
};

const fontSizeBySize: Record<ButtonSize, string> = {
  sm: "var(--fs-10)",
  md: "var(--fs-11)",
  lg: "var(--fs-12)",
  xl: "var(--fs-13)",
};

/**
 * Raised, beveled control matching the HYDRA hardware vibe. Tally red
 * ("take") is reserved for actions that put something on air — a Stop or
 * Remove is offline, so it stays "default", never red (design system rule:
 * tally colors are never decorative).
 */
function variantStyle(variant: ButtonVariant): CSSProperties {
  switch (variant) {
    case "accent":
      return { background: "var(--info-bg)", borderColor: "var(--info)", color: "var(--accent-hi)" };
    case "take":
      return { background: "var(--grad-pgm)", borderColor: "var(--tally-pgm)", color: "#fff" };
    case "armed":
      return { background: "var(--warn-bg)", borderColor: "var(--warn)", color: "var(--warn)" };
    case "ghost":
      return { background: "transparent", borderColor: "transparent", color: "var(--fg-2)", boxShadow: "none" };
    default:
      return { background: "var(--grad-btn)", borderColor: "var(--btn-border)", color: "var(--fg-1)" };
  }
}

export function Button({ label, children, variant = "default", size = "md", style, disabled, ...rest }: ButtonProps) {
  const base: CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    height: heightBySize[size],
    padding: "0 var(--ctl-pad-x)",
    fontFamily: "var(--font-mono)",
    fontSize: fontSizeBySize[size],
    fontWeight: 600,
    letterSpacing: "var(--label-tracking)",
    textTransform: "uppercase",
    borderRadius: "var(--radius-1)",
    borderWidth: 1,
    borderStyle: "solid",
    boxShadow: variant === "ghost" ? "none" : "var(--bevel-raised)",
    cursor: disabled ? "default" : "pointer",
    opacity: disabled ? 0.4 : 1,
    transition: "background var(--t-fast), border-color var(--t-fast)",
    whiteSpace: "nowrap",
    ...variantStyle(variant),
    ...style,
  };

  return (
    <button
      type="button"
      disabled={disabled}
      style={base}
      onMouseDown={(e) => {
        if (!disabled) e.currentTarget.style.transform = "translateY(1px)";
      }}
      onMouseUp={(e) => {
        e.currentTarget.style.transform = "";
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform = "";
      }}
      {...rest}
    >
      {label ?? children}
    </button>
  );
}
