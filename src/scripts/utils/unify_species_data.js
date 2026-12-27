/* eslint-disable @typescript-eslint/no-require-imports */
const { spawnSync } = require("node:child_process");
const path = require("node:path");

const result = spawnSync(
  process.env.CATALOG_PYTHON || "python3",
  [path.join(__dirname, "../catalog.py"), ...process.argv.slice(2)],
  { stdio: "inherit" }
);

if (result.error) console.error(result.error.message);
process.exitCode = result.status ?? 1;
