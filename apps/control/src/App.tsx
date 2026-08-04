import { Toaster } from "@hydra/ui";
import { InspectorPanel } from "./inspector/InspectorPanel";
import { LibraryPanel } from "./library/LibraryPanel";
import { RundownPanel } from "./rundown/RundownPanel";
import { StatusBar } from "./StatusBar";

export function App() {
  return (
    <div className="flex h-screen flex-col bg-hydra-bg text-hydra-text">
      <div className="grid min-h-0 flex-1 grid-cols-[260px_1fr_360px]">
        <LibraryPanel />
        <div className="min-w-0 border-r border-hydra-border">
          <RundownPanel />
        </div>
        <InspectorPanel />
      </div>
      <StatusBar />
      <Toaster />
    </div>
  );
}
