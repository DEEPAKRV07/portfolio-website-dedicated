import { defineConfig } from "vite";
import existing from "./vite.config.js";
import { readFileSync } from "node:fs";
// Opt-in validation build. The production config and its entries remain untouched.
export default defineConfig({
  ...existing,
  publicDir: false,
  cacheDir: "node_modules/.vite-foundry",
  optimizeDeps: { entries: ["foundry.html"] },
  server: {
    ...existing.server,
    open: false,
  },
  plugins: [
    ...(existing.plugins ?? []),
    {
      name: "foundry-entry",
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          const url = new URL(req.url, "http://localhost");
          if (url.pathname === existing.base || url.pathname === existing.base + "index.html") {
            res.writeHead(302, { Location: existing.base + "foundry.html" + url.search });
            res.end();
          } else if (url.pathname === existing.base + "my_resume.pdf") {
            res.setHeader("Content-Type", "application/pdf");
            res.end(readFileSync(new URL("./public/my_resume.pdf", import.meta.url)));
          } else next();
        });
      },
      generateBundle: {
        order: "post",
        handler(_, bundle) {
          const entry = bundle["foundry.html"];
          if (!entry) this.error("Foundry HTML entry missing");
          this.emitFile({ type: "asset", fileName: "index.html", source: entry.source });
          this.emitFile({ type: "asset", fileName: "my_resume.pdf", source: readFileSync(new URL("./public/my_resume.pdf", import.meta.url)) });
        },
      },
    },
    {
      name: "foundry-font-licenses",
      generateBundle() {
        for (const name of ["IBMPlexSans-OFL.txt", "SpaceGrotesk-OFL.txt"])
          this.emitFile({
            type: "asset",
            fileName: `licenses/${name}`,
            source: readFileSync(
              new URL(`./src/foundry/assets/${name}`, import.meta.url),
              "utf8",
            ),
          });
      },
    },
  ],
  build: {
    ...existing.build,
    outDir: "dist-foundry",
    rollupOptions: { input: { foundry: "foundry.html" } },
  },
});
