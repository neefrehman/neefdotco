import { defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "neef",
    compatibilityDate: "2026-09-23",
    domains: ["neef.co"],
    assets: {
      notFoundHandling: "404-page",
    },
  },
});
