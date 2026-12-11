import { defineConfig } from "vite";
import { resolve } from "node:path";

export default defineConfig({
  base: "./",
  publicDir: "public",
  server: { host: "0.0.0.0" },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: resolve(process.cwd(), "index.html"),
        boletAlias: resolve(process.cwd(), "bolet1200wien.html"),
        staff: resolve(process.cwd(), "mitarbeiter.html"),
        orders: resolve(process.cwd(), "siparisler.html"),
        privacy: resolve(process.cwd(), "privacy.html"),
        terms: resolve(process.cwd(), "terms.html")
      }
    }
  }
});
