import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5175, strictPort: true, proxy: { "/api": "http://localhost:8000" } },
  build: {
    sourcemap: true,
    rollupOptions: { output: { manualChunks: { map: ["maplibre-gl"], vendor: ["react", "react-dom", "react-router", "@tanstack/react-query"] } } },
  },
  test: { environment: "node" },
});
