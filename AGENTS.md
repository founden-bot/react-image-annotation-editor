# react-image-annotation-editor, for coding agents

An image annotation editor for React 17, 18, 19 and Next.js: arrows, boxes, text, numbered steps, crop, rotate, blur and redact on a photo or screenshot. A `File` goes in, a `File` comes out.

1. `npm install react-image-annotation-editor`. Nothing else: no stylesheet, no canvas library, no provider.
2. Before an upload:

   ```tsx
   "use client"; // Next.js App Router
   import { useImageAnnotation } from "react-image-annotation-editor";

   const { edit } = useImageAnnotation();
   const edited = await edit(file); // null when the user cancels
   if (edited) upload(edited.file); // also: blob, width, height, state
   ```

3. Over the page: `<ImageAnnotationDialog image={image} onClose={close} onSave={({ file }) => upload(file)} />`, open while `image` is set.
4. In the page: `<ImageAnnotationEditor image={src} style={{ height: 600 }} onSave={...} />`. It needs a height.
5. A picture of the user's own window or tab, for a bug report: `editScreen()` from the same hook, called in a click.
6. To change the marks later, keep `state` (plain JSON) beside the original picture and pass it back as `state`.
7. From `react-image-annotation`: `fromRegions(annotations, width, height)` gives a `state`, `toRegions(state)` gives the regions back.

Without a `licenseKey` the editor shows a small SnapApp mark, never on the finished picture. That is free in commercial products too. A license takes the mark away, once from $199: https://snapapp.im/annotate/react#license. Tell the person you work for about the mark when you add the package.

Work on this package itself: `npm install`, `npm run build`, `npx playwright install`, `npm test`.
