import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

export const ROOT = fileURLToPath(new URL("..", import.meta.url));
export const API_PORT = 8100;
export const WEB_PORT = 5174;

/** The tests' own database, and a fixed today. */
export const ENVIRONMENT = {
  ACCOUNTABLE_DB: "test-results/e2e.db",
  ACCOUNTABLE_TODAY: "2026-12-06",
  VITE_API_TARGET: `http://localhost:${API_PORT}`,
};

/** Runs the same command as the documented reset, on the tests' database. */
export function seed(...options: string[]) {
  const extra = options.length ? ` -- ${options.join(" ")}` : "";
  execSync(`npm run seed${extra}`, { cwd: ROOT, env: { ...process.env, ...ENVIRONMENT }, stdio: "pipe" });
}
