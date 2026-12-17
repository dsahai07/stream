// Prefer the bundled development runtime; fall back to the deployment runtime.
// Pin PATH too so subprocesses use the same runtime on Windows.
import { existsSync } from "node:fs";
import { dirname, resolve, delimiter } from "node:path";
import { spawn } from "node:child_process";
const local = resolve(
  "node_modules/node/bin",
  process.platform === "win32" ? "node.exe" : "node",
);
const runtime = existsSync(local) ? local : process.execPath;
const child = spawn(
  runtime,
  [resolve("node_modules/next/dist/bin/next"), ...process.argv.slice(2)],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      PATH: dirname(runtime) + delimiter + process.env.PATH,
    },
  },
);
child.on("error", (error) => {
  console.error(error.message);
  process.exitCode = 1;
});
child.on("exit", (code) => {
  process.exitCode = code ?? 1;
});
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => child.kill(signal));
