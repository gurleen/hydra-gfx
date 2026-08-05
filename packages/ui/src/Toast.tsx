import type { CSSProperties } from "react";
import { createPortal } from "react-dom";
import { create } from "zustand";

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant?: "info" | "success" | "error";
}

interface ToastStore {
  toasts: ToastItem[];
  push: (toast: Omit<ToastItem, "id">) => void;
  dismiss: (id: string) => void;
}

const useToastStore = create<ToastStore>((set) => ({
  toasts: [],
  push: (toast) =>
    set((state) => {
      const id = crypto.randomUUID();
      setTimeout(() => useToastStore.getState().dismiss(id), 5000);
      return { toasts: [...state.toasts, { ...toast, id }] };
    }),
  dismiss: (id) => set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),
}));

/** Push a toast from anywhere — no provider wiring required. */
export function toast(item: Omit<ToastItem, "id">) {
  useToastStore.getState().push(item);
}

const variantStyle: Record<NonNullable<ToastItem["variant"]>, CSSProperties> = {
  info: { borderColor: "var(--line-2)" },
  success: { borderColor: "var(--tally-pvw-dim)" },
  error: { borderColor: "var(--tally-pgm)" },
};

export function Toaster() {
  const toasts = useToastStore((s) => s.toasts);
  const dismiss = useToastStore((s) => s.dismiss);

  return createPortal(
    <div style={{ position: "fixed", bottom: 12, right: 12, zIndex: 200, display: "flex", flexDirection: "column", gap: 6, width: 300 }}>
      {toasts.map((t) => (
        <div
          key={t.id}
          onClick={() => dismiss(t.id)}
          style={{
            cursor: "pointer",
            padding: "var(--sp-4)",
            background: "var(--grad-panel)",
            border: "1px solid",
            borderRadius: "var(--radius-1)",
            boxShadow: "var(--shadow-overlay)",
            fontFamily: "var(--font-mono)",
            ...variantStyle[t.variant ?? "info"],
          }}
        >
          <div style={{ fontSize: "var(--fs-11)", fontWeight: 600, letterSpacing: "var(--label-tracking)", textTransform: "uppercase", color: "var(--fg-1)" }}>
            {t.title}
          </div>
          {t.description && <div style={{ marginTop: 3, fontSize: "var(--fs-10)", color: "var(--fg-3)" }}>{t.description}</div>}
        </div>
      ))}
    </div>,
    document.body,
  );
}
