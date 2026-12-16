import fs from "node:fs";
import path from "node:path";

/**
 * Load the nearest `.env` file up the directory tree when running locally.
 * No-ops safely if `.env` is absent (e.g., in CI or managed cloud environments).
 */
export function loadLocalEnv(startDir: string = process.cwd()): void {
  const loadEnvFile = (process as NodeJS.Process & { loadEnvFile?: (p?: string) => void }).loadEnvFile;
  if (typeof loadEnvFile !== "function") return;

  let dir = path.resolve(startDir);
  for (let i = 0; i < 6; i++) {
    const candidate = path.join(dir, ".env");
    if (fs.existsSync(candidate)) {
      loadEnvFile(candidate);
      return;
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
}
