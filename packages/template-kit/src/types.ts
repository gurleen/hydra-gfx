import type { ComponentType } from "react";
import type { z } from "zod";
import type { Manifest, PropsOf } from "./manifest";

export interface PlayoutHandle {
  status: "off" | "preview" | "on-air";
  play: () => void;
  update: () => void;
  stop: () => void;
}

export interface ControlProps<M extends { schema: z.ZodObject }> {
  value: PropsOf<M>;
  onChange: (patch: Partial<PropsOf<M>>) => void;
  playout: PlayoutHandle;
}

export interface Template<Schema extends z.ZodObject = z.ZodObject> {
  manifest: Manifest<Schema>;
  component: ComponentType<PropsOf<{ schema: Schema }>>;
  control?: ComponentType<ControlProps<{ schema: Schema }>>;
}

export function defineTemplate<Schema extends z.ZodObject>(input: {
  manifest: Manifest<Schema>;
  component: ComponentType<PropsOf<{ schema: Schema }>>;
  control?: ComponentType<ControlProps<{ schema: Schema }>>;
}): Template<Schema> {
  return input;
}
