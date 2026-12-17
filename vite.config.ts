import path from "node:path";
import { cloudflare } from "@cloudflare/vite-plugin";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import tailwindcss from "@tailwindcss/vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig, lazyPlugins } from "vite-plus";

/**
 * Cloudflare Workers host (TanStack Start + Workers Static Assets).
 * Netlify plugin intentionally removed — public production stays on Netlify
 * via `main` until Ryan authorizes cutover. Non-main deploys use
 * `cf previews deploy` (Worker Previews), not Active. Config: cloudflare.config.ts
 * (Vite plugin v2 — no configPath / wrangler.jsonc).
 */
export default defineConfig({
  fmt: {
    // TanStack regenerates this on build/dev; keep oxfmt off it.
    ignorePatterns: ["src/routeTree.gen.ts"],
  },
  lint: {
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
    rules: { "vite-plus/prefer-vite-plus-imports": "error" },
    options: { typeAware: true, typeCheck: true },
  },
  server: {
    port: 3000,
  },
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
  // maplibre starts its worker with `{ type: "module" }`, so the chunk Vite
  // emits for it has to be an ES module rather than the default IIFE.
  worker: {
    format: "es",
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
  plugins: lazyPlugins(() => [
    // Cloudflare's workerd runner breaks Node unit tests (`module is not defined`).
    ...(process.env.VITEST ? [] : [cloudflare({ viteEnvironment: { name: "ssr" } })]),
    tanstackStart(),
    viteReact(),
    tailwindcss(),
  ]),
});
