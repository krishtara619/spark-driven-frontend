import { defineConfig } from "vitest/config";

export default defineConfig({
  base: "/t/",
  server: { port: 5176, strictPort: true, proxy: { "/api": "http://localhost:8000" } },
  build: { target: "es2019", sourcemap: true, reportCompressedSize: true },
  test: { environment: "node" },
});
