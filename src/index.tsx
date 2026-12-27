"use client";
import { forwardRef, useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import type { Annotator as Editor } from "snapapp-annotate";
import { annotate, annotateScreen, Annotator, type AnnotateResult, type AnnotatorOptions, type AnnotatorProps, type ImageSource } from "snapapp-annotate/react";

export type { AnnotationState, AnnotatorOptions, ExportOptions, ImageSource, RedactStyle, Shape, Strings, Tool } from "snapapp-annotate/react";
export { fromRegions, toRegions, type Region } from "./regions";

/** The finished picture. `file` is ready to upload: it keeps the name of the file that was opened. */
export interface EditedImage extends AnnotateResult { file: File }

/** What every way of opening the editor takes: all options of the editor, with `onSave` given the finished file. */
export interface ImageAnnotationOptions extends Omit<AnnotatorOptions, "onSave"> {
  /** Return a promise, such as the upload, and the editor waits for it. When it fails, the editor stays open with everything still there. */
  onSave?: (image: EditedImage) => unknown;
}

type Kind = "image/png" | "image/jpeg" | "image/webp";
const endings: Record<Kind, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };

/** A photo stays a JPEG and a WebP stays a WebP, so an edited photo does not come back many times its size. The rest is a PNG. */
const outputFor = (image: ImageSource | null | undefined, output: AnnotatorOptions["output"]): AnnotatorOptions["output"] => {
  if (output?.type || !(image instanceof Blob)) return output;
  const type: Kind = image.type === "image/jpeg" || image.type === "image/webp" ? image.type : "image/png";
  return type === "image/png" ? { ...output, type } : { quality: 0.92, ...output, type };
};

const finished = (result: AnnotateResult, image: ImageSource | null | undefined): EditedImage => {
  const name = typeof File !== "undefined" && image instanceof File ? image.name : "image", ending = endings[result.blob.type as Kind] ?? "png";
  const kept = /\.(jpe?g|png|webp)$/i.exec(name)?.[1]?.toLowerCase().replace("jpeg", "jpg") === ending ? name : `${name.replace(/\.[a-z0-9]{1,5}$/i, "") || "image"}.${ending}`;
  return { ...result, file: new File([result.blob], kept, { type: result.blob.type, lastModified: Date.now() }) };
};

const prepared = (image: ImageSource | null | undefined, { onSave, output, ...options }: ImageAnnotationOptions): AnnotatorOptions => ({
  ...options, output: outputFor(image, output), ...(onSave && { onSave: (result: AnnotateResult) => onSave(finished(result, image)) }),
});

/**
 * Opens the editor over the page from any handler, and answers with the finished picture, or null when the user cancels.
 *
 *     const { edit } = useImageAnnotation();
 *     const edited = await edit(file);
 *     if (edited) upload(edited.file);
 */
export function useImageAnnotation(defaults: ImageAnnotationOptions = {}) {
  const latest = useRef(defaults), [editing, setEditing] = useState(false);
  latest.current = defaults;
  const run = useCallback(async (image: ImageSource | null, options: ImageAnnotationOptions | undefined): Promise<EditedImage | null> => {
    setEditing(true);
    try {
      const all = prepared(image, { ...latest.current, ...options }), result = await (image ? annotate(image, all) : annotateScreen(all));
      return result && finished(result, image);
    } finally { setEditing(false); }
  }, []);
  return {
    /** Opens a file, blob, address, data URL, `<img>` or `<canvas>`. Rejects when the picture cannot be opened. */
    edit: useCallback((image: ImageSource, options?: ImageAnnotationOptions) => run(image, options), [run]),
    /** Lets the user choose a window or tab and opens a picture of it. On a phone it asks for a photo. Call it from a click. */
    editScreen: useCallback((options?: ImageAnnotationOptions) => run(null, options), [run]),
    /** True while the editor is open. */
    editing,
  };
}

export interface ImageAnnotationEditorProps extends Omit<AnnotatorProps, "onSave"> { onSave?: ImageAnnotationOptions["onSave"] }
/** The editor itself, which the ref of `ImageAnnotationEditor` holds: `ref.current.toBlob()`, `.getState()`, `.undo()`. */
export type EditorHandle = Editor;

/** The editor as a part of your page. Give it a height, in `style` or `className`. */
export const ImageAnnotationEditor = forwardRef<EditorHandle | null, ImageAnnotationEditorProps>(function ImageAnnotationEditor({ image, className, style, ...options }, ref) {
  return <Annotator ref={ref} image={image} className={className} style={style} {...prepared(image, options)} />;
});

export interface ImageAnnotationDialogProps extends ImageAnnotationOptions {
  /** The picture to edit. The dialog is open while there is one. */
  image: ImageSource | null | undefined;
  /** Take the picture away here: called after the picture was saved, and when the user cancels. */
  onClose: () => void;
  /** What a screen reader calls the dialog. */
  label?: string;
}

const cover: CSSProperties = { width: "100vw", maxWidth: "none", height: "100dvh", maxHeight: "none", margin: 0, padding: 0, border: 0, background: "none", overflow: "hidden" };

/** The editor over the page, open while `image` is set. */
export function ImageAnnotationDialog({ image, onClose, onSave, onCancel, onChange, label = "Edit image", ...options }: ImageAnnotationDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null), drawn = useRef(false), open = !!image;
  useEffect(() => {
    const element = dialog.current, page = document.documentElement;
    if (!open || !element) return;
    const before = document.activeElement as HTMLElement | null, overflow = page.style.overflow;
    drawn.current = false;
    element.showModal();
    page.style.overflow = "hidden";
    return () => { element.close(); page.style.overflow = overflow; before?.focus?.({ preventScroll: true }); };
  }, [open]);
  if (!image) return null;
  const leave = () => { onCancel?.(); onClose(); };
  return (
    // Escape closes an untouched picture. Once something is drawn only the button does, so no work is lost to one key.
    <dialog ref={dialog} aria-label={label} style={cover} onCancel={(event) => { event.preventDefault(); if (!drawn.current) leave(); }}>
      <ImageAnnotationEditor {...options} image={image} style={{ height: "100%" }} onCancel={leave}
        onChange={(state) => { drawn.current = state.shapes.length > 0 || !!state.crop; onChange?.(state); }}
        onSave={async (edited) => { await onSave?.(edited); onClose(); }} />
    </dialog>
  );
}
