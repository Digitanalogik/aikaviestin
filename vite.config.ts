import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import type { Plugin } from "vite";
import { buildServiceWorkerSource } from "./src/pwa/serviceWorkerSource";

function offlinePwaPlugin(): Plugin {
  return {
    name: "aika-offline-pwa",
    apply: "build",
    generateBundle(_options, bundle) {
      const emittedFiles = Object.keys(bundle);
      this.emitFile({
        type: "asset",
        fileName: "sw.js",
        source: buildServiceWorkerSource(emittedFiles),
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), offlinePwaPlugin()],
  test: {
    environment: "jsdom",
    include: ["tests/**/*.test.ts", "tests/**/*.test.tsx"],
  },
});
