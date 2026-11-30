/// <reference types="vite/client" />
import { createRootRoute, HeadContent, Outlet, Scripts } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { APP_NAME } from "#/app/constants.ts";
import { getShell } from "#/app/shell.ts";
import { ConsentProvider } from "#/blocks/consent/components/consent-banner.tsx";
import { CookieSettingsButton } from "#/blocks/consent/components/cookie-settings.tsx";
import { AnalyticsTracker } from "#/blocks/consent/components/tracker.tsx";
import { SiteFooter } from "#/blocks/ui/components/site-footer.tsx";
import { SiteHeader } from "#/blocks/ui/components/site-header.tsx";
import appCss from "../styles.css?url";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: APP_NAME },
    ],
    links: [{ rel: "stylesheet", href: appCss }],
  }),
  loader: () => getShell(),
  component: RootComponent,
  shellComponent: RootDocument,
  notFoundComponent: () => (
    <main className="mx-auto max-w-5xl px-4 py-24 text-center">
      <h1 className="text-2xl font-semibold">Page not found</h1>
    </main>
  ),
});

function RootComponent() {
  const { viewer, consent } = Route.useLoaderData();
  return (
    <ConsentProvider input={consent}>
      <div className="flex min-h-dvh flex-col">
        <SiteHeader signedIn={viewer.signedIn} appName={APP_NAME} />
        <div className="flex-1">
          <Outlet />
        </div>
        <SiteFooter>
          <CookieSettingsButton />
        </SiteFooter>
      </div>
      <AnalyticsTracker />
    </ConsentProvider>
  );
}

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}
