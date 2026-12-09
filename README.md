# Coloring Studio (v5)

A browser-based, region-aware digital coloring studio. One HTML file, no dependencies, works offline once installed.
Import any line-art image (PNG, JPG, WebP, SVG); the regions are detected automatically and every brush stays strictly inside the region you start in.

## What is in this ZIP
```
coloring-studio/
├─ coloring-studio.html            THE APP (required)
├─ coloring-sw.js                  offline helper (service worker)          } needed for
├─ coloring-studio.webmanifest     "Add to Home Screen" description         } offline / install
├─ coloring-icon-192.png, coloring-icon-512.png, coloring-icon.svg          } on iPad
├─ illustration-brushes-preview.png   picture of the illustration brushes (not needed to run)
├─ README.md                       this file
└─ src/                            modular source code + build.py (not needed to run)
```
**To deploy, upload the 6 files** `coloring-studio.html`, `coloring-sw.js`, `coloring-studio.webmanifest` and the three `coloring-icon.*` files into ONE folder on an https web host. Keep their names and keep them together. The `src/` folder, the preview image and this README are optional.

## Quick deploy with GitHub Pages (no command line)
1. Create a free account at github.com. Click **+ ▸ New repository**, name it `coloring-studio`, choose **Public**, **Create repository**. (Your drawings are never uploaded; they stay on your device.)
2. Click **uploading an existing file**, drag in the 6 files, **Commit changes**.
3. **Settings ▸ Pages ▸ Build and deployment**: Source *Deploy from a branch*, Branch *main*, folder */ (root)*, **Save**.
4. After 1–3 minutes open `https://YOURNAME.github.io/coloring-studio/coloring-studio.html`.
5. On iPad: open that address in Safari, then Share ▸ **Add to Home Screen**. Open it once online; afterwards it works in Airplane Mode.

Recommended: use a **separate** repository from Bella Planner so no planner file is touched. When you publish a new version, change `coloring-studio-v5` in `coloring-sw.js` to `-v6` so devices pick up the update.

## Adding it to Bella Planner (iframe)
Back up your planner file first. Paste this just before `</body>` of the planner page and set `STUDIO_URL`:
```html
<button id="bellaColoringOpen">Coloring Studio</button>
<div id="bellaColoringOverlay" style="display:none;position:fixed;inset:0;z-index:99999;background:#1d2232">
  <iframe id="bellaColoringFrame" title="Coloring Studio" style="width:100%;height:100%;border:0" allow="fullscreen"></iframe>
</div>
<script>
(function () {
  var STUDIO_URL = 'https://YOURNAME.github.io/coloring-studio/coloring-studio.html';
  var overlay = document.getElementById('bellaColoringOverlay');
  var frame = document.getElementById('bellaColoringFrame');
  document.getElementById('bellaColoringOpen').onclick = function () {
    if (!frame.getAttribute('src')) frame.setAttribute('src', STUDIO_URL);
    overlay.style.display = 'block';
  };
  window.addEventListener('message', function (e) {
    if (e.origin !== window.location.origin) return;   // if the studio is on a different domain, compare with that origin instead
    if (e.data && e.data.type === 'coloring-studio:back') overlay.style.display = 'none';
  });
})();
</script>
```
The studio's **‹ Back** button saves the project and posts `{type:'coloring-studio:back'}` to the page that contains it. The studio stores its data only in its own IndexedDB database (`cs_coloring_studio`); it never reads or writes planner data and never uses localStorage. Do not use Safari's "Clear Website Data" for a domain the planner shares with the studio, as that would also erase planner data; delete studio projects from inside the app instead.

