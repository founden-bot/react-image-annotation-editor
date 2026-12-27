import type { AnnotationState, Shape } from "snapapp-annotate/react";

/** One marked place as data, in the form of `react-image-annotation`: x, y, width and height are percent of the picture. */
export interface Region {
  geometry: { type: "RECTANGLE" | "OVAL" | "POINT"; x: number; y: number; width?: number; height?: number };
  data: { id?: string | number; text?: string };
}

const note = ":note", round = (value: number) => Math.round(value * 1e4) / 1e4;

/** Drawings the editor opens with, from regions you already have. `width` and `height` are the picture's own, in pixels. */
export function fromRegions(regions: Region[], width: number, height: number, look: { color?: string; size?: number } = {}): AnnotationState {
  const color = look.color ?? "#e5484d", size = look.size ?? Math.max(3, Math.round(Math.max(width, height) / 300));
  const shapes = regions.flatMap(({ geometry: g, data }, index): Shape[] => {
    const id = String(data.id ?? index + 1), x = (g.x / 100) * width, y = (g.y / 100) * height, w = ((g.width ?? 0) / 100) * width, h = ((g.height ?? 0) / 100) * height, letters = size * 7;
    const mark: Shape = g.type === "POINT" ? { kind: "step", id, color, size: size * 5, x, y } : { kind: g.type === "OVAL" ? "ellipse" : "box", id, color, size, x, y, w, h, filled: false };
    return data.text ? [mark, { kind: "text", id: id + note, color, size: letters, x: g.type === "POINT" ? x + size * 7 : x, y: g.type === "POINT" ? y - letters / 2 : Math.max(0, y - letters * 1.5), text: data.text }] : [mark];
  });
  return { version: 1, width, height, crop: null, shapes };
}

/** The boxes, ellipses and numbered steps that were drawn, as data. A text made by `fromRegions` goes back with its region. */
export function toRegions(state: AnnotationState): Region[] {
  const { width, height, shapes } = state, texts = new Map(shapes.flatMap((shape) => (shape.kind === "text" ? [[shape.id, shape.text] as const] : [])));
  const across = (value: number) => round((value / width) * 100), down = (value: number) => round((value / height) * 100);
  return shapes.flatMap((shape): Region[] => {
    const text = texts.get(shape.id + note), data = text === undefined ? { id: shape.id } : { id: shape.id, text };
    if (shape.kind === "step") return [{ geometry: { type: "POINT", x: across(shape.x), y: down(shape.y) }, data }];
    if (shape.kind !== "box" && shape.kind !== "ellipse") return [];
    // A box drawn from its far corner has a width or height below zero.
    return [{ geometry: { type: shape.kind === "box" ? "RECTANGLE" : "OVAL", x: across(Math.min(shape.x, shape.x + shape.w)), y: down(Math.min(shape.y, shape.y + shape.h)), width: across(Math.abs(shape.w)), height: down(Math.abs(shape.h)) }, data }];
  });
}
