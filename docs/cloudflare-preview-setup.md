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

**Forbidden:** Never use temporary / anonymous sandbox deploys. Preview deploys must use Ryan’s Cloudflare account only. Never `cf deploy` from non-`main` (that promotes Active). Never put live `BALLPARK_PRICING_JSON` rates in git, GitHub secrets, or Builds variables.

**Contact form:** posts JSON to `POST /api/v1/contact` (Worker `send_email` → verified destination). Not Netlify Forms.

**Workers Logs:** After a Preview publish, open Worker `castle-hills` → **Observability / Logs** (Preview scope). On a failed submit look for `[contact]`, `[lead-email]`, or `[turnstile]` lines (`mail_send_failed`, `dry-run`, `challenge_failed`).

## What’s wired in-repo

- `@cloudflare/vite-plugin@2` + `cf` + TanStack Start SSR
- Custom entry `src/server.ts` (Hono `/api/v1/contact` + `/api/v1/estimate` → TanStack fallback)
- `cloudflare.config.ts` (public vars + secrets + `workersDev: false` + domains; pricing JSON inherited from dashboard)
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
   - **Deploy command (production):** `pnpm run deploy` (runs `cf deploy --force` — required; see below)
   - **Preview builds:** On for non-`main`
   - **Preview command:** `pnpm exec cf previews deploy` (or `pnpm run deploy:preview`)
   - **Root directory:** repo root (empty / `.`) — must see `cloudflare.config.ts` and `package.json`
4. `preview.` stays a Preview-only host (Access). Apex/`www` are Active domains in `cloudflare.config.ts`.
5. Secrets (`secret_text`): `TURNSTILE_SECRET`, `LEAD_TO_EMAIL`, `LEAD_FROM_EMAIL` via dashboard / `cf secret put`.
6. **Pricing — one vault (dashboard JSON only):**
   - Edit rates only under Worker `castle-hills` → Settings → Variables and Secrets → `BALLPARK_PRICING_JSON` (**JSON** type, not secret_text).
   - That object is also on Preview **base-config**; do **not** copy it into Builds variables or GitHub Actions secrets.
   - `cloudflare.config.ts` uses `unsafe:inherit` on both surfaces. Active also sets `unsafe.metadata.keep_bindings` including `json` (`cf` has no first-class `keep_vars`). Preview omits keep_bindings — Build Output rejects unsafe metadata.
   - Local: `.dev.vars` only for `vp dev`. Public vars stay inline in config.

#### `cf deploy` config conflict / `--force`

Dashboard edits (secrets, JSON bindings, trigger toggles) set the Worker’s `last_deployed_from` to `dash`. The next Workers Builds `cf deploy` then enters Cloudflare’s remote-config conflict path. In CI that path is **strict** unless you pass `--force`, so production Builds fail (abort and/or `APIError [10222]` / 404 while reconciling dash vs local). Preview (`cf previews deploy`) does not take this Active path — which is why develop Preview can be green while `main` Builds stay red.

**Required for production Builds:** deploy with `--force` every time:

- Repo script: `pnpm run deploy` → `cf deploy --force`
- Or dash Deploy command: `pnpm exec cf deploy --force`

With the current config this **does not drop rates**: Active upload metadata keeps `json` (and secrets) via `keep_bindings`, and `BALLPARK_PRICING_JSON` is `unsafe:inherit`. What is **not** safe is `--force` on an older commit that omitted pricing without `keep_bindings` / inherit.

After changing the Deploy command, **Retry** the failed production build (or push to `main`). Confirm Active version moves and `BALLPARK_PRICING_JSON` remains type `json`.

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
