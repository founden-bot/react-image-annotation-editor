# 13 React image annotation libraries with React 19

December 27, 2026, React 19.3.1, Chromium. Each library alone in an empty project, with an example built from its own README. The full story, with the cause of each failure and the fix: https://snapapp.im/blog/react-image-annotation-libraries

| Library | `npm install` | Development, Strict Mode | Development | Production build | Server render | Gzipped |
| --- | --- | --- | --- | --- | --- | --- |
| react-image-annotation-editor 1.0.0 (ours) | yes | draws | draws | draws | yes | 25 KB |
| fabri-pix 3.2.4 | yes | draws | draws | draws | yes | 208 KB |
| react-filerobot-image-editor 5.0.0-beta.159 | yes | **the picture vanishes after the first shape** | draws | draws | no: needs `canvas` | 283 KB |
| @toast-ui/react-image-editor 3.15.2 | refused | draws, throws once | draws | draws | no: `self is not defined` | 214 KB |
| @markerjs/markerjs3 3.10.0 | yes | draws | draws | draws | no: `HTMLElement is not defined` | 22 KB |
| react-sketch-canvas 8.0.0 | yes | draws | draws | draws | yes | 8 KB |
| @annotorious/react 3.10.1 | yes | draws | draws | draws | yes | 34 KB |
| react-image-label 3.1.1 | yes | draws | draws | draws | yes | 11 KB |
| react-mark-image 0.2.3 | yes | draws | draws | draws | yes | 17 KB |
| react-picture-annotation 1.2.0 | yes | draws | draws | draws | yes | 6 KB |
| react-image-annotation 0.9.10 | refused | draws, with warnings | draws, with warnings | draws | yes | 22 KB |
| react-image-annotate 1.8.0 | refused | **stops: `ImmutableError`** | **stops** | draws | no: `document is not defined` | 535 KB |
| react-region-select 2.3.0 | refused | **stops: string refs** | **stops** | **stops** | yes | 4 KB |

"Refused" is npm's `ERESOLVE`: the library asks for an older React. It was then installed with `--legacy-peer-deps`. Gzipped is what the library adds to an app that already has React and React DOM, stylesheet included.

## Run it yourself

```sh
npm install --no-save esbuild playwright
npx playwright install chromium
node run.mjs all                      # every library with React 19
node run.mjs react-region-select 18   # one library with another React: the control
```

It installs each library into its own folder under `work` with `--ignore-scripts`, and saves a picture of every run there. Look at the pictures: a page can open without an error and still show nothing, which is how the Filerobot case was found.

A result is wrong, or your library has a new version? Open an issue.
