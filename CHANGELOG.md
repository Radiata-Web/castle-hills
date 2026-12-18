# Changelog

## December 2026

### Changed

- Hero, services, and about-us primary CTAs link to `/ballpark-estimate` (label “Get a Ballpark Estimate”) for a quick mobile path into the tool; painting pages still use contact
- Production deploy script is `cf deploy --force` so Workers Builds can upload after dashboard secret/binding edits (`last_deployed_from: dash`); rates stay via inherit + Active `keep_bindings`
- `cloudflare.config.ts`: explicit `workersDev: false`, apex/`www`/preview domains; `BALLPARK_PRICING_JSON` inherits the dashboard JSON binding (`unsafe:inherit`; Active `keep_bindings`) so CI never needs a copy of rates
- Preview deploys omit `unsafe.metadata.keep_bindings` (Build Output rejects unsafe metadata); Active keeps it for `--force` safety

## November 2026

### Added

- Ballpark estimator at `/ballpark-estimate` with questionnaire UI, Turnstile-gated `POST /api/v1/estimate`, and server-side pricing from Worker secret `BALLPARK_PRICING_JSON` (rates never committed)
- Pricing leak check (`pnpm run check:pricing-leak`) and unit tests for schemas / compute / estimate handler

### Changed

- Cloudflare Vite plugin **v2** + `cf` CLI: `cloudflare.config.ts` replaces `wrangler.jsonc`; deploy via `cf deploy` / `cf previews deploy` (Wrangler cannot deploy v2 builds)
- Site-wide primary CTA points to the ballpark estimator; painting pages keep contact CTAs
- Contact page and footer link to the ballpark tool; Privacy Policy notes ballpark data collection
- Bundle discount alert leads with “Did you know we offer bundle discounts?” and tells customers to call and mention it to qualify; fractional `bundleDiscountPercent` values (e.g. `0.1`) display as whole percents (`10%`)
- Pricing config rejects range factors that don’t bracket `1.0` (e.g. `0.1` / `0.15`), which were collapsing estimates to ~10% of the real total
- Ballpark estimator actions use default button size with a 44px (`min-h-11`) floor instead of kit `lg` (48px)

## October 2025

### Added

- Restoration & Remodeling page
- Carousel component(s)

### Changed

- Several images to lazy loading
- Swapped to bun for package management

### Security

- Updated all packages
