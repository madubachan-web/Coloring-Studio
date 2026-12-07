# Coloring Studio

A browser-based, region-aware digital coloring studio (one HTML file, no dependencies, works offline).

## Files
| File | Purpose |
|---|---|
| `coloring-studio.html` | The complete application (all modules inlined). Open it, or serve it. |
| `coloring-sw.js`, `coloring-studio.webmanifest`, `coloring-icon*.{svg,png}` | Optional PWA/offline shell. Keep them next to the HTML and serve over HTTPS. |
| `src/` | Modular sources + `build.py` (rebuilds `coloring-studio.html`). |

Modules (`src/`): `engine.js` (state, masks, history, paint pipeline, input) · `detect.js` (segmentation, worker, import/adjust pipeline) · `brushes.js` (brush registry + blur/smudge) · `stage2.js` (layers, fill, IndexedDB projects) · `effects.js` (blend modes, layer effects) · `tools.js` (eyedropper, gradient, region correction, presets) · `color.js` (color management, palettes) · `ui.js` (interface) · `testcore.js`, `tests4.js` (automated tests).

## Run / deploy
* Local: open `coloring-studio.html` in a browser. Everything (projects, palettes, presets) is stored in the browser's IndexedDB database `cs_coloring_studio`.
* PWA/offline: host the files above on any HTTPS static host (or `python3 -m http.server`). The service worker caches the shell on first visit; afterwards the app and saved projects work with no network. Bump `CACHE` in `coloring-sw.js` when you ship a new HTML.
* Tests: Settings ▸ *Run full test suite* (runs in the page, results in the overlay and `window.__tests`).

## Integrating into Bella Planner
The studio is deliberately self-contained: it uses only `cs-` CSS classes inside its own root, its own IndexedDB database, no localStorage, and exposes one global (`window.ColoringStudio`). The safest integration is an iframe, which isolates it completely from planner CSS/JS:

```html
<iframe id="coloring" src="coloring-studio.html" style="position:fixed;inset:0;width:100%;height:100%;border:0"></iframe>
<script>addEventListener('message',e=>{ if(e.data&&e.data.type==='coloring-studio:back'){ /* close the iframe / navigate back */ } })</script>
```
The studio's **Back** button saves the project and posts `{type:'coloring-studio:back'}` to the parent. No existing planner file needs to change except adding the link/iframe where you want the entry point; the studio never reads or writes planner data. Inlining the script into the planner page is possible but not recommended (the modules declare top-level names such as `E`, `st`, `CS`).

## How region detection and clipping work
1. **Line mask** – hysteresis threshold on grayscale (strong + nearby weaker pixels), optional despeckle, manual boundary edits.
2. **Regions** – lines are dilated by *gap closing* and 4-connected non-line areas become seeds; seeds are grown back through the original non-line pixels, so a closed gap still separates regions; enclosed leftovers are kept, tiny areas dropped, line pixels absorbed so masks reach under the line art. Result: one Int32 label per pixel. Runs in a Web Worker (main-thread fallback).
3. **Clipping** – selecting a region builds a binary mask canvas `M` from the label map. Every brush draws only into a scratch canvas; that scratch is cut with `destination-in M` (same integer rect, 1:1 pixels) and only then merged into the stroke layer; on release the stroke is cut by `M` again before it touches the layer. Blur/smudge compute new pixels only at mask positions and from mask-only colors, then replace exactly those pixels. The brush never has write access to a layer.
4. **Confidence** – regions whose boundary was bridged over a gap (not drawn by a line) are flagged *uncertain* (optional orange overlay).

## Tested (headless Chromium, automated + real-click end-to-end)
923 painting/clipping/undo checks, 5 generated illustration sets (420–2600 px, 1.5–11 px lines, JPEG noise, broken lines), 10 real imported images versus ground truth, Stage 2–4 feature tests (layers, effects, palettes, presets, corrections, adjustments, worker parity, save/reload/import, offline reload over HTTP).

## Known limitations
* Not tested on a real iPad / Apple Pencil (pressure, tilt, palm rejection, Safari fullscreen are implemented to the Pointer Events spec but unverified on hardware).
* Working resolution is capped (default 1800 px, selectable up to 2400 px); there is no tiling for very large canvases.
* Gaps wider than about twice *Gap closing* merge regions (use Close gap / raise the slider). Very complex or low-contrast art can still mis-segment; use the correction tools.
* Eyedropper ignores layer effects (shadow/glow/adjust); blend modes and opacity are honored.
* Layer effects are baked only on request; effects are not drawn into the live stroke preview.
* Image rotate/crop/resolution changes resize the canvas and clear colors (you are asked first); brightness/contrast/line/noise changes are undoable.
* Project history is not saved with projects (only the current state).
