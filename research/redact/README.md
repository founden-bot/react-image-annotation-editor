# What is left under Redact

December 27, 2026, Chromium. People open an annotation editor to hide something before they send a picture. Two of the [13 React libraries we tried](../react-19) can blur a part of a picture: `fabri-pix` and ours. This checks whether the hidden text is really gone from the saved file.

| Editor and cover | Picture | Whole 16-digit numbers read back | Digits right |
| --- | --- | --- | --- |
| fabri-pix 3.2.4, Redact | 1,000 pixels wide | **40 of 40** | 100% |
| fabri-pix 3.2.4, Redact | 2,000 pixels wide | **24 of 30** | 95% |
| react-image-annotation-editor 1.0.0 (ours), Mosaic | 400 pixels wide | 0 of 10 | 9% |
| react-image-annotation-editor 1.0.0 (ours), Blur | 400 pixels wide | 0 of 6 | 16% |

A guess gets 10% of the digits right. 10 of the 40 were hidden with the mouse, the rest through `addShape("blur")`, which runs the same code.

`fabri-pix` blurs a copy of the hidden part by 5 pixels, on a picture it has first fitted into 1,000 by 508 pixels. That blur is worked out from the text, so the text can be worked out from the blur. Ours paints new shades that are not made from what is under them.

A solid box is always safe. In `fabri-pix`:

```tsx
<ImageEditor
  src={url}
  tools={["rectangle", "arrow", "text", "steps", "draw", "crop"]} // without "redact"
  defaults={{ rectangle: { fill: "#000000", stroke: "#000000", strokeWidth: 0 } }}
/>
```

## Run it yourself

```sh
npm install --no-save esbuild playwright react react-dom fabri-pix
npx playwright install chromium
node read-back.mjs 10 1000        # 10 numbers on a picture 1,000 pixels wide
node read-back.mjs 10 2000        # and 2,000
node read-back.mjs 10 1000 hand   # with the mouse
```

It saves the first picture before and after, so you can look for yourself. The test of our own covers is in the [editor's repository](https://github.com/founden-bot/snapapp-annotate/blob/main/research/read-back.mjs); it takes longer, because nothing ever fits.

A result is wrong, or a new version of `fabri-pix` changes this? Open an issue.
