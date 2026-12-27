// The package in a real React page, pressed through: node test/run.mjs [chromium|firefox|webkit ...]. REACT=<folder with another react and react-dom> tests that version.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import * as playwright from "playwright";

const here = join(dirname(fileURLToPath(import.meta.url)), ".."), react = resolve(process.env.REACT || here), of = (name) => join(react, "node_modules", name);
const { createRequire } = await import("node:module"), require = createRequire(join(react, "package.json")), version = require("react").version, old = version.startsWith("17");

// A server renders the page first: nothing of the package may ask for a browser then.
if (react === here) {
  const { renderToString } = require("react-dom/server"), { createElement } = require("react"), kit = await import(join(here, "dist/index.js"));
  const Page = () => { const { editing } = kit.useImageAnnotation(); return createElement("div", null, String(editing), createElement(kit.ImageAnnotationEditor, { style: { height: 500 } }), createElement(kit.ImageAnnotationDialog, { image: null, onClose() {} })); };
  assert.match(renderToString(createElement(Page)), /^<div>false<div style="height:500px"><\/div><\/div>$/); console.log("  ok   renders on a server");
}

const mount = old
  ? `import { render } from "react-dom"; export const mount = (what, where) => render(what, where);`
  : `import { createRoot } from "react-dom/client"; export const mount = (what, where) => createRoot(where).render(what);`;
const script = (await build({ entryPoints: [join(here, "test/app.jsx")], bundle: true, format: "esm", write: false, jsx: "automatic", define: { "process.env.NODE_ENV": '"development"' }, logLevel: "error",
  plugins: [{ name: "react", setup(b) {
    b.onResolve({ filter: /^\.\/mount\.js$/ }, () => ({ path: "mount", namespace: "mount" })); b.onLoad({ filter: /.*/, namespace: "mount" }, () => ({ contents: mount, resolveDir: react }));
    b.onResolve({ filter: /^react(-dom)?(\/.*)?$/ }, ({ path }) => ({ path: require.resolve(path) }));
  } }] })).outputFiles[0].text;
const server = createServer((request, response) => {
  const path = request.url.split("?")[0];
  if (path === "/app.js") return response.writeHead(200, { "content-type": "text/javascript" }).end(script);
  if (path === "/photo.png") return response.writeHead(200, { "content-type": "image/svg+xml" }).end('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><rect width="800" height="600" fill="#eee"/></svg>');
  response.writeHead(path === "/" ? 200 : 404, { "content-type": "text/html" }).end(path === "/" ? '<!doctype html><title>t</title><link rel="icon" href="data:,"><div id="root"></div><script type="module" src="/app.js"></script>' : "");
}).listen(0); const address = `http://localhost:${server.address().port}/`;

