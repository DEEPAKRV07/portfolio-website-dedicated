import { defineConfig, loadEnv } from "vite";
import { readFileSync } from "node:fs";
import { renderReader } from "./scripts/render-reader.mjs";

export default defineConfig(({ mode }) => {
  const backend = loadEnv(mode, process.cwd(), "VITE_").VITE_SUPABASE_URL;
  const connect = ["'self'", "blob:"];
  if (backend) connect.push(new URL(backend).origin);
  const headers = {
    "Content-Security-Policy": [
      "default-src 'self'", "script-src 'self' 'wasm-unsafe-eval'", "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https:", "media-src 'self' blob: https:", "font-src 'self'",
      "worker-src 'self' blob:", "connect-src " + connect.join(" "), "frame-src https://kaatchimedia.com",
      "frame-ancestors 'none'", "object-src 'none'", "form-action 'self'", "base-uri 'self'"
    ].join("; "),
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    "X-Content-Type-Options": "nosniff"
  };
  return {
    base: "/portfolio-website-dedicated/",
    preview: { headers },
    optimizeDeps: { entries: ["index.html", "tests/foundry-fixtures/index.html"] },
    server: { watch: { ignored: ["**/dist/**", "**/dist-foundry/**", "**/tmp/**", "**/docs/**", "**/test-results/**"] } },
    plugins: [{
      name: "foundry-bookmarks",
      configureServer(server) {
        server.middlewares.use((request, response, next) => {
          if (request.url?.split("?")[0].endsWith("/read.html")) {
            response.setHeader("Content-Type", "text/html; charset=utf-8");
            response.end(renderReader());
            return;
          }
          if (/\/(?:foundry|legacy)\.html(?:\?|$)/.test(request.url)) {
            request.url = request.url.replace(/(?:foundry|legacy)\.html/, "index.html");
          }
          next();
        });
      },
      generateBundle: {
        order: "post",
        handler(_, bundle) {
          const html = bundle["index.html"].source;
          this.emitFile({ type: "asset", fileName: "read.html", source: renderReader() });
          const headerLines = Object.entries(headers).map(([name, value]) => "  " + name + ": " + value);
          this.emitFile({ type: "asset", fileName: "_headers", source: ["/*", ...headerLines, ""].join("\n") });
          for (const fileName of ["foundry.html", "404.html"]) {
            this.emitFile({ type: "asset", fileName, source: html });
          }
          for (const name of ["IBMPlexSans-OFL.txt", "SpaceGrotesk-OFL.txt", "ENVIRONMENT.md"]) {
            const source = readFileSync(new URL("./src/foundry/assets/" + name, import.meta.url));
            this.emitFile({ type: "asset", fileName: "licenses/" + name, source });
          }
        }
      }
    }]
  };
});
