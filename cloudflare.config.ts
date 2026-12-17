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
 * Ballpark rates: `BALLPARK_PRICING_JSON` is a Worker **JSON** binding (dashboard
 * object). `cf` has no keep_vars — declare the same object via
 * `process.env.BALLPARK_PRICING_JSON` at deploy time (Builds/GHA/.dev.vars),
 * never commit rates. Omitting it makes deploy delete the remote JSON var.
 * Never deploy with `--temporary` / anonymous sandboxes.
 *
 * Secret-like files (.env.example, .env.production) are not read by cf migrate;
 * declare secrets here and set values via `cf` secrets / dashboard / .dev.vars.
 */
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { bindings, defineConfig, type Json } from "cf/config";

const TURNSTILE_HOSTNAMES =
  "chstainandrestoration.com,www.chstainandrestoration.com,preview.chstainandrestoration.com,develop.preview.chstainandrestoration.com,cf-preview.preview.chstainandrestoration.com,localhost,127.0.0.1,ryandey.workers.dev,castle-hills.ryandey.workers.dev,develop-castle-hills.ryandey.workers.dev,ballpark-castle-hills.ryandey.workers.dev,cf-preview-castle-hills.ryandey.workers.dev,preview-castle-hills.ryandey.workers.dev";

/**
 * Read `KEY=value` / `KEY='…'` lines from gitignored dotenv-style files.
 * Used only to resolve BALLPARK_PRICING_JSON for local config evaluation.
 */
function readEnvFileValue(filePath: string, key: string): string | undefined {
  if (!existsSync(filePath)) return undefined;
  const lines = readFileSync(filePath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    if (trimmed.slice(0, eq).trim() !== key) continue;
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith("'") && value.endsWith("'")) ||
      (value.startsWith('"') && value.endsWith('"'))
    ) {
      value = value.slice(1, -1);
    }
    return value;
  }
  return undefined;
}

/**
 * Pricing must be declared as `bindings.json(...)` so `cf deploy` does not treat
 * the dashboard JSON binding as an undeclared var to delete. Value comes from
 * the environment (never from git).
 */
function ballparkPricingJsonBinding() {
  const fromProcess = process.env.BALLPARK_PRICING_JSON?.trim();
  const raw =
    fromProcess ||
    readEnvFileValue(resolve(process.cwd(), ".dev.vars"), "BALLPARK_PRICING_JSON")?.trim() ||
    readEnvFileValue(resolve(process.cwd(), ".env"), "BALLPARK_PRICING_JSON")?.trim() ||
    readEnvFileValue(resolve(process.cwd(), ".env.local"), "BALLPARK_PRICING_JSON")?.trim();

  if (!raw) {
    const inCi = process.env.CI === "true" || process.env.CI === "1";
    if (inCi) {
      throw new Error(
        "BALLPARK_PRICING_JSON is required in CI. Set it to the Worker dashboard JSON binding value (Builds variables / GHA secret). Omitting it makes cf deploy delete the remote JSON var.",
      );
    }
    return undefined;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("BALLPARK_PRICING_JSON must be valid JSON");
  }
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("BALLPARK_PRICING_JSON must be a JSON object");
  }
  return bindings.json(parsed as Json);
}

const ballparkPricing = ballparkPricingJsonBinding();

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
  // JSON binding (dashboard object). Declared only when env provides the value.
  ...(ballparkPricing ? { BALLPARK_PRICING_JSON: ballparkPricing } : {}),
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
