# Villa Paint Colour Companion

Pick a Benjamin Moore or Sherwin-Williams colour and get six colours that work with it: two from a colour scheme (monochromatic, analogous, complementary or split-complementary), a light and a mid neutral, a charcoal and an off-white. The neutrals, charcoal and off-white match the chosen colour's warm or cool undertone. Every palette downloads as a branded 1080 × 1920 JPEG sized for phones.

It is a plain static website: no server, no build step, no outside services.

## What's in this folder

| Path | What it is |
|---|---|
| `index.html` | The page |
| `assets/js/engine.js` | The colour logic (colour wheel, lightness, saturation, undertones) |
| `assets/js/app.js` | Search, swapping and saving |
| `assets/js/templates.js` | The JPEG design (layout, text and spacing) |
| `assets/css/app.css` | Styles for the page |
| `assets/img/` | Villa Paint logo |
| `assets/fonts/` | Nunito Sans, a free stand-in for Avenir Next on devices that don't have it (SIL Open Font License) |
| `data/benjamin-moore.csv` | Benjamin Moore colours (3,883), with Benjamin Moore's published LRV in the `LRV` column |
| `data/sherwin-williams.csv` | Sherwin-Williams colours (1,526) |
| `data/recommended-whites.csv` | The recommended white(s) for each colour, used for the off-white |
| `data/recommended-darks.csv` | The recommended dark(s) for each colour, used for the charcoal |
| `squarespace-embed.html` | The code to paste into Squarespace |

## 1. Put it on GitHub Pages

1. Sign in to GitHub and create a new repository called `villa-paint-palette`. On a free GitHub account it must be **Public** for GitHub Pages to work.
2. In the new repository, click **Add file → Upload files**. Drag in everything inside this folder (not the folder itself), so `index.html` sits at the top level. Click **Commit changes**.
3. Go to **Settings → Pages**. Under **Build and deployment**, set **Source** to *Deploy from a branch*, choose the `main` branch and the `/ (root)` folder, then **Save**.
4. After a minute or two the tool will be live at `https://YOUR-GITHUB-USERNAME.github.io/villa-paint-palette/`. Open it to check.

## 2. Add it to Squarespace

1. Open `squarespace-embed.html` and replace `YOUR-GITHUB-USERNAME` with your GitHub username.
2. In Squarespace, edit the page where the tool should go, add a **Code** block, paste in the code (everything below the comment) and save.

The tool tells the page how tall it is, so it grows and shrinks with no scrollbar of its own. Iframes and JavaScript in Code blocks need a Squarespace plan that allows them (Core or higher at the time of writing). The background is see-through when embedded, so it sits on your page's own background colour.

## Updating the colour lists

The CSV files have the same columns as your spreadsheets: `Colour name`, `Code`, `Hex`, `Alternate code` (the last is optional).

1. In Excel, open your updated list and use **File → Save As → CSV UTF-8** (keeps accents such as é).
2. Rename it `benjamin-moore.csv` or `sherwin-williams.csv`.
3. On GitHub, open the `data` folder, click **Add file → Upload files**, drop the file in and commit. It replaces the old one, and the live tool picks it up within a few minutes.

## LRV

- **Benjamin Moore:** the LRV shown and used is Benjamin Moore's published value from the `LRV` column of `data/benjamin-moore.csv` (collected with the bm-lrv-kit). Colours with no value there are estimated from their on-screen colour.
- **Sherwin-Williams:** calculated from each colour's official RGB values, which matches Sherwin-Williams' published LRVs.
- **Rule:** no suggested colour has an LRV above 87. The limit is `MAX_LRV` near the middle of `assets/js/engine.js`.

## Where the off-white comes from

The off-white (bottom right) is taken from the whites recommended for the chosen colour in your 3palette tool:

- **Benjamin Moore:** Benjamin Moore's own Color Combinations (3,803 colours have at least one recommended white).
- **Sherwin-Williams:** Villa Paint's suggested pairings from the 3palette tool, which are not Sherwin-Williams' own (1,476 colours have one).

The first recommended white is used, and any others come first when you tap Swap. Colours with no recommended white fall back to a warm white based on ochre, yellow or brown. To change a colour's white, edit its row in `data/recommended-whites.csv` (separate several whites with `|`).

## Where the charcoal comes from

The charcoal is a complex, near-neutral dark between LRV 5 and 14, rather than a flat black. If the chosen colour's recommended pairings (from the 3palette tool) include a dark in that range, it is used first. Otherwise the tool picks a dark that follows the chosen colour's own undertone. To change a colour's dark, edit its row in `data/recommended-darks.csv`.

## Changing the wording on the JPEG

The email, service line and note at the bottom of the image are in `assets/js/templates.js` (search for `info@villapaint.ca`). You can edit them on GitHub with the pencil icon.

## Fonts

All text is set in Avenir Next. It is built into every Mac, iPhone and iPad, so images made on those come out in Avenir Next. Avenir Next can't be included in this repository without a web licence, so on other devices (Windows, most Android phones) the tool uses Nunito Sans, a free font that looks very similar. If you buy a web licence for Avenir Next, add the .woff2 files to `assets/fonts/` and add `@font-face` rules for `'Avenir Next'` at the top of `assets/css/app.css`.

## Saving on phones

- **iPhone and iPad:** "Download JPEG" opens the share sheet, where *Save Image* puts it in Photos. If the share sheet isn't available, the image appears under the button to press and hold.
- **Android and computers:** the JPEG downloads straight away.

## Notes

- Colours on screen are approximate; the tool and the JPEG both say so.
- LRV is estimated from each colour's on-screen value, so it can differ by a few points from the published figure.
- The Sherwin-Williams list dates from 2019, so newer colours are missing until the CSV is updated.
