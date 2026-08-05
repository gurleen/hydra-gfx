import { Button, ColorInput, Input, NumberInput, Select, SegmentedControl, Slider, Switch, Textarea } from "@hydra/ui";
import { z } from "zod";
import type { FieldDescriptor } from "./generate";
import { generateFieldTree, setAtPath } from "./generate";

export interface AutoFormProps {
  schema: z.ZodObject;
  value: Record<string, unknown>;
  onChange: (next: Record<string, unknown>) => void;
  /** Top-level field keys to skip — for custom controls that render some fields themselves (design doc §6.4). */
  omit?: string[];
}

const labelStyle = {
  fontSize: "var(--fs-10)",
  color: "var(--fg-2)",
  letterSpacing: "var(--label-tracking)",
  textTransform: "uppercase" as const,
};

export function AutoForm({ schema, value, onChange, omit }: AutoFormProps) {
  const fields = generateFieldTree(schema, value).filter((f) => !omit?.includes(f.key));

  function handleFieldChange(path: (string | number)[], next: unknown) {
    onChange(setAtPath(value, path, next));
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--sp-5)" }}>
      {fields.map((field) => (
        <FieldRow key={field.path.join(".")} field={field} onChange={handleFieldChange} />
      ))}
    </div>
  );
}

function FieldRow({
  field,
  onChange,
}: {
  field: FieldDescriptor;
  onChange: (path: (string | number)[], value: unknown) => void;
}) {
  if (field.kind === "group") {
    return (
      <fieldset style={{ border: "1px solid var(--line-1)", borderRadius: "var(--radius-1)", padding: "var(--sp-4)" }}>
        <legend style={{ padding: "0 4px", ...labelStyle }}>{field.label}</legend>
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--sp-5)" }}>
          {field.fields.map((child) => (
            <FieldRow key={child.path.join(".")} field={child} onChange={onChange} />
          ))}
        </div>
      </fieldset>
    );
  }

  if (field.kind === "boolean") {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "var(--sp-4)" }}>
        <span style={labelStyle}>{field.label}</span>
        <Switch checked={field.value} onChange={(v) => onChange(field.path, v)} />
      </div>
    );
  }

  if (field.kind === "array") {
    return (
      <div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "var(--sp-2)" }}>
          <span style={labelStyle}>{field.label}</span>
          <Button
            size="sm"
            label="+ ADD"
            onClick={() => onChange(field.path, [...field.value, field.itemFields.length === 0 ? "" : cloneShapeOf(field)])}
          />
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--sp-3)" }}>
          {field.itemFields.map((rowFields, index) => (
            // Index is fine here: this list is positionally ordered, not identity-stable.
            <div
              key={index}
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: "var(--sp-3)",
                border: "1px solid var(--line-1)",
                borderRadius: "var(--radius-1)",
                padding: "var(--sp-3)",
              }}
            >
              <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "var(--sp-3)" }}>
                {rowFields.map((rf) => (
                  <FieldRow key={rf.path.join(".")} field={rf} onChange={onChange} />
                ))}
              </div>
              <Button size="sm" label="✕" onClick={() => onChange(field.path, field.value.filter((_, i) => i !== index))} />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <label style={{ display: "flex", flexDirection: "column", gap: "var(--sp-2)" }}>
      <span style={labelStyle}>{field.label}</span>
      <FieldControl field={field} onChange={onChange} />
    </label>
  );
}

function FieldControl({
  field,
  onChange,
}: {
  field: Extract<FieldDescriptor, { kind: "string" | "number" | "enum" | "json" }>;
  onChange: (path: (string | number)[], value: unknown) => void;
}) {
  switch (field.kind) {
    case "string":
      if (field.widget === "textarea") {
        return <Textarea value={field.value} onChange={(e) => onChange(field.path, e.target.value)} />;
      }
      if (field.widget === "color") {
        return <ColorInput value={field.value} onChange={(v) => onChange(field.path, v)} />;
      }
      return (
        <Input
          type={field.widget === "url" ? "url" : "text"}
          value={field.value}
          onChange={(e) => onChange(field.path, e.target.value)}
        />
      );
    case "number":
      if (field.widget === "slider") {
        return (
          <Slider
            value={field.value}
            min={field.min ?? 0}
            max={field.max ?? 100}
            step={field.step ?? 1}
            onChange={(v) => onChange(field.path, v)}
          />
        );
      }
      return <NumberInput value={field.value} onChange={(v) => onChange(field.path, v)} />;
    case "enum": {
      const options = field.options.map((o) => ({ value: o, label: o }));
      if (field.widget === "segmented") {
        return <SegmentedControl value={field.value} onChange={(v) => onChange(field.path, v)} options={options} />;
      }
      return <Select value={field.value} onChange={(v) => onChange(field.path, v)} options={options} />;
    }
    case "json":
      return (
        <Textarea
          style={{ fontSize: "var(--fs-10)" }}
          defaultValue={JSON.stringify(field.value, null, 2)}
          onBlur={(e) => {
            try {
              onChange(field.path, JSON.parse(e.target.value));
            } catch {
              // invalid JSON — leave the underlying value untouched until it parses
            }
          }}
        />
      );
  }
}

function cloneShapeOf(field: Extract<FieldDescriptor, { kind: "array" }>): unknown {
  const template = field.itemFields[0];
  if (!template) return "";
  const obj: Record<string, unknown> = {};
  for (const f of template) obj[f.key] = f.kind === "string" ? "" : f.kind === "number" ? 0 : f.kind === "boolean" ? false : "";
  return obj;
}
