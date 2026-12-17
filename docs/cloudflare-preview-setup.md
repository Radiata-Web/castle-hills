# Cloudflare preview setup

**Worker:** `castle-hills` (one Worker for prod Active + development Previews).  
**Do not** create a separate `castle-hills-preview` Worker.

Apex/`www` serve Active on Worker `castle-hills`. Non-`main` branches publish with **`cf previews deploy`** (Worker Previews). That does **not** move Active Deployment. Prefer Cloudflare Workers Builds once connected; the GitHub Action is a manual fallback.

Vite plugin **v2** uses `cloudflare.config.ts`. **Wrangler cannot deploy** v2 Build Output — use `cf` (`cf deploy` / `cf previews deploy`) only.

| Item | Value |
| ---- | ----- |
| Integration branch | `develop` (CF host wiring lands here; `cf-preview` is transitional) |
| Worker name | `castle-hills` |
| Client preview host | `https://preview.chstainandrestoration.com` (Access-gated **Preview** host, not Active) |
| Branch / PR Previews | `cf previews deploy` → `*.workers.dev` Preview URLs (Access) |

**Forbidden:** Never use temporary / anonymous sandbox deploys. Preview deploys must use Ryan’s Cloudflare account only. Never `cf deploy` from non-`main` (that promotes Active). Never `cf deploy --force` when the deploy would drop or replace `BALLPARK_PRICING_JSON` rates.

**Contact form:** posts JSON to `POST /api/v1/contact` (Worker `send_email` → verified destination). Not Netlify Forms.

**Workers Logs:** After a Preview publish, open Worker `castle-hills` → **Observability / Logs** (Preview scope). On a failed submit look for `[contact]`, `[lead-email]`, or `[turnstile]` lines (`mail_send_failed`, `dry-run`, `challenge_failed`).

## What’s wired in-repo

- `@cloudflare/vite-plugin@2` + `cf` + TanStack Start SSR
- Custom entry `src/server.ts` (Hono `/api/v1/contact` + `/api/v1/estimate` → TanStack fallback)
- `cloudflare.config.ts` (public vars + secrets + `workersDev: false` + apex/www/preview domains)
- Scripts: `pnpm run deploy` (`cf deploy`, Active — `main` only), `pnpm run deploy:preview` (`cf previews deploy`)
- Turnstile existing-widget: sitekey embedded, `TURNSTILE_SECRET` as Worker/Preview secret, canonical siteverify
- Privacy policy references Cloudflare Turnstile Privacy Addendum

## Redeploy Preview from this machine / CI

```bash
git checkout develop   # or feature branch
pnpm install
pnpm run deploy:preview   # cf previews deploy (builds with isPreview)
```

Requires Cloudflare auth (see below). Local check without publish:

```bash
pnpm run build && pnpm run preview
```

## Auth blocker (agent environments)

No `CLOUDFLARE_API_TOKEN` / account credentials are available in Cursor secrets or the VM env.  
**Do not paste tokens in chat.** Add them via Cursor Secrets, GitHub Actions secrets, or `cf auth login` on a trusted machine.

### Option A — Workers Builds (preferred)

1. Cloudflare Dashboard → Workers → `castle-hills` → Builds / Git integration.
2. Authorize **GitHub** → **Radiata-Web/castle-hills**.
3. Configure:
   - **Production branch:** `main`
   - **Build command:** `pnpm install --frozen-lockfile && pnpm run build` (optional gate; `cf` rebuilds as needed)
   - **Deploy command (production):** `pnpm exec cf deploy` (prefer **no** `--force`)
   - **Preview builds:** On for non-`main`
   - **Preview command:** `pnpm exec cf previews deploy`
4. `preview.` stays a Preview-only host (Access). Apex/`www` are Active domains in `cloudflare.config.ts`.
5. Secrets (`secret_text`): `TURNSTILE_SECRET`, `LEAD_TO_EMAIL`, `LEAD_FROM_EMAIL` via dashboard / `cf secret put`.
6. **Pricing JSON binding (keep as dashboard JSON object — do not convert to secret_text):**
   - Worker runtime: `BALLPARK_PRICING_JSON` type **`json`** on Active (and Preview when published).
   - Builds / GHA: set the **same** JSON string as a build variable / GitHub secret named `BALLPARK_PRICING_JSON` so `cloudflare.config.ts` can declare `bindings.json(...)` at deploy time.
   - `cf` has **no** `keep_vars`. If the env value is missing, config omits the binding and deploy **deletes** the remote JSON var.
   - Public vars (`VITE_TURNSTILE_SITE_KEY`, `TURNSTILE_HOSTNAMES`) stay inline in `cloudflare.config.ts`.

#### `cf deploy` config conflict / `--force`

`cf deploy` aborts in CI when local config differs from dashboard-last settings, for example:

```text
The local configuration being used differs from the remote configuration…
- workers_dev: false
+ workers_dev: true
vars: { - BALLPARK_PRICING_JSON: { …rates… } }
Aborting… Rerun with `cf deploy --force`
```

That `vars: { - BALLPARK_PRICING_JSON }` line means the deploy would **remove** the remote JSON object. **Do not `--force`** in that state — rates would be wiped. `cf` has no `keep_vars`; the fix is to re-declare the same JSON binding from env (above), with `workersDev: false` and domains matching the dashboard.

Prefer a clean `pnpm exec cf deploy` after env + config align. Avoid `--force` unless the remaining diff is intentional and **does not** drop pricing. Do not push/`Retry` production Builds solely to clear a stale badge while `main` is frozen.

### Option B — API token + GitHub Action fallback

1. Cloudflare Dashboard → **My Profile** → **API Tokens** → **Create Token** (Edit Cloudflare Workers).
2. Store as GitHub secrets `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID`.
3. Workflow `.github/workflows/cf-preview.yml` runs `cf previews deploy` on `develop` / `cf-preview` (not `cf deploy`).

### Option C — `cf auth login` (interactive, local only)

```bash
pnpm exec cf auth login
pnpm run deploy:preview
```

## Spin warning: “Siteverify isn't being called for chstainandrestoration.com”

If the Turnstile widget analytics warn about siteverify on the apex host while you are only testing on `preview.`, that is expected until public traffic hits the Worker on apex/`www`. Confirm server logs show `[turnstile]` siteverify for the Preview hostname you actually submitted from.

## Turnstile on Worker Previews

Ballpark/contact show **“We couldn't verify this request. Please try again.”** on HTTP 403 from `gateTurnstile` (siteverify success + action + hostname allowlist).

- **Widget Domains** (dashboard): listed hosts **and their subdomains**. Apex `chstainandrestoration.com` covers `develop.preview.…`; each `*.workers.dev` Preview slug must be listed explicitly (max 10).
- **`TURNSTILE_HOSTNAMES`** (`cloudflare.config.ts` text bindings): server allowlist. Matching is host **or subdomain of** an entry (`isHostnameAllowed`). Stable slug hosts to keep listed: `develop.preview.chstainandrestoration.com`, `develop-castle-hills.ryandey.workers.dev`, `cf-preview.preview.chstainandrestoration.com`, `cf-preview-castle-hills.ryandey.workers.dev`.
- After changing vars, redeploy Preview (`pnpm run deploy:preview`) — do not flip Active / DNS / apex.

## Related

- Migration plan: `docs/cloudflare-pages-migration-plan.md`
- Ballpark estimator: `docs/ballpark-estimator-plan.md`
- Project cutover plan: store `docs/cf-prod-preview-cutover.md`
