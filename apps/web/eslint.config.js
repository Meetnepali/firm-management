import js from "@eslint/js";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

/**
 * Besides the usual TypeScript and React Hooks rules, this file enforces the layering of the app
 * (see docs/frontend-architecture.md):
 *
 *   app  →  features  →  shared  →  packages (@fm/*)
 *                           └ shared/api/client.ts is the only file that may reach into mocks/
 */
const restrict = (patterns) => ["error", { patterns }];

const NO_MOCKS = { group: ["@/mocks", "@/mocks/*"], message: "Only shared/api/client.ts talks to the mock backend. Use the hooks in @/shared/api." };
const NO_APP = { group: ["@/app", "@/app/*"], message: "Only app/ wires routes and layouts together; nothing imports from it." };
const NO_FEATURES = { group: ["@/features", "@/features/*"], message: "shared/ and mocks/ must not depend on a feature." };
const NO_UI_IN_MOCKS = { group: ["react", "react-dom", "@tanstack/*", "zustand", "zustand/*", "@/shared/*"], message: "mocks/ stands in for the server: no React, no client state, no shared UI." };

/** A feature may import its own files, but never another feature. */
const otherFeatures = (own, all) => ({
  group: all.filter((f) => f !== own).flatMap((f) => [`@/features/${f}`, `@/features/${f}/*`]),
  message: "Features do not import each other. Move what is shared into src/shared or a package.",
});

const FEATURES = ["analytics", "auth", "dashboard", "firm-select", "invoice", "reports", "setup", "vouchers"];

export default tseslint.config(
  { ignores: ["dist", "node_modules"] },
  {
    files: ["src/**/*.{ts,tsx}"],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    languageOptions: { ecmaVersion: 2022, globals: globals.browser },
    plugins: { "react-hooks": reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "@typescript-eslint/consistent-type-imports": ["error", { fixStyle: "inline-type-imports" }],
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
    },
  },
  ...FEATURES.map((feature) => ({
    files: [`src/features/${feature}/**/*.{ts,tsx}`],
    rules: { "no-restricted-imports": restrict([NO_MOCKS, NO_APP, otherFeatures(feature, FEATURES)]) },
  })),
  {
    files: ["src/shared/**/*.{ts,tsx}"],
    ignores: ["src/shared/api/client.ts"],
    rules: { "no-restricted-imports": restrict([NO_MOCKS, NO_APP, NO_FEATURES]) },
  },
  {
    files: ["src/shared/api/client.ts"],
    rules: { "no-restricted-imports": restrict([NO_APP, NO_FEATURES]) },
  },
  {
    files: ["src/mocks/**/*.ts"],
    rules: { "no-restricted-imports": restrict([NO_APP, NO_FEATURES, NO_UI_IN_MOCKS]) },
  },
  {
    files: ["src/app/**/*.{ts,tsx}"],
    rules: { "no-restricted-imports": restrict([NO_MOCKS]) },
  },
  { files: ["scripts/**/*.mjs", "e2e/**/*.mjs"], extends: [js.configs.recommended], languageOptions: { globals: { ...globals.node, ...globals.browser } } },
);
