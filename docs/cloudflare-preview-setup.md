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
5. Secrets/vars: `TURNSTILE_SECRET`, `BALLPARK_PRICING_JSON`, lead emails; Preview vars already drafted under `previews` in `wrangler.jsonc`.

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

Ballpark/contact show **“We couldn't verify this request…”** on HTTP 403 from `gateTurnstile`.

### Secrets (most common Preview failure)

Active Worker secrets **do not** automatically apply to Worker Previews. Logs show  
`[turnstile] forbidden — secret unset` when `TURNSTILE_SECRET` is missing on the Preview.

Put secrets on the **Preview base config** (shared by all Previews), then redeploy:

```bash
# Same widget secret already on Active (do not paste into chat/git)
pnpm exec wrangler preview base-config secret put TURNSTILE_SECRET
pnpm exec wrangler preview base-config secret put BALLPARK_PRICING_JSON

pnpm exec wrangler preview base-config secret list   # confirm names only
pnpm run deploy:preview                              # develop Preview picks them up
pnpm exec wrangler preview secret list --name develop
```

One-off onto the `develop` Preview only (also creates a new deployment):

```bash
pnpm exec wrangler preview secret put TURNSTILE_SECRET --name develop
pnpm exec wrangler preview secret put BALLPARK_PRICING_JSON --name develop
```

### Domains + hostname allowlist

- **Widget Domains** (dashboard): listed hosts **and their subdomains**. Apex `chstainandrestoration.com` covers `develop.preview.…`; each `*.workers.dev` Preview slug must be listed explicitly (max 10).
- **`TURNSTILE_HOSTNAMES`** (wrangler vars / Preview vars): server allowlist. Matching is host **or subdomain of** an entry (`isHostnameAllowed`).
- After changing vars, redeploy Preview (`pnpm run deploy:preview`) — do not flip Active / DNS / apex.

## Related

- Migration plan: `docs/cloudflare-pages-migration-plan.md`
- Ballpark estimator: `docs/ballpark-estimator-plan.md`
- Project cutover plan: store `docs/cf-prod-preview-cutover.md`
