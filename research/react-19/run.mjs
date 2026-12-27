/** Does each library work with React 19? Installs one, opens it in Chromium, draws, renders it in Node, and measures it.
 *  npm install esbuild playwright && npx playwright install chromium && node run.mjs [library] [react=19]
 *  Every library gets a folder of its own under ./work, so none of them sees another's React. */
import { build } from "esbuild";
import { chromium } from "playwright";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { libraries } from "./libraries.mjs";

const root = new URL(".", import.meta.url).pathname;
const only = process.argv[2] && process.argv[2] !== "all" ? [process.argv[2]] : Object.keys(libraries);
const react = process.argv[3] || "19";
const picture = readFileSync(`${root}picture.png`);
const browser = await chromium.launch();
const loader = { ".js": "jsx", ".svg": "dataurl", ".png": "dataurl" };

function install(name, dir) {
  mkdirSync(dir, { recursive: true });
  writeFileSync(`${dir}/package.json`, `{"private":true,"type":"module"}`);
  const args = ["install", "--ignore-scripts", "--no-audit", "--no-fund", `react@${react}`, `react-dom@${react}`, name];
  const plain = spawnSync("npm", args, { cwd: dir, encoding: "utf8" });
  if (plain.status === 0) return "yes";
  if (!/ERESOLVE/.test(plain.stderr)) throw new Error(`npm failed for another reason:\n${plain.stderr.slice(0, 600)}`);
  execFileSync("npm", [...args, "--legacy-peer-deps"], { cwd: dir, stdio: "ignore" });
  return "refused";
}

const page = (lib, strict) => `import React, { StrictMode, useEffect, useRef, useState } from "react"; import { createRoot } from "react-dom/client"; ${lib.code}
const IMG = "/picture.png"; function App() { const [list, setList] = useState([]); const [one, setOne] = useState({}); ${lib.hook || ""} return ${lib.jsx}; }
createRoot(document.getElementById("root")).render(${strict ? "<StrictMode><App /></StrictMode>" : "<App />"});`;

const options = (dir, contents, mode) => ({ stdin: { contents, resolveDir: dir, loader: "jsx" }, bundle: true, write: false, outfile: "a.js", logLevel: "silent", loader, alias: { path: `${root}path.mjs` }, define: { "process.env.NODE_ENV": `"${mode}"`, global: "window" } });

async function draw(name, dir, strict, mode) {
  const lib = libraries[name];
  const files = (await build(options(dir, page(lib, strict), mode))).outputFiles;
  const tab = await browser.newPage({ viewport: { width: 1000, height: 720 } });
  const errors = new Set();
  tab.on("pageerror", (e) => errors.add(e.message.split("\n")[0].slice(0, 140)));
  await tab.route("https://test.local/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/") return route.fulfill({ contentType: "text/html", body: `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/a.css"><div id="root"></div><script src="/a.js"></script>` });
    if (path === "/picture.png") return route.fulfill({ contentType: "image/png", body: picture });
    const file = files.find((f) => f.path.endsWith(path));
    return file ? route.fulfill({ contentType: path.endsWith("css") ? "text/css" : "text/javascript", body: Buffer.from(file.contents) }) : route.fulfill({ status: 204, body: "" });
  });
  await tab.goto("https://test.local/");
  await tab.waitForTimeout(4000);
  await lib.tool?.(tab).catch(() => {});
  await tab.mouse.move(400, 270);
  await tab.mouse.down();
  await tab.mouse.move(480, 330, { steps: 8 });
  await tab.mouse.up();
  await tab.waitForTimeout(800);
  const shot = `${root}work/${name.replace("/", "__")}-react${react}-${mode}${strict ? "-strict" : ""}.png`;
  await tab.screenshot({ path: shot });
  const empty = await tab.evaluate(() => !document.getElementById("root").innerHTML);
  await tab.close();
  return `${empty ? "EMPTY PAGE" : "opened"}${errors.size ? `, threw: ${[...errors].join(" | ")}` : ""}`;
}

async function server(name, dir) {
  const lib = libraries[name];
  const contents = `import React, { useEffect, useRef, useState } from "react"; import { renderToString } from "react-dom/server"; ${lib.code}
const IMG = "/picture.png"; function App() { const [list, setList] = useState([]); const [one, setOne] = useState({}); ${lib.hook || ""} return ${lib.jsx}; } console.log("HTML " + renderToString(<App />).length);`;
  const out = `${dir}/server.cjs`;
  await build({ ...options(dir, contents, "production"), alias: {}, define: { "process.env.NODE_ENV": `"production"` }, write: true, outfile: out, platform: "node", format: "cjs", mainFields: ["module", "main"], external: ["canvas"], loader: { ...loader, ".css": "empty" } });
  const run = spawnSync(process.execPath, [out], { cwd: dir, encoding: "utf8", timeout: 20000 });
  return run.stdout.includes("HTML") ? "yes" : `no: ${(run.stderr.match(/^\w*Error: .*$/gm) || ["?"]).pop().slice(0, 120)}`;
}

async function size(name, dir) {
  const lib = libraries[name];
  const names = [...lib.code.matchAll(/import (?!")(.*?) from/g)].flatMap((m) => m[1].replace(/[{}]/g, "").split(",").map((s) => s.trim().split(" as ").pop()));
  const { outputFiles } = await build({ ...options(dir, `${lib.code}\nconsole.log(${names.filter(Boolean).join(", ")});`, "production"), minify: true, format: "esm", external: ["react", "react-dom", "react/jsx-runtime", "react-dom/client"] });
  return `${Math.round(outputFiles.reduce((sum, f) => sum + gzipSync(f.contents, { level: 9 }).length, 0) / 1024)} KB`;
}

for (const name of only) {
  const dir = `${root}work/${name.replace("/", "__")}-react${react}`;
  console.log(`\n${name}`);
  console.log("  npm install          ", existsSync(`${dir}/node_modules`) ? "(already here)" : install(name, dir));
  const seen = await Promise.all([draw(name, dir, true, "development"), draw(name, dir, false, "development"), draw(name, dir, true, "production")]);
  console.log("  development, strict  ", seen[0]);
  console.log("  development          ", seen[1]);
  console.log("  production build     ", seen[2]);
  console.log("  render on a server   ", await server(name, dir));
  console.log("  gzipped, without React", await size(name, dir));
}
await browser.close();
console.log("\nLook at the pictures in ./work: a page can open without an error and still show nothing.");
