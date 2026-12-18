import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // The service-role client bypasses RLS: only user administration may import it.
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/app/(app)/settings/users/actions.ts", "src/app/auth/set-password/actions.ts", "src/lib/supabase/admin.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        { paths: [{ name: "@/lib/supabase/admin", message: "The service-role client is only for user administration (RLS_PERMISSION_MATRIX §1.5)." }] },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
