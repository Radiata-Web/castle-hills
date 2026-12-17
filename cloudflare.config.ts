/**
 * Cloudflare Workers Static Assets — Worker `castle-hills`.
 * Never create `castle-hills-preview`.
 *
 * Hosting model:
 * - `cf deploy` (main / Active): production only — keep `workersDev: false`
 * - `cf previews deploy` (develop / PRs): Worker Previews — does NOT move Active
 * - Apex + www: Active custom domains (`production: true`, `previews: false`)
 * - `preview.chstainandrestoration.com`: Preview-only host (`production: false`,
 *   `previews: true`). Listing it here matches the dashboard; Preview uploads
 *   do not re-apply domain settings.
 *
 * Turnstile: reuse production public sitekey. Secret: TURNSTILE_SECRET.
 * Lead mail: LEAD_TO_EMAIL + LEAD_FROM_EMAIL are Worker secrets (never commit).
 * Ballpark rates: BALLPARK_PRICING_JSON is a Worker secret — never commit rates
 * and never put the JSON in `vars` (a remote dashboard JSON binding would be
 * deleted by `cf deploy --force` unless it is already `secret_text`).
 * Never deploy with `--temporary` / anonymous sandboxes.
 *
 * Secret-like files (.env.example, .env.production) are not read by cf migrate;
 * declare secrets here and set values via `cf` secrets / dashboard / .dev.vars.
 */
import { bindings, defineConfig } from "cf/config";

const TURNSTILE_HOSTNAMES =
  "chstainandrestoration.com,www.chstainandrestoration.com,preview.chstainandrestoration.com,develop.preview.chstainandrestoration.com,cf-preview.preview.chstainandrestoration.com,localhost,127.0.0.1,ryandey.workers.dev,castle-hills.ryandey.workers.dev,develop-castle-hills.ryandey.workers.dev,ballpark-castle-hills.ryandey.workers.dev,cf-preview-castle-hills.ryandey.workers.dev,preview-castle-hills.ryandey.workers.dev";

const workerEnv = {
  // Public only.
  VITE_TURNSTILE_SITE_KEY: bindings.text("0x4AAAAAAF5ChtHZn6ut0JFm"),
  // Host + subdomains (see isHostnameAllowed). Include ryandey.workers.dev so
  // Workers version URLs like 74ae1a47-castle-hills.ryandey.workers.dev match.
  TURNSTILE_HOSTNAMES: bindings.text(TURNSTILE_HOSTNAMES),
  LEAD_EMAIL: bindings.sendEmail(),
  ESTIMATE_LIMITER: bindings.rateLimit({
    namespace: "1101",
    simple: { limit: 5, period: 60 },
  }),
  // Worker secrets — values set outside this file (dashboard / cf secrets / .dev.vars).
  TURNSTILE_SECRET: bindings.secret(),
  LEAD_TO_EMAIL: bindings.secret(),
  LEAD_FROM_EMAIL: bindings.secret(),
  BALLPARK_PRICING_JSON: bindings.secret(),
};

const observability = {
  enabled: true,
  headSamplingRate: 1,
  logs: {
    enabled: true,
    headSamplingRate: 1,
  },
  traces: {
    enabled: true,
    headSamplingRate: 1,
  },
  issues: {
    enabled: true,
  },
} as const;

/**
 * Preview and Active share the same bindings today (same rate limit / email /
 * public vars). Domains differ by surface (apex/www Active; preview. Preview-only).
 * `ctx.isPreview` is true for `cf previews deploy`.
 */
export default defineConfig((_ctx) => ({
  worker: {
    name: "castle-hills",
    compatibilityDate: "2026-11-07",
    entrypoint: "./src/server.ts",
    // Prod workers.dev route off; version/preview URLs stay on.
    // Without `domains` or an explicit flag, cf defaults workersDev to true and
    // drift-checks abort CI deploys against the live subdomain setting.
    workersDev: false,
    previewUrls: true,
    domains: [
      "chstainandrestoration.com",
      "www.chstainandrestoration.com",
      {
        hostname: "preview.chstainandrestoration.com",
        production: false,
        previews: true,
      },
    ],
    observability,
    env: workerEnv,
  },
}));
