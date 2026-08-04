// @ts-check
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["**/dist/**", "**/node_modules/**", "**/src-tauri/target/**"] },
  ...tseslint.configs.recommended,
  {
    files: ["apps/control/src/**/*.tsx", "apps/renderer/src/**/*.tsx"],
    plugins: { "react-hooks": reactHooks },
    rules: {
      "react-hooks/exhaustive-deps": "warn",
    },
  },
  {
    // Boundary rule: the server may only see template *manifests* (schemas/
    // metadata), never template *components* — React must not leak into the
    // server bundle. See design doc §6.1.
    files: ["apps/server/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          // `paths` matches the import specifier exactly — unlike `patterns` (gitignore-style
          // prefix matching via the `ignore` package), it won't also block the *allowed*
          // "@hydra/templates/registry.manifests" and "**/manifest" subpaths.
          paths: [
            {
              name: "@hydra/templates",
              message:
                "apps/server may only import template manifests (@hydra/templates/registry.manifests or **/manifest), never components. See design doc §6.1.",
            },
            {
              name: "@hydra/templates/registry.client",
              message:
                "apps/server may only import template manifests (@hydra/templates/registry.manifests or **/manifest), never components. See design doc §6.1.",
            },
          ],
          patterns: [
            {
              group: ["@hydra/templates/*/component", "@hydra/templates/*/control"],
              message: "apps/server may only import template manifests, never components. See design doc §6.1.",
            },
            { group: ["react", "react-dom", "react/*", "react-dom/*"], message: "No React in the server bundle." },
          ],
        },
      ],
    },
  },
  {
    // Boundary rule: manifest.ts files are server-safe and must not import React.
    files: ["packages/templates/src/**/manifest.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: [{ group: ["react", "react-dom", "react/*", "react-dom/*"], message: "manifest.ts is server-safe; no React imports." }] },
      ],
    },
  },
);
