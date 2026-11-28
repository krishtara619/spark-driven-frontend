// Regenerates packages/api from the backend's OpenAPI document, with no server running.
// Backend checkout: $SPARK_BACKEND, else ../../Spark-Driven next to this repo.
import { execFileSync, execSync } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const backend = resolve(process.env.SPARK_BACKEND ?? resolve(root, "../../Spark-Driven"));
if (!existsSync(resolve(backend, "app/main.py"))) {
  console.error(`Spark-Driven backend not found at ${backend}; set SPARK_BACKEND`);
  process.exit(1);
}
const out = resolve(root, "packages/api/openapi.json");
const python = process.env.PYTHON ?? (process.platform === "win32" ? "python" : "python3");
execFileSync(python, ["-m", "app.export_openapi", out], { cwd: backend, stdio: "inherit" });
execSync("npm run gen -w @spark/api", { cwd: root, stdio: "inherit" });
