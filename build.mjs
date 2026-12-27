// Builds dist/: one ES module, with React and the editor left outside it, and its types.
import { execFileSync } from "node:child_process";
import { readFileSync, rmSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { build } from "esbuild";

rmSync("dist", { recursive: true, force: true });
await build({ entryPoints: ["src/index.tsx"], outfile: "dist/index.js", bundle: true, format: "esm", target: ["es2020", "safari15"], jsx: "automatic", external: ["react", "react/jsx-runtime", "snapapp-annotate", "snapapp-annotate/react"], legalComments: "none", logLevel: "warning" });
const made = readFileSync("dist/index.js", "utf8");
if (!made.startsWith('"use client"')) throw new Error('dist/index.js has to start with "use client": Next.js reads it there');
execFileSync("npx", ["tsc", "-p", "tsconfig.json"], { stdio: "inherit" });
console.log("dist/index.js", `${(gzipSync(made).length / 1024).toFixed(1)} KB gzipped, beside snapapp-annotate`);
