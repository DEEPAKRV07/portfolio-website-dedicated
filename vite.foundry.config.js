import { defineConfig } from "vite";
import existing from "./vite.config.js";
import { readFileSync } from "node:fs";
// Opt-in validation build. The production config and its entries remain untouched.
export default defineConfig({
  ...existing,
  plugins: [
    ...(existing.plugins ?? []),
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
    outDir: "dist/foundry-phase2",
    rollupOptions: { input: { foundry: "foundry.html" } },
  },
});
