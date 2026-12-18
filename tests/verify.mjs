import { spawn } from "node:child_process";
import { once } from "node:events";
import { cpSync, mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const env = process.env;
env.NEXT_TELEMETRY_DISABLED = "1";
for (const name of Object.keys(env)) {
  if (/^(NEXT_PUBLIC_|SUPABASE_|SEPAY_|GEMINI_)/i.test(name)) delete env[name];
}
env.NEXT_PUBLIC_SUPABASE_URL = "https://test.supabase.co";
env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "local-tests-only";

async function run(label, args, cwd = work) {
  console.log("\n" + label);
  const child = spawn(process.execPath, args, { cwd, env, stdio: "inherit" });
  const [code, signal] = await once(child, "exit");
  if (code !== 0) throw new Error(label + " failed (" + (signal || code) + ")");
}

async function checkBrowser() {
  // Bind directly to an OS-assigned loopback port, even if dev is running.
  const next = (await import("next")).default;
  const app = next({ dev: false, dir: work, hostname: "127.0.0.1" });
  const server = createServer(app.getRequestHandler());
  try {
    await app.prepare();
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    env.TATANGO_TEST_PORT = String(server.address().port);
    await run("4/4  Chrome", ["tests/browser.mjs"], root);
  } finally {
    server.close();
    server.closeAllConnections();
    await app.close();
  }
}

const work = mkdtempSync(join(root, ".verify-"));
try {
  // Keep .env.local, production build output and the dev cache out of this run.
  for (const file of [
    "src",
    "public",
    "package.json",
    "tsconfig.json",
    "next.config.ts",
    "postcss.config.mjs",
    "tailwind.config.ts",
  ]) {
    cpSync(join(root, file), join(work, file), { recursive: true });
  }
  await run("1/4  TypeScript", [
    join(root, "node_modules/typescript/bin/tsc"),
    "--noEmit",
  ]);
  await run(
    "2/4  PGlite",
    ["--experimental-strip-types", "tests/studio.mjs"],
    root,
  );
  await run("3/4  Next.js", [
    join(root, "node_modules/next/dist/bin/next"),
    "build",
  ]);
  await checkBrowser();
  console.log("\nPASS: all four local checks completed.");
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  rmSync(work, { recursive: true, force: true, maxRetries: 3 });
}
