import { createViteConfig } from "../../packages/config/src/vite";

function canonicalShemeEntry(server) {
  const base = server.config.base;
  const root = base.slice(0, -1);
  const duplicate = base + root.slice(1);

  server.middlewares.use((request, response, next) => {
    const url = request.url ?? "";
    const queryStart = url.indexOf("?");
    const pathname = queryStart === -1 ? url : url.slice(0, queryStart);
    if (pathname !== root && pathname !== duplicate && pathname !== duplicate + "/") {
      return next();
    }

    const query = queryStart === -1 ? "" : url.slice(queryStart);
    response.writeHead(308, { Location: base + query });
    response.end();
  });
}

const config = createViteConfig("/sheme/");
config.plugins.push({
  name: "sheme-canonical-entry",
  configureServer: canonicalShemeEntry,
  configurePreviewServer: canonicalShemeEntry,
});

export default config;
