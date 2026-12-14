/**
 * Helpers for preparing Stitch HTML exports for the sandboxed preview iframe.
 * Shared by the page (mobile detection) and /api/preview/[id] (the response).
 */

/**
 * Inline external CSS: replace <link rel="stylesheet" href="x.css"> with
 * <style>…</style> using uploaded CSS contents, and inject the Tailwind Play
 * CDN when the HTML uses utility classes but doesn't already load Tailwind.
 */
export function inlineCss(html: string, cssByName: Record<string, string>): string {
  const out = html.replace(
    /<link[^>]+rel=["']stylesheet["'][^>]*>/gi,
    (tag) => {
      const m = tag.match(/href=["']([^"']+)["']/i);
      if (!m) return tag;
      // Absolute URLs (Google Fonts, icon fonts) are not in the upload set.
      if (/^https?:\/\//i.test(m[1])) return tag;
      const href = m[1].split("/").pop() || m[1];
      const css = cssByName[href.toLowerCase()] || cssByName[m[1].toLowerCase()];
      return css ? `<style>${css}</style>` : tag;
    }
  );
  const usesTailwindClasses =
    /\b(flex|grid|rounded|bg-|text-|p-\d|m-\d|gap-|items-|justify-)\b/.test(out);
  const hasTailwind = /cdn\.tailwindcss\.com|tailwind/i.test(out);
  if (usesTailwindClasses && !hasTailwind) {
    const script = `<script src="https://cdn.tailwindcss.com"></script>`;
    if (/<\/head>/i.test(out)) return out.replace(/<\/head>/i, `${script}</head>`);
    return script + out;
  }
  return out;
}

/**
 * Preview-only console shim: Stitch exports load the Tailwind Play CDN, which
 * logs a warning on every render; hide only that line inside the sandbox.
 */
export function quietPreviewConsole(html: string): string {
  const shim =
    "<script>(function(){var w=console.warn;console.warn=function(){try{if(String(arguments[0]).indexOf('cdn.tailwindcss.com')>=0)return}catch(e){}return w.apply(console,arguments)}})();</script>";
  if (/<head[^>]*>/i.test(html)) return html.replace(/<head[^>]*>/i, (m) => m + shim);
  return shim + html;
}
