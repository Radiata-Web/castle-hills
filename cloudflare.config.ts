/**
 * Cloudflare Workers Static Assets — Worker `castle-hills`.
 * Never create `castle-hills-preview`.
 *
 * Hosting model:
 * - `cf deploy --force` (main / Active): production only — keep `workersDev: false`.
 *   `--force` is required in Workers Builds when Active was last edited in the
 *   dashboard (secrets / JSON); inherit + keep_bindings keep pricing.
 * - `cf previews deploy` (develop / PRs): Worker Previews — does NOT move Active
 * - Apex + www: Active custom domains (`production: true`, `previews: false`)
 * - `preview.chstainandrestoration.com`: Preview-only host (`production: false`,
 *   `previews: true`). Listing it here matches the dashboard; Preview uploads
 *   do not re-apply domain settings.
 *
 * Turnstile: reuse production public sitekey. Secret: TURNSTILE_SECRET.
 * Lead mail: LEAD_TO_EMAIL + LEAD_FROM_EMAIL are Worker secrets (never commit).
 *
 * Ballpark rates — single source of truth:
 * - Live value lives only as the Worker dashboard **JSON** binding
 *   `BALLPARK_PRICING_JSON` (also on Preview base-config). Never commit rates.
 * - Both surfaces use `unsafe:inherit` so uploads do not wipe or require copying
 *   rates into GitHub Actions or Workers Builds variables.
 * - Active (`cf deploy`) also sets `unsafe.metadata.keep_bindings` including
 *   `json` (belt-and-suspenders for `--force`). Preview Build Output rejects
 *   unsafe metadata, so keep_bindings is Active-only (`!ctx.isPreview`).
 * - Local only: gitignored `.dev.vars` for `vp dev`.
 *
 * Never deploy with `--temporary` / anonymous sandboxes.
 *
 * Secret-like files (.env.example, .env.production) are not read by cf migrate;
 * declare secrets here and set values via `cf` secrets / dashboard / .dev.vars.
 */
import { bindings, defineConfig, type UnsafeBinding } from "cf/config";

const TURNSTILE_HOSTNAMES =
  "chstainandrestoration.com,www.chstainandrestoration.com,preview.chstainandrestoration.com,develop.preview.chstainandrestoration.com,cf-preview.preview.chstainandrestoration.com,localhost,127.0.0.1,ryandey.workers.dev,castle-hills.ryandey.workers.dev,develop-castle-hills.ryandey.workers.dev,ballpark-castle-hills.ryandey.workers.dev,cf-preview-castle-hills.ryandey.workers.dev,preview-castle-hills.ryandey.workers.dev";

/**
 * Keep the dashboard JSON object across uploads. `cf` has no first-class
 * keep_vars; inherit (+ Active keep_bindings) is the escape hatch so CI never
 * needs a copy of the rates.
 */
const ballparkPricingInherit = {
  type: "unsafe:inherit",
} as const satisfies UnsafeBinding;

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
  // Dashboard JSON object — inherit; do not put rates in git or CI.
  BALLPARK_PRICING_JSON: ballparkPricingInherit,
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
export default defineConfig((ctx) => ({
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
    // Active only: Preview Build Output rejects unsafe.metadata / Cap'n Proto.
    // cf keepSecrets always; keep json/plain_text so Active `--force` cannot
    // delete dashboard BALLPARK_PRICING_JSON. Preview relies on inherit + base-config.
    ...(ctx.isPreview
      ? {}
      : {
          unsafe: {
            metadata: {
              keep_bindings: ["plain_text", "json", "secret_text", "secret_key"],
            },
          },
        }),
  },
}));