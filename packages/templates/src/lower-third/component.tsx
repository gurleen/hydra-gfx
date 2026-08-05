import { useLifecycle } from "@hydra/template-kit";
import type { PropsOf } from "@hydra/template-kit/manifest";
import type { manifest } from "./manifest";

export function LowerThird({ primary, secondary, accent, align }: PropsOf<typeof manifest>) {
  const { phase, signalOutComplete } = useLifecycle();
  return (
    <div
      data-phase={phase}
      onTransitionEnd={(e) =>
        phase === "out" &&
        // Tailwind v4 animates translate-* via the CSS `translate` property,
        // not `transform` — accept both so the exit animation always signals
        // outComplete (otherwise the layer lingers until the server's
        // outTimeoutMs force-removes it).
        (e.propertyName === "transform" || e.propertyName === "translate") &&
        signalOutComplete()
      }
      className={`absolute bottom-16 transition-transform duration-500
                 data-[phase=in]:animate-slide-up data-[phase=out]:translate-y-[200%]
                 ${align === "center" ? "left-1/2 -translate-x-1/2 text-center" : "left-16"}`}
      style={{ borderLeftColor: accent, borderLeftWidth: 6, paddingLeft: 16 }}
    >
      <div className="text-4xl font-bold text-white drop-shadow">{primary}</div>
      <div className="text-xl text-white/80">{secondary}</div>
    </div>
  );
}
