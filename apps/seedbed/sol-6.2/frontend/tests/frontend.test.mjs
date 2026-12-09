import { globSync } from "node:fs";
import { createServer } from "vite";

const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, watch: null, ws: false },
  appType: "custom",
  optimizeDeps: { noDiscovery: true },
  ssr: { resolve: { externalConditions: ["node", "module-sync"] } },
});

try {
  const files = globSync("src/**/*.test.{ts,tsx}").toSorted();
  await Promise.all(files.map((file) => server.ssrLoadModule(`/${file}`)));
} finally {
  await server.close();
}
