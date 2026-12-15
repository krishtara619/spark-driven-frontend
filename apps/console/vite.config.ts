import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";

/** SPARK_API (shell or .env) points the dev proxy at another backend; default is the local one. */
export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss()],
  server: { port: 5175, strictPort: true, proxy: { "/api": loadEnv(mode, ".", "SPARK_").SPARK_API ?? "http://localhost:8000" } },
  build: {
    sourcemap: true,
    rollupOptions: { output: { manualChunks: { map: ["maplibre-gl"], vendor: ["react", "react-dom", "react-router", "@tanstack/react-query"] } } },
  },
  test: { environment: "node" },
}));
