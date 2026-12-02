import { SITE_URL } from "#/app/site.ts";
import { source } from "#/features/docs/lib/source.ts";

export const sitemapXml = (paths: ReadonlyArray<string>): string =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths
    .map((path) => `<url><loc>${SITE_URL}${path === "/" ? "" : path}</loc></url>`)
    .join("\n")}\n</urlset>\n`;

export const sitemapResponse = (): Response =>
  new Response(sitemapXml(["/", ...source.getPages().map((page) => page.url)]), {
    headers: { "content-type": "application/xml; charset=utf-8" },
  });
