import { Toaster } from "@hydra/ui";
import { AppStatusBar } from "./AppStatusBar";
import { InspectorPanel } from "./inspector/InspectorPanel";
import { LibraryPanel } from "./library/LibraryPanel";
import { RundownPanel } from "./rundown/RundownPanel";

export function App() {
  return (
    <div style={{ height: "100vh", display: "flex", flexDirection: "column", background: "var(--surface-app)" }}>
      <header
        style={{
          height: 34,
          flexShrink: 0,
          display: "flex",
          alignItems: "center",
          gap: 14,
          padding: "0 var(--sp-5)",
          background: "var(--bg-0)",
          borderBottom: "1px solid var(--line-2)",
        }}
      >
        <span style={{ fontSize: "var(--fs-12)", fontWeight: 700, letterSpacing: "0.22em", fontFamily: "var(--font-mono)" }}>
          HYDRA <span style={{ color: "var(--fg-3)", fontWeight: 400, letterSpacing: "0.1em" }}>/ GFX</span>
        </span>
      </header>
      <div
        style={{
          flex: 1,
          minHeight: 0,
          display: "grid",
          gridTemplateColumns: "260px 1fr 380px",
          gap: "var(--sp-4)",
          padding: "var(--sp-4)",
        }}
      >
        <LibraryPanel />
        <RundownPanel />
        <InspectorPanel />
      </div>
      <AppStatusBar />
      <Toaster />
    </div>
  );
}
