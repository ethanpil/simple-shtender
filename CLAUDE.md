# Simple Shtender: project notes

Static page, no build step. Read "How it works" in `README.md` for the file map.

## Conventions
- All lengths in the model are inches; millimetres exist only in `M.parse`, `M.fmt` and the rounding grid `M.grid`.
- World frame: X right, Y up, Z toward the reader. Depth `d` = -Z, 0 at the front edge of the sides.
- A part is an outline in (l along the grain, w across it), extruded by t along u x v from `o`.
- Drawings are scenes in `draw.js`, rendered by an SVG and a PDF backend. Never draw something in only one of them.

## Non-obvious choices
- Both sides come from one rectangle and one angled cut, head to tail; that is what keeps the cut count low.
- Closed front: the front board's full width stands above the top and becomes the lip, so the front height follows from board width, angle and lip.
- Drop-down door: door and lip are ripped from one piece, so door height + lip + kerf = board width. The lip hangs below the front of the sides, and the door is kept short enough to swing out under it (`over` in `model.js`).
- Rounding leftovers go into the sides, and the top is cut last because a hair of extra length there does no harm.
- Dadoed parts overlap the sides by 1/4" on purpose; the collision test allows only that.
- jsPDF's built-in fonts have no Hebrew: inscriptions go into the PDF as canvas images.
- No seven-branched menorah among the motifs, by choice, because of the halachic questions about copying the Temple's.

## Hosting
- Live site: GitHub Pages, deployed from `main`, folder `/ (root)`. A push to `main` updates it.
- Also runs as a claude.ai artifact, where a plain download is blocked: `app.js` uses `claude.use('downloads')` there and a normal link elsewhere.
- three.js is pinned to r128 from cdnjs because the page uses plain scripts and that version's API (`outputEncoding`). Later releases renamed the colour settings, so an upgrade needs changes in `view3d.js`.

## Checks
- `npm test` after any change to `model.js`. Then look at the page at phone width and in the dark theme.
