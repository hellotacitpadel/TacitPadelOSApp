import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";

export default defineConfig([
  ...nextVitals,
  {
    // New react-hooks v6 compiler rules flag pre-existing patterns across ~30
    // files (effects syncing state, refs read during render). Kept visible as
    // warnings pending a dedicated cleanup pass.
    rules: {
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/refs": "warn",
      "react-hooks/purity": "warn",
      "react-hooks/immutability": "warn",
    },
  },
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "node_modules/**",
    "scripts/**",
    "next-env.d.ts",
  ]),
]);
