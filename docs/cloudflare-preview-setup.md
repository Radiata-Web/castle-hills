# Cloudflare preview setup

**Worker:** `castle-hills` (one Worker for prod Active + development Previews).  
**Do not** create a separate `castle-hills-preview` Worker.

Netlify remains public production on `main` until Ryan authorizes DNS/hosting cutover.  
Non-`main` branches publish with **`wrangler preview`** (Worker Previews). That does **not** move Active Deployment. Prefer Cloudflare Workers Builds once connected; the GitHub Action is a manual fallback.

| Item | Value |
| ---- | ----- |
| Integration branch | `develop` (CF host wiring lands here; `cf-preview` is transitional) |
| Worker name | `castle-hills` |
| Client preview host | `https://preview.chstainandrestoration.com` (Access-gated **Preview** host, not Active) |
| Branch / PR Previews | `wrangler preview` → `*.workers.dev` Preview URLs (Access) |

**Forbidden:** Never use `wrangler deploy --temporary` (or any anonymous/public sandbox account). Preview deploys must use Ryan’s Cloudflare account only. Never `wrangler deploy` from non-`main` if that would promote Active while `preview.` or clients expect isolation.

**Contact form:** posts JSON to `POST /api/v1/contact` (Worker `send_email` → verified destination). Not Netlify Forms.

**Workers Logs:** After a Preview publish, open Worker `castle-hills` → **Observability / Logs** (Preview scope). On a failed submit look for `[contact]`, `[lead-email]`, or `[turnstile]` lines (`mail_send_failed`, `dry-run`, `challenge_failed`).

## What’s wired in-repo

- `@cloudflare/vite-plugin` + TanStack Start SSR
- Custom entry `src/server.ts` (Hono `/api/v1/contact` + `/api/v1/estimate` → TanStack fallback)
- `wrangler.jsonc` (top-level `vars` + `previews.vars`; **no** Active custom-domain `routes` until prod cutover)
- Scripts: `pnpm run deploy` (`wrangler deploy`, Active — main/cutover only), `pnpm run deploy:preview` (`wrangler preview`)
- Turnstile existing-widget: sitekey embedded, `TURNSTILE_SECRET` as Worker/Preview secret, canonical siteverify
- Privacy policy references Cloudflare Turnstile Privacy Addendum

## Redeploy Preview from this machine / CI

```bash
git checkout develop   # or feature branch
pnpm install
pnpm run deploy:preview   # build + wrangler preview
```

Requires Cloudflare auth (see below). Local check without publish:

```bash
pnpm run build && pnpm run preview
```

## Auth blocker (agent environments)

No `CLOUDFLARE_API_TOKEN` / account credentials are available in Cursor secrets or the VM env.  
**Do not paste tokens in chat.** Add them via Cursor Secrets, GitHub Actions secrets, or `wrangler login` on a trusted machine.

### Option A — Workers Builds (preferred)

1. Cloudflare Dashboard → Workers → `castle-hills` → Builds / Git integration.
2. Authorize **GitHub** → **Radiata-Web/castle-hills**.
3. Configure:
   - **Production branch:** `main` → deploy command `npx wrangler deploy`
   - **Preview builds:** on for non-`main` → `npx wrangler preview`
   - **Build command:** `pnpm install --frozen-lockfile && pnpm run build`
4. Keep apex/`www` on Netlify until cutover. `preview.` stays a Preview host (Access).
5. Secrets: `TURNSTILE_SECRET`, `BALLPARK_PRICING_JSON`, `LEAD_TO_EMAIL`, `LEAD_FROM_EMAIL` (Active via `wrangler secret put`; Preview via `wrangler preview base-config secret put` / `wrangler preview secret put --name <preview>`). Public vars (`VITE_TURNSTILE_SITE_KEY`, `TURNSTILE_HOSTNAMES`) stay in `wrangler.jsonc`.

### Option B — API token + GitHub Action fallback

1. Cloudflare Dashboard → **My Profile** → **API Tokens** → **Create Token** (Edit Cloudflare Workers).
2. Store as GitHub secrets `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID`.
3. Workflow `.github/workflows/cf-preview.yml` runs `wrangler preview` on `develop` / `cf-preview` (not `wrangler deploy`).

### Option C — `wrangler login` (interactive, local only)

```bash
pnpm exec wrangler login
pnpm run deploy:preview
```

## Spin warning: “Siteverify isn't being called for chstainandrestoration.com”

If the Turnstile widget analytics warn about siteverify on the apex host while you are only testing on `preview.`, that is expected until public traffic hits the Worker on apex/`www`. Confirm server logs show `[turnstile]` siteverify for the Preview hostname you actually submitted from.

## Turnstile on Worker Previews

Ballpark/contact show **“We couldn't verify this request. Please try again.”** on HTTP 403 from `gateTurnstile` (siteverify success + action + hostname allowlist).

- **Widget Domains** (dashboard): listed hosts **and their subdomains**. Apex `chstainandrestoration.com` covers `develop.preview.…`; each `*.workers.dev` Preview slug must be listed explicitly (max 10).
- **`TURNSTILE_HOSTNAMES`** (wrangler vars / Preview vars): server allowlist. Matching is host **or subdomain of** an entry (`isHostnameAllowed`). Stable slug hosts to keep listed: `develop.preview.chstainandrestoration.com`, `develop-castle-hills.ryandey.workers.dev`, `cf-preview.preview.chstainandrestoration.com`, `cf-preview-castle-hills.ryandey.workers.dev`.
- After changing vars, redeploy Preview (`pnpm run deploy:preview`) — do not flip Active / DNS / apex.

## Related

- Migration plan: `docs/cloudflare-pages-migration-plan.md`
- Ballpark estimator: `docs/ballpark-estimator-plan.md`
- Project cutover plan: store `docs/cf-prod-preview-cutover.md`
