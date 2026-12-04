import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  resolve: { tsconfigPaths: true },
  plugins: [
    cloudflare({
      viteEnvironment: { name: "ssr" },
      // A remote binding (Workers AI) needs a Cloudflare login and bills the account, so dev and
      // CI leave them off. `bun run dev:remote` turns them on.
      remoteBindings: process.env.REMOTE_BINDINGS === "1",
    }),
    tailwindcss(),
    tanstackStart({
      router: {
        routeFileIgnorePattern: "\\.test\\.tsx?$",
        virtualRouteConfig: "./src/gen/routes.ts",
      },
    }),
    viteReact(),
  ],
});
