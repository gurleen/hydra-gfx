import { Button, ColorInput, Input, NumberInput, Select, SegmentedControl, Slider, Textarea, Toggle } from "@hydra/ui";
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

export function AutoForm({ schema, value, onChange, omit }: AutoFormProps) {
  const fields = generateFieldTree(schema, value).filter((f) => !omit?.includes(f.key));

  function handleFieldChange(path: (string | number)[], next: unknown) {
    onChange(setAtPath(value, path, next));
  }

  return (
    <div className="flex flex-col gap-3">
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
      <fieldset className="rounded-md border border-hydra-border p-2.5">
        <legend className="px-1 text-xs font-semibold text-hydra-muted">{field.label}</legend>
        <div className="flex flex-col gap-3">
          {field.fields.map((child) => (
            <FieldRow key={child.path.join(".")} field={child} onChange={onChange} />
          ))}
        </div>
      </fieldset>
    );
  }

  if (field.kind === "boolean") {
    return (
      <label className="flex items-center justify-between gap-2 text-sm text-hydra-text">
        <span>{field.label}</span>
        <Toggle checked={field.value} onChange={(v) => onChange(field.path, v)} />
      </label>
    );
  }

  if (field.kind === "array") {
    return (
      <div>
        <div className="mb-1 flex items-center justify-between">
          <span className="text-sm text-hydra-text">{field.label}</span>
          <Button
            size="sm"
            onClick={() => onChange(field.path, [...field.value, field.itemFields.length === 0 ? "" : cloneShapeOf(field)])}
          >
            + Add
          </Button>
        </div>
        <div className="flex flex-col gap-2">
          {field.itemFields.map((rowFields, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: list is positionally ordered, not identity-stable
            <div key={index} className="flex items-start gap-2 rounded-md border border-hydra-border p-2">
              <div className="flex-1 flex flex-col gap-2">
                {rowFields.map((rf) => (
                  <FieldRow key={rf.path.join(".")} field={rf} onChange={onChange} />
                ))}
              </div>
              <Button
                variant="danger"
                size="sm"
                onClick={() => onChange(field.path, field.value.filter((_, i) => i !== index))}
              >
                ✕
              </Button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <label className="flex flex-col gap-1 text-sm text-hydra-text">
      <span>{field.label}</span>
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
          className="font-mono text-xs"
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
