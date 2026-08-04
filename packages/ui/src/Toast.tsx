import { createPortal } from "react-dom";
import { create } from "zustand";
import { cn } from "./cn";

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

const variantClasses: Record<NonNullable<ToastItem["variant"]>, string> = {
  info: "border-hydra-border",
  success: "border-emerald-700",
  error: "border-red-700",
};

export function Toaster() {
  const toasts = useToastStore((s) => s.toasts);
  const dismiss = useToastStore((s) => s.dismiss);

  return createPortal(
    <div className="fixed bottom-4 right-4 z-50 flex w-80 flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          onClick={() => dismiss(t.id)}
          className={cn(
            "cursor-pointer rounded-md border bg-hydra-panel p-3 text-sm shadow-lg",
            variantClasses[t.variant ?? "info"],
          )}
        >
          <div className="font-medium text-hydra-text">{t.title}</div>
          {t.description && <div className="mt-0.5 text-xs text-hydra-muted">{t.description}</div>}
        </div>
      ))}
    </div>,
    document.body,
  );
}
