/**
 * Junk / mangled paths that must return HTTP 410 Gone.
 * Workers Static Assets `_redirects` only allows 200/301/302/303/307/308 —
 * so these are handled in Worker code, not `_redirects`.
 *
 * URL.pathname keeps `$`/`&` and their percent-encodings distinct, so list both.
 */
export const GONE_PATHS = new Set(["/$", "/&", "/%24", "/%26"]);

export function isGonePath(pathname: string): boolean {
  return GONE_PATHS.has(pathname);
}

/** Body matches `public/gone.html` (kept as a static asset for direct visits). */
export const GONE_HTML = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex, nofollow" />
    <title>Gone | Castle Hills Stain &amp; Restoration</title>
  </head>
  <body>
    <main>
      <h1>410 Gone</h1>
      <p>This URL is not a valid page and will not return.</p>
      <p><a href="/">Return to Castle Hills Stain &amp; Restoration</a></p>
    </main>
  </body>
</html>
`;

export function goneResponse(method: string): Response {
  return new Response(method === "HEAD" ? null : GONE_HTML, {
    status: 410,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=86400",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