## Features
* **Import & segmentation:** automatic enclosed-region detection (hysteresis line mask, gap closing, growth through original pixels, Web Worker), adjustable sensitivity / edge / noise / gap / minimum size with presets, uncertain-region indication, manual correction (add/remove boundary, close gap, merge, split, recalculate), image adjustments (rotate, crop, brightness, contrast, improve lines, remove noise, original colors, background, working resolution). The original image is never modified.
* **Strict region clipping** for every brush, fill, gradient, blur, smudge and eraser: strokes pass through a pixel mask; nothing outside the selected region can change. Region lock, single-region and free modes.
* **Brushes:** 8 basic and 10 artistic brushes, blur, smudge, eraser, fill (solid / gradient / texture / erase), gradient tool (linear, radial, up to 8 stops), eyedropper.
* **Illustration collection (new in v5):** Colored Pencil, Graphite Pencil, Textured Pencil, Hair Strands, Single Hair / Fine Strand, Fine Liner, Skin Shader, Blush, Skin Texture / Pores, Stipple Shader, Hatch / Cross-hatch, Wet Blender, Paper Stump. Pencils use a fixed paper-grain field where pressure sets a threshold (light = grain peaks, heavy = fills the tooth) and tilt makes a broader, lighter side-of-the-lead mark along the pen azimuth; hair keeps persistent tapered strands that follow the stroke; hatching uses a canvas-anchored lattice with a second direction under firmer pressure. Settings (shown only where relevant): flow, hardness, spacing, density, texture intensity, pigment variation, stroke smoothing, pressure curve, pressure→size, pressure→opacity, tilt sensitivity, hatch angle, cross-hatching, strand count, taper, waviness, blur radius.
* **Presets:** 49 built-in presets (37 for the illustration brushes, e.g. Light layering, Burnish, 2H/HB/6B, Long wavy hair, Eyelash, Cheek warmth, Freckles, Cross-hatching) and your own saved presets; register new brushes in code with `CS.registerBrush`.
* **Color:** wheel, RGB, HSL, HEX, opacity, recent colors, favorites, 8 built-in palettes, custom palettes (create / rename / duplicate / delete / add / remove), quick color bar.
* **Layers:** create, delete, rename, duplicate, reorder, hide, lock, opacity, merge, 16 blend modes, drop shadow, glow, color adjustment (bake to pixels, optionally inside the selected region only). Line art always stays on top and protected.
* **Projects:** autosave and manual save to IndexedDB, thumbnails, open / rename / duplicate / delete, PNG export (with or without line art, transparent background), portable project file export/import. History is command/tile based with an adjustable limit.
* **Navigation:** pinch zoom, two-finger pan, optional two-finger rotation, fit, 100%, view rotation buttons, focus mode, full screen. Finger-pans / Pencil-draws input mode.

## How region detection and clipping work
1. **Line mask:** strong pixels (gray below the threshold) plus nearby weaker pixels (within 2 px), optional despeckle and manual boundary edits.
2. **Regions:** lines are dilated by *gap closing* and the 4-connected non-line areas become seeds; seeds grow back through the original non-line pixels, so a closed gap still separates regions; enclosed leftovers are kept, tiny areas dropped, line pixels absorbed so masks reach under the line art. Result: one Int32 label per pixel.
3. **Clipping:** selecting a region builds a binary mask canvas from the label map. Every brush draws only into a scratch canvas; that scratch is cut with `destination-in` against the mask (same integer rectangle, 1:1 pixels) and only then merged into the stroke layer; on release the stroke is cut again before it touches the layer. Blur/smudge compute new pixels only at mask positions from mask-only colors. A brush never has write access to a layer.
4. **Confidence:** regions whose boundary was bridged over a gap (not drawn by a line) are flagged *uncertain* (optional overlay, off by default).

## Rebuilding from source
`src/` holds the modules; `python3 src/build.py` concatenates them (in dependency order) into `coloring-studio.html` one level above `src/`. Module map: `engine.js` (state, masks, history, paint pipeline, input) · `detect.js` (segmentation, worker, import/adjust pipeline) · `brushes.js` (brush registry, blur/smudge) · `stage2.js` (layers, fill, IndexedDB projects) · `effects.js` (blend modes, layer effects) · `tools.js` (eyedropper, gradient, region correction, presets) · `illustration.js` (illustration brushes + presets) · `color.js` (color management, palettes) · `ui.js` (interface) · `head5.html` (page shell and styles) · `testcore.js`, `tests4.js`, `tests5.js` (automated tests).
Run the in-app tests from **Settings ▸ Run full test suite** (save your work first; it replaces the open canvas; takes minutes).

## Tested
Headless Chromium: **1,231 automated checks, 0 failures** (painting/clipping across every brush, fill, gradient, blur, smudge and eraser at several zoom levels and with the view rotated; pen pressure and tilt simulation; undo/redo exactness; layers, blend modes and effects; palettes and presets; image adjustments; region corrections; worker parity; save/reload/import; legacy-project compatibility; illustration-brush pressure, tilt, direction, grain, layering and distinctness), plus a real-click end-to-end run of the interface, 10 real imported images checked against ground truth (no leaked pixels, no merged or split regions), an offline reload test over HTTP, and an iframe embedding test with the Back button.

## Known limitations
* **Not verified on real iPad / Apple Pencil hardware.** Pressure, tilt, palm rejection and Safari full screen follow the Pointer Events standard and are covered by simulated events only. Illustration-brush realism was judged from rendered test strokes, not against a reference.
* The working resolution is capped (default 1800 px, selectable up to 2400 px); there is no tiling for very large canvases.
* Gaps wider than about twice *Gap closing* merge regions (use *Close gap* or raise the slider). Very complex or low-contrast art can still mis-segment; use the correction tools.
* The eyedropper ignores layer effects (shadow/glow/adjust); blend modes and opacity are honored. Layer effects are not drawn into the live stroke preview.
* Rotating, cropping or changing the working resolution resizes the canvas and clears colors (you are asked first).
* Undo history is not saved with projects (only the current state). Safari can clear site data after long non-use; export important projects.
