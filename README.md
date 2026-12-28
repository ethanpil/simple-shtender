# Simple Shtender

An interactive page that makes woodworking plans for a shtender, a tabletop reading stand for a sefer or book. Enter the one board you have and get a plan with the fewest cuts, or design a cabinet version with doors, storage and ornaments.

**[Open the plan maker](https://ethanpil.github.io/simple-shtender/)**

![A one-board shtender with a drop-down door in the plan maker](docs/one-board-drop-door.png)

## Installation

To use the plan maker, open the [live site](https://ethanpil.github.io/simple-shtender/). To run your own copy, there is nothing to install or build. You need a browser with WebGL, and an internet connection for three.js, jsPDF and the fonts, which load from public CDNs.

1. Clone or download this repository.
2. Open `index.html` in the browser.

To serve the folder instead, run any static server from the project root, such as:

```sh
python3 -m http.server 8000
```

Then open `http://localhost:8000`.

## Usage

### Make a stand from one board

1. Select **One board**.
2. Choose a common board, or enter the length, width and thickness of yours. Sizes such as `11 1/4`, `6 ft`, `285 mm` and `28.5 cm` all work.
3. Select **Find the fewest-cut plan for this board**, or choose a design yourself.
4. Select **Download PDF plan**.

These are the cuts for each design when it uses the whole board:

| Design | Parts | Saw cuts | Notes |
|---|---|---|---|
| Closed front | 4 | 3 | The front board is also the book lip. No ripping. |
| Open front | 5 | 4 | Storage open toward the reader. |
| Drop-down door | 7 | 6 | One rip frees both the door and the lip. |

An added bottom or shelf, a trimmed end, or a glued-up narrow board each cost one more cut. Choosing your own width leaves an offcut, which also costs one.

### Design a cabinet

1. Select **Cabinet**, then pick a starting design.
2. Adjust the size, doors, shelves, lift-up top, base, lip and joints.
3. Under **Wood and joints**, set the boards or sheets that you plan to buy. The cutting plan follows.

![A cabinet shtender with two carved doors and a lift-up top](docs/cabinet-two-doors.png)

### Print the full-size templates

The last pages of the PDF hold a saw-angle gauge and any ornaments at full size. Print them at 100% and check the ruler line on the page before you use them.

### Settings reference

| Setting | Values | Default |
|---|---|---|
| Units | Inches, millimetres | Inches |
| PDF paper | Letter, A4 | Letter |
| Saw kerf | 1/32" to 1/4" | 1/8" |
| Reading angle | 8° to 35° (one board), 5° to 35° (cabinet) | 20°, 18° |
| Board length | 24" to 144" | 72" |
| Board width | 4" to 20" | 11 1/4" |
| Board thickness | 1/4" to 2" | 3/4" |

`M.DEF` in `model.js` holds every default. The control list in `app.js` holds every range. The browser remembers your last design in local storage, and nothing is sent anywhere.

## How it works

One model drives everything, so the 3D view, drawings, cutting plan and PDF always agree.

| File | Purpose |
|---|---|
| `model.js` | Turns settings into parts, cuts, steps and supplies. It has no browser code. |
| `draw.js` | Draws each 2D view once, for both the page and the PDF |
| `view3d.js` | The 3D model |
| `pdf.js` | The printable plan |
| `app.js` | Controls, undo and saving |

## Troubleshooting

- **The 3D view is missing:** turn on WebGL or hardware acceleration in the browser. The drawings and the plan work without it, but the PDF then has no 3D pictures.
- **"This board is too short":** the message gives the length that the design needs. Lower the front, choose a design with fewer parts, or use a longer board.
- **The parts don't fit:** check the board's real thickness and width. A nominal 1x12 usually measures 3/4" x 11 1/4".

To report a problem, open an issue in this repository.

## Contributing

Run the tests with Node.js 20 or later, then open a pull request:

```sh
npm test
```

The tests build 1,500 random designs. They check that pieces fit the stock, that solid parts don't collide, and that the drop-down door swings freely.

## License

MIT. See [LICENSE](LICENSE).
