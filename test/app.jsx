import React, { StrictMode, useRef, useState } from "react";
import { fromRegions, ImageAnnotationDialog, ImageAnnotationEditor, toRegions, useImageAnnotation } from "../dist/index.js";
import { mount } from "./mount.js";

window.kit = { fromRegions, toRegions }; window.said = []; window.kept = {};
const say = (name, value) => { window.said.push(name); window.kept[name] = value; };
const params = new URLSearchParams(location.search), licenseKey = params.get("key") || undefined;

function App() {
  const { edit, editing } = useImageAnnotation({ licenseKey, tool: "arrow" }), [picked, setPicked] = useState(null), [inline, setInline] = useState(null), handle = useRef(null), tries = useRef(0);
  return <>
    <input id="hook" type="file" onChange={async (event) => { const file = event.target.files[0]; try { const done = await edit(file); say(done ? "edited" : "cancelled", done); } catch (error) { say("refused", error.message); } }} />
    <input id="dialog" type="file" onChange={(event) => setPicked(event.target.files[0])} />
    <button id="inline" onClick={() => setInline("/photo.png")}>inline</button>
    <button id="undo" onClick={() => handle.current.undo()}>undo</button>
    <button id="read" onClick={async () => { const blob = await handle.current.toBlob({ type: "image/webp" }); say("read", { type: blob.type, shapes: handle.current.getState().shapes.length }); }}>read</button>
    <output id="editing">{String(editing)}</output>
    <ImageAnnotationDialog image={picked} label="Edit photo" licenseKey={licenseKey} tool="arrow" onClose={() => { say("closed"); setPicked(null); }}
      onSave={async (image) => { tries.current += 1; if (tries.current === 1) { await new Promise((yes) => setTimeout(yes, 50)); throw new Error("offline"); } say("uploaded", image); }} />
    {inline && <ImageAnnotationEditor ref={handle} image={inline} tool="arrow" style={{ height: 500 }} onSave={(image) => say("inline", image)} />}
  </>;
}
mount(<StrictMode><App /></StrictMode>, document.querySelector("#root"));
window.reactVersion = React.version;
