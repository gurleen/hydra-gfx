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
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--sp-5)" }}>
      <AutoForm schema={manifest.schema} value={value} onChange={(next) => onChange(next)} omit={["showClock"]} />
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          border: "1px solid var(--line-1)",
          borderRadius: "var(--radius-1)",
          padding: "var(--sp-4)",
        }}
      >
        <div>
          <div style={{ fontSize: "var(--fs-11)", color: "var(--fg-1)" }}>Show clock</div>
          <div style={{ fontSize: "var(--fs-10)", color: "var(--fg-3)" }}>Syncs to the operator machine's local time</div>
        </div>
        <Button
          size="sm"
          variant={value.showClock ? "accent" : "default"}
          label={value.showClock ? "CLOCK ON" : "SYNC CLOCK"}
          onClick={() => {
            onChange({ showClock: !value.showClock });
            if (playout.status === "on-air") playout.update();
          }}
        />
      </div>
    </div>
  );
}
