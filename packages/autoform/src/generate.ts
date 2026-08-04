import { z } from "zod";

export interface FieldMeta {
  label?: string;
  widget?: string;
  min?: number;
  max?: number;
  step?: number;
  group?: string;
  order?: number;
  [key: string]: unknown;
}

interface BaseField {
  path: (string | number)[];
  key: string;
  label: string;
  meta: FieldMeta;
}

export type FieldDescriptor =
  | (BaseField & { kind: "string"; widget: "text" | "textarea" | "color" | "url" | "image"; value: string })
  | (BaseField & { kind: "number"; widget: "number" | "slider"; min?: number; max?: number; step?: number; value: number })
  | (BaseField & { kind: "boolean"; value: boolean })
  | (BaseField & { kind: "enum"; widget: "select" | "segmented"; options: string[]; value: string })
  | (BaseField & { kind: "array"; itemFields: FieldDescriptor[][]; value: unknown[] })
  | (BaseField & { kind: "group"; fields: FieldDescriptor[] })
  | (BaseField & { kind: "json"; value: unknown });

// Any Zod schema, loosely typed — the generator walks structure at runtime
// via `.def.type`, which is far more stable across zod internals than
// instanceof checks against re-exported classes.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnySchema = z.ZodType<any, any>;

/** Unwraps default/optional/nullable/prefault layers, merging any `.meta()` found along the way (outermost wins). */
function unwrap(schema: AnySchema): { inner: AnySchema; meta: FieldMeta } {
  let current: AnySchema = schema;
  let meta: FieldMeta = {};
  const collected: FieldMeta[] = [];
  const unwrappable = new Set(["default", "optional", "nullable", "prefault", "nonoptional"]);
  for (let depth = 0; depth < 16; depth++) {
    const m = current.meta?.() as FieldMeta | undefined;
    if (m) collected.push(m);
    const type = (current.def as { type: string }).type;
    if (!unwrappable.has(type)) break;
    current = (current as unknown as { unwrap(): AnySchema }).unwrap();
  }
  for (let i = collected.length - 1; i >= 0; i--) meta = { ...meta, ...collected[i] };
  return { inner: current, meta };
}

function labelFor(key: string, meta: FieldMeta): string {
  if (meta.label) return meta.label;
  return key
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/^./, (c) => c.toUpperCase());
}

export function generateField(
  key: string,
  schema: AnySchema,
  path: (string | number)[],
  value: unknown,
): FieldDescriptor {
  const { inner, meta } = unwrap(schema);
  const type = (inner.def as { type: string }).type;
  const label = labelFor(key, meta);
  const base = { path, key, label, meta };

  switch (type) {
    case "string": {
      const widget = (meta.widget as string | undefined) ?? "text";
      return {
        ...base,
        kind: "string",
        widget: widget as "text" | "textarea" | "color" | "url" | "image",
        value: typeof value === "string" ? value : "",
      };
    }
    case "number": {
      const widget = meta.widget === "slider" ? "slider" : "number";
      return {
        ...base,
        kind: "number",
        widget,
        min: meta.min as number | undefined,
        max: meta.max as number | undefined,
        step: meta.step as number | undefined,
        value: typeof value === "number" ? value : 0,
      };
    }
    case "boolean":
      return { ...base, kind: "boolean", value: typeof value === "boolean" ? value : false };
    case "enum": {
      const options = (inner as unknown as { options: string[] }).options;
      const widget = meta.widget === "segmented" ? "segmented" : "select";
      return { ...base, kind: "enum", widget, options, value: typeof value === "string" ? value : (options[0] ?? "") };
    }
    case "array": {
      const element = (inner as unknown as { element: AnySchema }).element;
      const arr = Array.isArray(value) ? value : [];
      const itemFields = arr.map((itemValue, index) => {
        const itemDesc = generateField(String(index), element, [...path, index], itemValue);
        return itemDesc.kind === "group" ? itemDesc.fields : [itemDesc];
      });
      return { ...base, kind: "array", itemFields, value: arr };
    }
    case "object": {
      const shape = (inner as unknown as { shape: Record<string, AnySchema> }).shape;
      const objValue = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
      const fields = Object.entries(shape)
        .map(([childKey, childSchema]) => generateField(childKey, childSchema, [...path, childKey], objValue[childKey]))
        .sort((a, b) => ((a.meta.order ?? 0) as number) - ((b.meta.order ?? 0) as number));
      return { ...base, kind: "group", fields };
    }
    default:
      return { ...base, kind: "json", value };
  }
}

/** Pure: (schema, value) → tree of field descriptors. Rendering is separate — see AutoForm.tsx. */
export function generateFieldTree(schema: z.ZodObject, value: Record<string, unknown>): FieldDescriptor[] {
  const shape = schema.shape as Record<string, AnySchema>;
  return Object.entries(shape)
    .map(([key, fieldSchema]) => generateField(key, fieldSchema, [key], value[key]))
    .sort((a, b) => ((a.meta.order ?? 0) as number) - ((b.meta.order ?? 0) as number));
}

/** Sets a value at `path` within `obj`, returning a new object (shallow-cloned along the path). */
export function setAtPath<T extends Record<string, unknown>>(obj: T, path: (string | number)[], value: unknown): T {
  if (path.length === 0) return value as T;
  const [head, ...rest] = path as [string | number, ...(string | number)[]];
  if (typeof head === "number") {
    const arr = Array.isArray(obj) ? [...(obj as unknown as unknown[])] : [];
    arr[head] = rest.length === 0 ? value : setAtPath((arr[head] as Record<string, unknown>) ?? {}, rest, value);
    return arr as unknown as T;
  }
  const clone: Record<string, unknown> = { ...obj };
  clone[head] = rest.length === 0 ? value : setAtPath((clone[head] as Record<string, unknown>) ?? {}, rest, value);
  return clone as T;
}
