/**
 * SEO checklist shipped in every export pack — deterministic, no AI call.
 * The builder must satisfy every item before calling a site done, and
 * prove it in the phase report (view-source / curl evidence).
 */
export function buildSeoChecklist(opts: { ideaTitle: string }): string {
  return `# SEO CHECKLIST — ${opts.ideaTitle}

Every public page of this site must pass all items below before launch.
Private/authenticated screens are exempt from indexing items but must
still have a correct title. Prove each item with evidence (curl /
view-source output) in your phase report — "should be fine" fails.

## Per page

- [ ] Unique <title> per page (no two pages share a title), under 60
      characters, main keyword first, brand at the end.
- [ ] Unique meta description per page, 140-160 characters, written
      for humans, contains the page's main keyword.
- [ ] Exactly one <h1> per page; headings descend cleanly h1 -> h2 ->
      h3 with no skipped levels and no headings used for styling.
- [ ] Canonical URL on every page (absolute, https, no tracking params).
- [ ] Clean readable URLs (words, hyphens, no ids/query strings for
      public content).

## Social sharing (Open Graph + Twitter)

- [ ] og:title, og:description, og:type, og:url on every public page.
- [ ] og:image (1200x630) that exists and loads — test the URL.
- [ ] twitter:card = summary_large_image with title/description/image.

## Crawling and indexing

- [ ] /robots.txt exists, allows Googlebot on public pages, blocks
      only private/admin/api routes, and points to the sitemap.
- [ ] /sitemap.xml exists, lists every public page with absolute URLs,
      updates automatically when pages are added (generated, not
      hand-maintained), and is referenced from robots.txt.
- [ ] No public page carries noindex by accident; staging/preview
      deploys DO carry noindex so they never compete with production.

## Content and media

- [ ] Every meaningful image has descriptive alt text; decorative
      images have empty alt="". No image ships without an alt attribute.
- [ ] Descriptive link text (never "click here"); internal links
      connect related pages.
- [ ] Structured data (JSON-LD) where it fits: Organization/WebSite on
      the home page, Article/Product/FAQ/LocalBusiness on matching
      pages. Validate it parses as JSON.

## Technical

- [ ] HTTPS everywhere, http redirects to https, one canonical host
      (www or non-www, the other redirects).
- [ ] Mobile viewport meta set; page usable and readable on a phone.
- [ ] Fast first load: compressed images, no render-blocking bloat;
      check with a quick Lighthouse/PageSpeed run and record the score.
- [ ] 404 page exists with a link home; no soft-404s.
- [ ] Favicon + apple-touch-icon set.

## Verification (evidence required)

- [ ] curl the home page and one inner page: titles/descriptions/OG
      differ per page and are present in the raw HTML (not JS-only).
- [ ] curl /robots.txt and /sitemap.xml: both 200, sitemap URLs load.
- [ ] Record the checks and results in the phase report.
`;
}
