import { defineConfig } from "vitest/config";
import { loadEnv } from "vite";
import path from "node:path";

export default defineConfig(({ mode }) => ({
  resolve: { alias: { "@": path.resolve(__dirname, "src"), "server-only": path.resolve(__dirname, "tests/stubs/server-only.ts") } },
  test: {
    environment: "node",
    // `npm run verify:sources` exécute la vérification réseau des sources (hors suite de tests).
    include: mode === "verify" ? ["scripts/verify-sources.check.ts"] : ["tests/**/*.test.ts"],
    testTimeout: 20000,
    // Charge .env.local pour le test d'intégration RLS (ignoré si Supabase local n'est pas configuré).
    env: loadEnv(mode, process.cwd(), ""),
  },
}));
