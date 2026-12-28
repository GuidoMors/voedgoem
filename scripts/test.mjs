import { spawnSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

// Runs every *.test.ts and *.test.mjs file under src. Options are passed on, such as --test-name-pattern=Kin.
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const loader = join(root, "..", "voedgoem-server", "node_modules", "tsx", "dist", "loader.mjs");
if (!existsSync(loader)) throw new Error("The tests use tsx from ../voedgoem-server: run npm ci there first.");

const tests = readdirSync(join(root, "src"), { recursive: true, withFileTypes: true })
  .filter(entry => entry.isFile() && /\.test\.(ts|mjs)$/.test(entry.name))
  .map(entry => relative(root, join(entry.parentPath, entry.name)))
  .sort();
if (tests.length === 0) throw new Error("No test files found under src.");

const result = spawnSync(process.execPath, ["--import", pathToFileURL(loader).href, "--test", ...process.argv.slice(2), ...tests], { cwd: root, stdio: "inherit" });
if (result.error) throw result.error;
if (result.signal) throw new Error(`Test runner terminated by ${result.signal}.`);
process.exitCode = result.status ?? 1;
