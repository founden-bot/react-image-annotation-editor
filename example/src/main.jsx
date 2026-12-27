import { useState } from "react";
import { createRoot } from "react-dom/client";
import { useImageAnnotation } from "react-image-annotation-editor";

function App() {
  const [picture, setPicture] = useState(null), [error, setError] = useState("");
  const { edit, editScreen, editing } = useImageAnnotation({
    output: { maxWidth: 2000 },
    // The editor waits for the upload. When it fails, it stays open with everything still there.
    onSave: async ({ file }) => {
      const response = await fetch("/api/images", { method: "POST", headers: { "content-type": file.type }, body: file });
      if (!response.ok) throw new Error(`The upload answered ${response.status}`);
      setPicture({ url: (await response.json()).url, name: file.name });
    },
  });
  const open = (work) => { setError(""); work().catch((problem) => setError(problem.message)); };

  return (
    <main>
      <h1>Attach a picture</h1>
      <p>Choose a picture, point at something, cover what is private, press Done.</p>
      <label>
        Picture{" "}
        <input type="file" accept="image/*" disabled={editing} onChange={(event) => { const file = event.target.files[0]; event.target.value = ""; if (file) open(() => edit(file)); }} />
      </label>
      <p><button disabled={editing} onClick={() => open(() => editScreen())}>Report a problem</button></p>
      {error && <p role="alert">{error}</p>}
      {picture && <img src={picture.url} alt={`The uploaded picture, ${picture.name}`} />}
    </main>
  );
}

createRoot(document.getElementById("root")).render(<App />);
