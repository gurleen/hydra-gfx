import type { ControlProps } from "@hydra/template-kit";
import { AutoForm } from "@hydra/autoform";
import { Button } from "@hydra/ui";
import { manifest } from "./manifest";

/**
 * Custom control demonstrating the middle-ground option from design doc
 * §6.4: keep the generated fields for most of the schema, add bespoke
 * chrome (here, a clock-sync button) around the one field that needs it.
 */
export function BugControl({ value, onChange, playout }: ControlProps<typeof manifest>) {
  return (
    <div className="flex flex-col gap-3">
      <AutoForm schema={manifest.schema} value={value} onChange={(next) => onChange(next)} omit={["showClock"]} />
      <div className="flex items-center justify-between rounded-md border border-hydra-border p-2.5">
        <div>
          <div className="text-sm text-hydra-text">Show clock</div>
          <div className="text-xs text-hydra-muted">Syncs to the operator machine's local time</div>
        </div>
        <Button
          size="sm"
          variant={value.showClock ? "primary" : "default"}
          onClick={() => {
            onChange({ showClock: !value.showClock });
            if (playout.status === "on-air") playout.update();
          }}
        >
          {value.showClock ? "Clock on" : "Sync clock"}
        </Button>
      </div>
    </div>
  );
}
