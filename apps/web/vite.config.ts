import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import { randomUUID } from "node:crypto";

function appVersion() {
  const version = randomUUID();
  return {
    name: "garagem-app-version",
    apply: "build" as const,
    transformIndexHtml() {
      return [{ tag: "meta", attrs: { name: "app-version", content: version }, injectTo: "head" as const }];
    },
    generateBundle(this: import("rollup").PluginContext) {
      this.emitFile({ type: "asset", fileName: "app-version", source: JSON.stringify({ version }) });
    },
  };
}

export default defineConfig({
  plugins: [react(), appVersion()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      "react": path.resolve(__dirname, "../../node_modules/react"),
      "react-dom": path.resolve(__dirname, "../../node_modules/react-dom"),
    },
    dedupe: ["react", "react-dom"],
  },
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "http://127.0.0.1:3001",
        changeOrigin: true,
        ws: true,
      },
    },
  },
});
