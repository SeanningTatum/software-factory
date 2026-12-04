<!-- generated:start -->
<!-- Written by `software-factory-blocks sync` from feature.json and the source. Edits here are lost. -->

# UI (`ui`)

shadcn/ui components, the cn helper, useHydrated, and the site footer.

- Kind: block, required; it can't be removed
- Depends on: none
- Used by: none
- Bindings: none
- Vars: none
- Secrets: none
- Also owns: none
- Feeds: none
- Routes: none
- Services: none
- Errors: none
- Events: none
- Machines: none
<!-- generated:end -->

## Decisions

<!-- Newest first, one line each: - YYYY-MM-DD — <decision>. Why: <reason>. (<commit sha or PR URL>) -->

- 2026-11-24 — ui is components only: no services, routes or machines, and it imports no other block. Why: every block may use it, so it depends on none; the footer takes the cookie settings button as children instead of importing consent.
- 2026-11-24 — `Button` stays disabled until React hydrates, through the `hooks/use-hydrated.ts` hook, and the footer's cookie settings button does the same. Why: a click before hydration did nothing, or sent a form natively as a GET with the password in the URL.
- 2026-11-24 — Components are shadcn/ui (new-york style) in `components/`, where `biome.json` allows default exports. Why: shadcn generates them that way, and we keep them close to upstream.
- 2026-11-24 — `cn` merges class names with clsx and tailwind-merge. Why: later Tailwind classes win over earlier ones without hand-written checks.

## History

<!-- Newest first, one line each: - YYYY-MM-DD — <what changed>. (<commit sha or PR URL>) -->

- 2026-12-04 — `useHydrated` moved to `hooks/use-hydrated.ts`: hooks now sit in a `hooks/` folder, and one most features use lives in this block.
- 2026-11-30 — Moved to `src/blocks/<name>/`: shipped blocks now live flat there, with no `core/` group.
- 2026-11-30 — The nav wordmark is the Chimney Cursor mark, a factory whose chimney is an orange text cursor, in place of the crate, and the typefaces are Chivo and Chivo Mono, self-hosted, in place of Schibsted Grotesk and Commit Mono, and `public/favicon.svg` and `favicon.ico` show the same mark on a dark tile. In the light theme the cursor takes the crate shade, which keeps 3:1 on paper.
- 2026-11-28 — The site takes the brand's look: paper, graphite and crate orange in `src/styles.css`, dark by default, Schibsted Grotesk and Commit Mono self-hosted, a crate wordmark in the nav, and a footer that says the project is free and not affiliated with Cloudflare.
- 2026-11-27 — The site header is gone, and `--fd-banner-height` with it: Fumadocs' own nav heads every page, so the docs sidebar starts at the top.
- 2026-11-27 — The site header sticks to the top, and `--fd-banner-height` in `src/styles.css` tells Fumadocs its height, so the docs sidebar ends at the bottom of the window.
- 2026-11-27 — Created from create-tanstack-cf-saas 0.1.0.
