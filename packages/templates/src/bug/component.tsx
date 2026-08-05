import { useLifecycle } from "@hydra/template-kit";
import type { PropsOf } from "@hydra/template-kit/manifest";
import { useEffect, useState } from "react";
import type { manifest } from "./manifest";

const cornerClasses = {
  "top-left": "top-8 left-8",
  "top-right": "top-8 right-8",
  "bottom-left": "bottom-8 left-8",
  "bottom-right": "bottom-8 right-8",
} as const;

export function Bug({ text, corner, opacity, showClock }: PropsOf<typeof manifest>) {
  const { phase, signalOutComplete } = useLifecycle();
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    if (!showClock) return;
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, [showClock]);

  return (
    <div
      data-phase={phase}
      onTransitionEnd={(e) => phase === "out" && e.propertyName === "opacity" && signalOutComplete()}
      className={`absolute ${cornerClasses[corner]} flex flex-col items-center gap-0.5
                 rounded-md bg-black/70 px-3 py-1.5 text-white transition-opacity duration-300
                 data-[phase=out]:opacity-0`}
      style={{ opacity: phase === "out" ? 0 : opacity }}
    >
      <span className="text-sm font-bold tracking-wide">{text}</span>
      {showClock && <span className="font-mono text-xs tabular-nums opacity-80">{now.toLocaleTimeString()}</span>}
    </div>
  );
}
