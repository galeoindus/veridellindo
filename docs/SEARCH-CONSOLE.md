# Google Search Console: why a fetch fails, and what to do

Written after a fetch failure was reported on 2026-12-04. Everything below was
checked against the live site and the Cloudflare project, not assumed.

## What the site already does correctly

These were verified live, so none of them is the cause:

- `https://veridellindo.pages.dev/` answers **200**.
- `robots.txt` opens with `User-agent: *` / `Allow: /` and disallows only
  `/functions/`, `/scripts/`, `/test/`, `/docs/` and `/amigo-worker/` — no rule
  touches a page. `Sitemap:` and `LLMs-Txt:` are both declared.
- `sitemap.xml` is valid XML with **30 URLs** and no duplicates, served as
  `application/xml` with `X-Robots-Tag: all`.
- `_headers` sets no `noindex` anywhere. The only `X-Robots-Tag` in the file is
  `all`, on `sitemap.xml`.
- Every page carries one `<link rel="canonical">` pointing at its own address.
- The Pages project has **no Cloudflare Access policy**, so nothing intercepts a
  crawler with a login redirect.

## The two things that actually break a fetch

### 1. The property is on the old host

`veridell.pages.dev` was retired in 6.0.0 and **does not resolve** — a fetch of
it fails outright. If the Search Console property is that address, every URL
inspection and every sitemap submission fails for a reason that has nothing to
do with the site.

Use `https://veridellindo.pages.dev/` (note the `indo`).

### 2. A `pages.dev` subdomain cannot be a Domain property

Search Console's **Domain** property type verifies over DNS TXT. `pages.dev` is
Cloudflare's zone, not ours, so that record can never be published and
verification can never complete.

Use a **URL-prefix** property instead: `https://veridellindo.pages.dev/`.
Verify it with the **HTML tag** method. No `google-site-verification` meta tag
is in `index.html` right now, so add the `<meta name="google-site-verification" …>`
line Search Console gives you to the `<head>` and deploy.

If you want a Domain property, it has to be a domain you control: point one at
the Pages project (Cloudflare Pages → Custom domains), and verify that.

## Deployments can also lag

Cloudflare builds `main` on every push. On 2026-12-04 one build failed at the
`initialize` stage before cloning the repo, so production kept serving the
previous commit. A failed build is not a fetch failure, but it makes Search
Console report stale content and "URL is not on Google" long after a fix.

Check it in the Cloudflare dashboard under Workers & Pages → veridellindo →
Deployments, or re-publish by hand with **Actions → deploy → Run workflow**
(`.github/workflows/deploy.yml`, `workflow_dispatch` only).

## Checklist for a fetch that still fails

1. The address is `https://veridellindo.pages.dev/` — with `indo`.
2. The property is **URL prefix**, not Domain.
3. Verification is the HTML tag, with the token Search Console currently shows.
4. `robots.txt` and `sitemap.xml` load in a private browser window.
5. The latest Cloudflare deployment says **success**, not failure.
6. In URL Inspection, "Test live URL" (not "Request indexing") — it reports the
   actual HTTP status Google receives.
