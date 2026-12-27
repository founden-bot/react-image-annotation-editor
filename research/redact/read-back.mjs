// Can a number hidden with the Redact tool of fabri-pix be read back from the file it saves?
// npm install --no-save esbuild playwright react react-dom fabri-pix && npx playwright install chromium
// node read-back.mjs [numbers] [picture width] [hand]
//
// Random 16-digit numbers are drawn on a white picture, hidden with the real editor and exported by it. Then every digit is
// drawn, blurred by 5 pixels the way the editor does it, and compared with the exported picture. The reader is taken to
// know the font and its size (the rest of a screenshot shows both) and to find the place within 3 pixels each way.
// "hand" presses Redact and drags the mouse over the number; without it the same tool is called through `addShape`.
import { build } from "esbuild";
import { chromium } from "playwright";
import { writeFileSync } from "node:fs";
const dir = new URL(".", import.meta.url).pathname, count = Number(process.argv[2]) || 20, width = Number(process.argv[3]) || 1000, byHand = process.argv[4] === "hand";
const code = `import React, { createRef } from "react"; import { createRoot } from "react-dom/client"; import { ImageEditor } from "fabri-pix"; import "fabri-pix/dist/fabri-pix.css";
const root = createRoot(document.getElementById("root")); let n = 0;
window.open_ = (src) => { const ref = createRef(); root.render(<div style={{ height: 700 }}><ImageEditor key={++n} ref={ref} src={src} /></div>); return new Promise((ok) => { const t = setInterval(() => { const c = ref.current; if (c && c.getState().ready && c.canvas?.backgroundImage) { clearInterval(t); window.editor = c; setTimeout(ok, 60); } }, 20); }); };`;
const files = (await build({ stdin: { contents: code, resolveDir: dir, loader: "jsx" }, bundle: true, write: false, outfile: "a.js", define: { "process.env.NODE_ENV": '"production"' }, loader: { ".svg": "dataurl" } })).outputFiles;
const browser = await chromium.launch(), tab = await browser.newPage({ viewport: { width: 1200, height: 760 } });
await tab.route("https://test.local/**", (r) => { const p = new URL(r.request().url()).pathname; if (p === "/") return r.fulfill({ contentType: "text/html", body: `<!doctype html><meta charset=utf-8><link rel=stylesheet href=/a.css><div id=root></div><script src=/a.js></script>` }); const f = files.find((x) => x.path.endsWith(p)); return f ? r.fulfill({ contentType: p.endsWith("css") ? "text/css" : "text/javascript", body: Buffer.from(f.contents) }) : r.fulfill({ status: 204, body: "" }); });
await tab.goto("https://test.local/");
const started = Date.now();
await tab.evaluate(async ({ width }) => {
  const S = width / 1000; // the picture's pixels per pixel of the editor's own 1000 x 508 sheet
  const BOX = { x: 300 * S, y: 220 * S, w: 440, h: 80 }, FONT = "500 30px Arial, Helvetica, sans-serif", X = 24, Y = 50;
  const w = Math.round(BOX.w / S), h = Math.round(BOX.h / S);
  const make = (a, b) => { const c = document.createElement("canvas"); c.width = a; c.height = b; return c; };
  const grid = (d) => d.replace(/(\d{4})(?=\d)/g, "$1 ");
  const area = make(BOX.w, BOX.h), a = area.getContext("2d", { willReadFrequently: true }), small = make(w, h), s = small.getContext("2d", { willReadFrequently: true }), blurred = make(w, h), b = blurred.getContext("2d", { willReadFrequently: true });
  const write = (c, words, dx, dy) => { c.fillStyle = "#1c2733"; c.font = FONT; c.fillText(words, X + dx, Y + dy); };
  window.T = { S, BOX, w, h,
    async cover(secret, dx, dy, hand) {
      const pic = make(1000 * S, 508 * S), c = pic.getContext("2d"); c.fillStyle = "#fff"; c.fillRect(0, 0, pic.width, pic.height); c.save(); c.translate(BOX.x, BOX.y); write(c, grid(secret), dx, dy); c.restore();
      await window.open_(pic.toDataURL()); T.before = pic.toDataURL();
      if (!hand) await window.editor.addShape("blur", { left: BOX.x / S, top: BOX.y / S, width: w, height: h });
    },
    async taken() {
      await new Promise((ok) => setTimeout(ok, 120));
      const blob = await window.editor.exportImage(), pic = await createImageBitmap(blob); T.size = [pic.width, pic.height]; T.after = await new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(blob); });
      const c = make(w, h).getContext("2d"); c.drawImage(pic, BOX.x, BOX.y, BOX.w, BOX.h, 0, 0, w, h); return c.getImageData(0, 0, w, h).data;
    },
    read(seen) {
      const edge = 11, step = 2;
      const pixels = (words, dx, dy) => { a.fillStyle = "#fff"; a.fillRect(0, 0, BOX.w, BOX.h); write(a, words, dx, dy); s.setTransform(1 / S, 0, 0, 1 / S, 0, 0); s.drawImage(area, 0, 0); b.clearRect(0, 0, w, h); b.filter = "blur(5px)"; b.drawImage(small, 0, 0); return b.getImageData(0, 0, w, h).data; };
      const error = (words, dx, dy, until) => { const mine = pixels(words, dx, dy); let sum = 0; for (let y = edge; y < h - edge; y += step) for (let x = edge; x < Math.min(w - edge, until); x += step) { const d = seen[(y * w + x) * 4] - mine[(y * w + x) * 4]; sum += d * d; } return sum; };
      const run = (dx, dy, places, keep) => { let best = [{ d: "", e: 0 }]; for (let p = 0; p < places; p += 1) { const tried = []; for (const { d } of best) for (let n = 0; n < 10; n += 1) { const words = grid(d + n); a.font = FONT; tried.push({ d: d + n, e: error(words, dx, dy, p === 15 ? w : (X + dx + a.measureText(words).width) / S - 7) }); } best = tried.sort((x, y) => x.e - y.e).slice(0, keep); } return best[0]; };
      const settle = (dx, dy, begun) => { let best = { d: begun, e: error(grid(begun), dx, dy, w) }; for (let better = true; better;) { better = false; for (let p = 0; p < 15; p += 1) for (let n = 0; n < 100; n += 1) { const d = best.d.slice(0, p) + String(n).padStart(2, "0") + best.d.slice(p + 2), e = error(grid(d), dx, dy, w); if (e < best.e) { best = { d, e }; better = true; } } } return best; };
      const at = []; for (let x = -3; x <= 3; x += 1) for (let y = -3; y <= 3; y += 1) at.push({ x, y, e: run(x, y, 3, 4).e });
      return at.sort((p, q) => p.e - q.e).slice(0, 3).map(({ x, y }) => settle(x, y, run(x, y, 16, 16).d)).sort((p, q) => p.e - q.e)[0];
    } };
}, { width });
let whole = 0, right = 0;
for (let n = 0; n < count; n += 1) {
  const secret = Array.from(crypto.getRandomValues(new Uint32Array(16)), (x) => x % 10).join(""), [dx, dy] = Array.from(crypto.getRandomValues(new Uint8Array(2)), (x) => (x % 7) - 3);
  await tab.evaluate(([secret, dx, dy, hand]) => window.T.cover(secret, dx, dy, hand), [secret, dx, dy, byHand]);
  if (byHand) { // the way a person does it: press Redact, drag over the number
    await tab.getByText(/^(Redact|Blur)$/).first().click();
    const at = await tab.evaluate(() => { const c = window.editor.canvas, r = c.upperCanvasEl.getBoundingClientRect(), v = c.viewportTransform; const p = (x, y) => [r.left + x * v[0] + v[4], r.top + y * v[3] + v[5]]; return [p(300, 220), p(300 + T.w, 220 + T.h)]; });
    await tab.mouse.move(...at[0]); await tab.mouse.down(); await tab.mouse.move(...at[1], { steps: 8 }); await tab.mouse.up();
  }
  const found = await tab.evaluate(async () => window.T.read(await window.T.taken()));
  if (found.d === secret) whole += 1; right += [...found.d].filter((d, i) => d === secret[i]).length;
  if (n === 0) { const [before, after, size] = await tab.evaluate(() => [T.before, T.after, T.size]); writeFileSync(`${dir}before-${width}${byHand ? "-hand" : ""}.png`, Buffer.from(before.split(",")[1], "base64")); writeFileSync(`${dir}after-${width}${byHand ? "-hand" : ""}.png`, Buffer.from(after.split(",")[1], "base64")); console.log("exported", size, "first:", secret, "read", found.d, Math.round(found.e)); }
}
console.log(`${width} px wide${byHand ? ", tool used by mouse" : ""}: ${whole} of ${count} numbers read back whole, ${Math.round((right / count / 16) * 100)}% of the digits; ${Math.round((Date.now() - started) / 1000)} s`);
await browser.close();
