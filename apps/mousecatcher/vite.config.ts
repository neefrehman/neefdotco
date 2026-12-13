import { cloudflare } from "@cloudflare/vite-plugin";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [cloudflare()],
  server: {
    port: process.env.PORT ? Number(process.env.PORT) : undefined,
  },
});