const wanted = process.argv.slice(2); let failed = 0;
async function engine(name) {
  const browser = await playwright[name].launch(), lines = [];
  const test = async (title, work, query = "", again = false) => {
    const page = await browser.newPage({ viewport: { width: 1100, height: 900 } }), wrong = []; page.setDefaultTimeout(8000);
    page.on("pageerror", (error) => wrong.push(String(error))); page.on("console", (message) => { if (message.type() === "error") wrong.push(message.text()); });
    /** A JPEG with a camera's place in it, as a phone makes one. */
    const photo = async (label = "IMG_2041.JPG") => {
      const made = Buffer.from(await page.evaluate(async () => { const c = document.createElement("canvas"); c.width = 900; c.height = 600; const x = c.getContext("2d"); x.fillStyle = "#7aa5d8"; x.fillRect(0, 0, 900, 600); const b = await new Promise((yes) => c.toBlob(yes, "image/jpeg", 0.95)); return [...new Uint8Array(await b.arrayBuffer())]; }));
      const note = Buffer.from("Exif\0\0GPS 52.3702 4.8952 end"), part = Buffer.alloc(4); part.writeUInt16BE(0xffe1); part.writeUInt16BE(note.length + 2, 2);
      return { name: label, mimeType: "image/jpeg", buffer: Buffer.concat([made.subarray(0, 2), part, note, made.subarray(2)]) };
    };
    const arrow = async (within, from = [0.35, 0.4], to = [0.6, 0.6]) => { const canvas = within.locator("canvas").first(); await canvas.waitFor(); await page.waitForTimeout(350); const b = await canvas.boundingBox(), at = ([x, y]) => [b.x + b.width * x, b.y + b.height * y]; await page.mouse.move(...at(from)); await page.mouse.down(); await page.mouse.move(...at(to), { steps: 6 }); await page.mouse.up(); };
    const said = (word) => page.waitForFunction((w) => window.said.includes(w), word), kept = (word) => page.evaluate(async (w) => { const k = window.kept[w]; const bytes = k?.file && new Uint8Array(await k.file.arrayBuffer()); return k && { ...k, blob: null, name: k.file?.name, kind: k.file?.type, isFile: k.file instanceof File, bytes: bytes?.length, place: bytes && new TextDecoder("latin1").decode(bytes).includes("GPS 52"), shapes: k.state?.shapes?.length ?? k.shapes }; }, word);
    try {
      await page.goto(address + query); await page.waitForFunction(() => window.reactVersion);
      await work({ page, photo, arrow, said, kept, over: page.getByRole("dialog") });
      assert.deepEqual(wrong, [], "the page reported an error"); lines.push(`  ok   ${title}${again ? " (second try)" : ""}`);
    } catch (error) {
      // A page that stops answering: is our code stuck, does the editor move, or does a busy machine no longer draw? The answer goes beside the failure.
      const within = (work, ms, late) => Promise.race([work.catch((e) => String(e.message).slice(0, 80)), new Promise((yes) => setTimeout(() => yes(late), ms))]);
      const code = await within(page.evaluate(() => "code runs"), 3000, "code stuck"), frames = await within(page.evaluate(() => new Promise((yes) => {
        const every = (root) => [...root.querySelectorAll("*")].flatMap((e) => [e, ...(e.shadowRoot ? every(e.shadowRoot) : [])]), places = new Set(); let n = 0;
        const next = () => { n += 1; places.add(every(document).filter((e) => /^(BUTTON|CANVAS)$/.test(e.tagName)).map((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }).join()); requestAnimationFrame(next); };
        requestAnimationFrame(next); setTimeout(() => yes(`${n} frames in a second, ${places.size > 1 ? "the editor MOVES" : "nothing moves"}`), 1000);
      })), 4000, "no frames");
      const what = `${title}\n       ${String(error.message ?? error).split("\n").slice(0, 7).join("\n       ")} ${wrong.slice(0, 2).join(" | ")} (${code}, ${frames})`;
      // On GitHub's machines WebKit now and then draws nothing for seconds: 3 pages in 9 runs, then none in more than 200. Such a page gets one more try, and says so.
      if (!again && code === "code runs" && /nothing moves|no frames/.test(frames) && /Timeout/.test(error.message)) { lines.push(`  STOPPED ONCE ${what}`); await page.close(); return test(title, work, query, true); }
      failed += 1; lines.push(`  FAIL ${what}`);
    }
    await page.close();
  };
  await Promise.all([
    test("the hook answers with a JPEG file of the same name, without the photo's place", async ({ page, photo, arrow, said, kept, over }) => {
      await page.setInputFiles("#hook", await photo()); await arrow(over); assert.equal(await page.textContent("#editing"), "true"); await over.getByRole("button", { name: "Done" }).click(); await said("edited");
      const got = await kept("edited"); assert.deepEqual([got.name, got.kind, got.isFile, got.width, got.height, got.shapes, got.place], ["IMG_2041.JPG", "image/jpeg", true, 900, 600, 1, false]); assert.equal(await page.textContent("#editing"), "false");
    }),
    test("a picture of another kind comes back as a PNG with the right ending", async ({ page, arrow, said, kept, over }) => {
      await page.setInputFiles("#hook", { name: "plan.v2.svg", mimeType: "image/svg+xml", buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480"><rect width="640" height="480" fill="#fff"/></svg>') });
      await arrow(over); await over.getByRole("button", { name: "Done" }).click(); await said("edited"); const got = await kept("edited"); assert.deepEqual([got.name, got.kind], ["plan.v2.png", "image/png"]);
    }),
    test("Cancel answers with nothing", async ({ page, photo, said, over }) => { await page.setInputFiles("#hook", await photo()); await over.locator("canvas").first().waitFor(); await over.getByRole("button", { name: "Cancel" }).click(); await said("cancelled"); assert.equal(await over.count(), 0); }),
    test("one dialog in strict mode; a failed upload keeps it open, the next one closes it", async ({ page, photo, arrow, said, kept, over }) => {
      await page.setInputFiles("#dialog", await photo("roof.jpeg")); await arrow(over); assert.equal(await over.count(), 1); assert.equal(await page.evaluate(() => document.documentElement.style.overflow), "hidden");
      await page.keyboard.press("Escape"); await page.waitForTimeout(150); assert.equal(await over.count(), 1, "Escape closed a picture with a drawing on it");
      const done = over.getByRole("button", { name: "Done" }); await done.click(); await page.waitForTimeout(500); assert.equal(await over.count(), 1); assert.equal((await page.evaluate(() => window.said)).length, 0);
      await done.click(); await said("closed"); const got = await kept("uploaded"); assert.deepEqual([got.name, got.kind, got.shapes], ["roof.jpeg", "image/jpeg", 1]); await page.waitForFunction(() => !document.querySelector("dialog")); assert.equal(await page.evaluate(() => document.documentElement.style.overflow), "");
    }),
    test("Escape closes an untouched picture, and the same picture opens again", async ({ page, photo, said, over }) => {
      const file = await photo(); await page.setInputFiles("#dialog", file); await over.locator("canvas").first().waitFor(); await page.waitForTimeout(300); await page.keyboard.press("Escape"); await said("closed"); await page.waitForFunction(() => !document.querySelector("dialog"));
      await page.setInputFiles("#dialog", []); await page.setInputFiles("#dialog", file); await over.locator("canvas").first().waitFor();
    }),
    test("the editor in the page: drawn, undone by the ref, read and saved", async ({ page, arrow, said, kept }) => {
      await page.click("#inline"); const box = page.locator("#root"); await arrow(box); await arrow(box, [0.3, 0.7], [0.6, 0.75]); await page.click("#undo"); await page.click("#read"); await said("read");
      const read = await kept("read"); assert.equal(read.shapes, 1); if (name !== "webkit") assert.equal(read.type, "image/webp"); await box.getByRole("button", { name: "Done" }).click(); await said("inline"); const got = await kept("inline"); assert.deepEqual([got.name, got.width, got.shapes], ["image.png", 800, 1]);
    }),
    test("regions of react-image-annotation open as drawings and come back the same", async ({ page }) => {
      const [out, state] = await page.evaluate(() => { const r = [{ geometry: { type: "RECTANGLE", x: 25, y: 31, width: 21, height: 35 }, data: { id: "a", text: "Dent" } }, { geometry: { type: "OVAL", x: 53, y: 33, width: 9, height: 12 }, data: { id: "b" } }, { geometry: { type: "POINT", x: 70.5, y: 80 }, data: { id: "c", text: "Leak" } }]; const s = window.kit.fromRegions(r, 800, 600); return [window.kit.toRegions(s), s]; });
      assert.deepEqual(out, [{ geometry: { type: "RECTANGLE", x: 25, y: 31, width: 21, height: 35 }, data: { id: "a", text: "Dent" } }, { geometry: { type: "OVAL", x: 53, y: 33, width: 9, height: 12 }, data: { id: "b" } }, { geometry: { type: "POINT", x: 70.5, y: 80 }, data: { id: "c", text: "Leak" } }]); assert.equal(state.shapes.length, 5);
    }),
    test("without a key the mark is there, a made-up key changes nothing", async ({ page, over, photo }) => {
      await page.setInputFiles("#hook", await photo()); await over.locator("canvas").first().waitFor(); await page.waitForTimeout(300); assert.equal(await over.locator("a.mark").count(), 1);
    }, `?key=SA1.${Buffer.from(JSON.stringify({ id: "x", plan: "studio", at: "2026-12-24" })).toString("base64url")}.${Buffer.alloc(64, 7).toString("base64url")}`),
    ...(process.env.LICENSE_KEY ? [test("a license takes the mark away", async ({ page, over, photo }) => { await page.setInputFiles("#hook", await photo()); await over.locator("canvas").first().waitFor(); await page.waitForTimeout(300); assert.equal(await over.locator("a.mark").count(), 0); }, `?key=${process.env.LICENSE_KEY}`)] : []),
  ]);
  await browser.close(); console.log(`${name}, React ${version}\n${lines.join("\n")}`);
}
await Promise.all(["chromium", "firefox", "webkit"].filter((name) => !wanted.length || wanted.includes(name)).map(engine));
server.close(); console.log(failed ? `${failed} failed` : "all passed"); process.exitCode = failed ? 1 : 0;
