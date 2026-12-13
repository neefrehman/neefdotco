// @ts-check

import cloudflare from "@astrojs/cloudflare";
import compress from "@playform/compress";
import { defineConfig, envField } from "astro/config";

import { mediaOnlyScript } from "./plugins/media-only-script.mjs";

export default defineConfig({
  vite: { plugins: [mediaOnlyScript()] },
  output: "static",
  site: "https://neef.co",
  devToolbar: { enabled: false },
  server: {
    port: process.env.PORT ? Number(process.env.PORT) : undefined,
  },
  env: {
    schema: {
      PUBLIC_SOCKET_URL: envField.string({
        context: "client",
        access: "public",
        default: "wss://mousecatcher.neef.co",
      }),
    },
  },
  adapter: cloudflare({ imageService: "compile" }),
  session: false,
  prefetch: true,
  integrations: [
    compress({
      Image: false,
      HTML: {
        "html-minifier-terser": {
          minifyCSS: false,
          collapseWhitespace: false,
        },
      },
      CSS: {
        csso: false,
      },
    }),
  ],
});
