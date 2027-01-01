// Bundelt lib/*.test.mjs met esbuild (de code importeert JSON zonder import-attributen, zoals Cloudflare vereist) en draait ze.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { build } from "esbuild";

const out = ".wrangler/test";
fs.rmSync(out, { recursive: true, force: true });
const names = fs.readdirSync("lib").filter((f) => f.endsWith(".test.mjs"));
await build({ entryPoints: names.map((f) => `lib/${f}`), bundle: true, platform: "node", format: "esm", outExtension: { ".js": ".mjs" }, outdir: out, logLevel: "warning" });
process.exit(spawnSync(process.execPath, ["--test", ...names.map((f) => `${out}/${f}`)], { stdio: "inherit" }).status ?? 1);
