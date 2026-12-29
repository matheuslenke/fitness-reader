import { defineConfig } from "vite";

/** Servidor MCP em um arquivo só, sem node_modules na imagem. */
export default defineConfig({
  ssr: { noExternal: true },
  build: { ssr: "mcp/server.ts", outDir: "dist-mcp", target: "node22", copyPublicDir: false },
});
