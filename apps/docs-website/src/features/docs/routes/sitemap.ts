import { createFileRoute } from "@tanstack/react-router";
import { sitemapResponse } from "#/features/docs/api/sitemap.ts";

export const Route = createFileRoute("/sitemap")({
  server: { handlers: { GET: sitemapResponse } },
});
