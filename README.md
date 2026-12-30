# react-image-annotation-editor

An image annotation editor for **React**. People draw arrows, boxes and text on a photo or screenshot, number the steps, crop, rotate and cover what is private. Your app gets a finished `File` back, ready to upload.

![The editor open on a screenshot: an arrow, numbered steps and a covered card number](https://raw.githubusercontent.com/founden-bot/snapapp-annotate/main/docs/editor.png)

- **A hook, a dialog and a component.** `const edited = await edit(file)` is the whole integration.
- **React 17, 18 and 19, and Next.js.** Tested on all three. The package starts with `"use client"` and can be imported from a server component.
- **A file goes in, a file comes out.** It keeps its name, a JPEG photo stays a JPEG, and the place a phone wrote into it is gone.
- **Covered is covered.** Blur, mosaic and solid covers are painted new and hold nothing of what was under them, so nobody can work a card number back out of the blur.
- **About 26 KB gzipped with the editor.** No Fabric.js, no Konva, no styled-components, no stylesheet to import, and no network requests.
- Mouse, touch, pen and keyboard, light and dark, 24 languages. TypeScript types included.

[Try it in your browser](https://snapapp.im/annotate/react) · [Open in StackBlitz](https://stackblitz.com/github/founden-bot/react-image-annotation-editor/tree/main/example) · [All options](https://snapapp.im/annotate/docs) · [License](https://snapapp.im/annotate/react#license)

## Install

```sh
npm install react-image-annotation-editor
```

## Edit a picture before it is uploaded

```tsx
import { useImageAnnotation } from "react-image-annotation-editor";

export function PhotoInput({ onPhoto }: { onPhoto: (file: File) => void }) {
  const { edit, editing } = useImageAnnotation();

  return (
    <input
      type="file"
      accept="image/*"
      disabled={editing}
      onChange={async (event) => {
        const picked = event.target.files?.[0];
        if (!picked) return;
        const edited = await edit(picked); // null when the user cancels
        if (edited) onPhoto(edited.file); // a File with the same name
      }}
    />
  );
}
```

`edit()` takes a file, a blob, a web address, a data URL, or an `<img>` or `<canvas>` on the page. It answers with `{ file, blob, width, height, state }`.

In Next.js, put `"use client"` at the top of your own file, since it has an event handler.

## Keep the editor open until the upload worked

Return a promise from `onSave` and the editor waits for it. When it fails, the editor stays open with everything still there, and Done can be pressed again.

```tsx
await edit(picked, {
  onSave: async ({ file }) => {
    const form = new FormData();
    form.append("photo", file);
    const response = await fetch("/api/photos", { method: "POST", body: form });
    if (!response.ok) throw new Error("The upload failed");
  },
});
```

## As a dialog

It is open while there is a picture.

```tsx
import { useState } from "react";
import { ImageAnnotationDialog } from "react-image-annotation-editor";

export function EditButton({ src, onSaved }: { src: string; onSaved: (file: File) => void }) {
  const [image, setImage] = useState<string | null>(null);
  return (
    <>
      <button onClick={() => setImage(src)}>Edit picture</button>
      <ImageAnnotationDialog image={image} onClose={() => setImage(null)} onSave={({ file }) => onSaved(file)} />
    </>
  );
}
```

## In the page

Give it a height; the editor fills it. The ref holds the editor.

```tsx
import { useRef } from "react";
import { ImageAnnotationEditor, type EditorHandle } from "react-image-annotation-editor";

export function Review({ src }: { src: string }) {
  const editor = useRef<EditorHandle>(null);
  return (
    <>
      <button onClick={() => editor.current?.undo()}>Undo</button>
      <ImageAnnotationEditor
        ref={editor}
        image={src}
        tools={["arrow", "box", "step", "text", "redact"]}
        style={{ height: 600 }}
        onSave={({ file, state }) => console.log(file.name, state.shapes.length)}
      />
    </>
  );
}
```

## A "Report a problem" button

`editScreen()` lets the user choose a window or tab and opens a picture of it. On a phone it asks for a photo.

```tsx
const { editScreen } = useImageAnnotation({ redactStyle: "solid" });

<button onClick={() => editScreen({ onSave: ({ file }) => sendReport(file) })}>Report a problem</button>;
```

## Change the marks later

`state` is what was drawn, as plain JSON, without the picture. Keep it beside the original, and every arrow can still be moved:

```tsx
await edit(original, { state });
```

## Coming from react-image-annotation

`react-image-annotation` had its last release in 2019 and asks for React 16. It marks regions on a picture and keeps them as data. This package draws on the picture and gives you the finished file, and it reads and writes the same regions:

```tsx
import { fromRegions, ImageAnnotationEditor, toRegions } from "react-image-annotation-editor";

// annotations: [{ geometry: { type: "RECTANGLE", x: 25, y: 31, width: 21, height: 35 }, data: { id: 1, text: "Dent" } }]
<ImageAnnotationEditor
  image={src}
  state={fromRegions(annotations, 1600, 1200)} // the picture's own size, in pixels
  style={{ height: 600 }}
  onSave={({ state }) => save(toRegions(state))}
/>;
```

Rectangles, ovals and points come back as they went in, in percent of the picture. It has no comment box beside a region: the text is written on the picture.

## Compared with the others

We installed 13 React libraries for drawing on pictures beside React 19 and tried each one: [the results, and the test to run yourself](https://github.com/founden-bot/react-image-annotation-editor/tree/main/research/react-19).

Hiding private details? Check what is left in the file. We read 40 of 40 card numbers back from under another library's blur, and 0 of 16 from under this one's: [the test](https://github.com/founden-bot/react-image-annotation-editor/tree/main/research/redact).

## Options

The hook, the dialog and the component take the same ones: `tools`, `tool`, `colors`, `cropRatio` (`"1:1"` for a profile picture), `output` (`{ type, quality, maxWidth, maxHeight }`), `redactStyle`, `language`, `strings`, `theme`, `state`, `licenseKey`. [All of them](https://snapapp.im/annotate/docs).

## License

This package is MIT. The editor it installs, `snapapp-annotate`, is free in any product, commercial ones too, with a small SnapApp mark in the corner of the editor, never on the finished picture. A [license](https://snapapp.im/annotate/react#license) takes the mark away: paid once, from $199, for all your developers and users. Give the key to `licenseKey`.

Also for [Angular](https://www.npmjs.com/package/ngx-image-markup), [React Native](https://www.npmjs.com/package/react-native-image-markup), [Vue and plain JavaScript](https://www.npmjs.com/package/snapapp-annotate).

## Agency & Creator Partner Program (30% Commission)

Building client apps, starter kits, or developer tutorials? Earn **30%** on every referred SnapApp Annotate license (**$59.70** One Product / **$149.70** Studio / **$447** Tools for Developers; 60-day cookie, instant self-serve link, monthly payout from $25) at [snapapp.im/creators](https://snapapp.im/creators?utm_source=github&utm_medium=readme&utm_campaign=framework-partner).
