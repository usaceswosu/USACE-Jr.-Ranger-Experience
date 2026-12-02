# USACE Junior Ranger Online Activity Book

An interactive, web-based version of the U.S. Army Corps of Engineers (USACE) **Junior Ranger Activity Book**. Kids turn the pages of a two-page flipbook, complete water-safety and nature activities right in the browser, and download a personalized Junior Ranger certificate when they finish enough of them.

This is a senior capstone project built for the USACE Tulsa District (Southwestern Oklahoma State University). It is a **static website**: no server, no database, no build step. It runs on GitHub Pages.

---

## Features

- **Two-page flipbook** with page-turn animation (Prev / Next buttons).
- **Activities that check themselves:** true/false, spot the differences, letter fill-ins, label-the-diagram, fill-in-the-facts, animal-track matching, a trail maze and a question maze.
- **Progress checklist** that fills in as activities are completed and links to each activity's page.
- **Certificate unlock:** the certificate page stays locked until enough activities are finished, then the reader types a name and date and downloads a filled-in PDF (including the "Ranger Buck" signature).
- **Fits the window:** the book scales to the browser size and zoom, keeps text readable, and scrolls inside a page if its content is taller than the page.
- **Content lives in one JSON file.** Pages are edited as data, not code.

---

## Running it

**Online:** the site is published with GitHub Pages from this repository.

**Locally:** browsers block `fetch()` on files opened directly, so use a tiny local server from the repo folder:

```
python -m http.server 8000
```

Then open `http://localhost:8000`.

**Testing shortcut:** add `?password=ranger` to the address (`http://localhost:8000/?password=ranger`) to unlock the certificate without finishing the activities.

**Internet needed for:** the pdf-lib library (certificate download) and the Patrick Hand font load from CDNs (see `index.html`). Without internet the certificate download will not work and headings fall back to a plain font.

---

## Project layout

```
index.html              Page skeleton: book frame, buttons, script tags
style.css               All styling (organized root -> shared -> blocks -> page-specific)
data/
  pages.json            THE CONTENT: every page and block in the book
js/
  progress.js           Progress tracking, certificate unlock rules, button updates
  blocks.js             One render function per block type (builds the HTML for a block)
  flipbook.js           Loads pages.json, builds the pages, runs the flipbook, scaling, buttons
  page-flip.browser.js  StPageFlip library (third-party, do not edit)
assets/
  illustrations/        Pictures used inside blocks (logos, mascots, scenes, icons)
  pages/                Full-page activity pictures and the certificate PDF/preview
USACE Junior Ranger Book May 2022.pdf   The original printed activity book (reference)
```

Script load order (in `index.html`) matters: pdf-lib, page-flip, `progress.js`, `blocks.js`, then `flipbook.js`.

---

## How it works

1. `flipbook.js` downloads `data/pages.json`: an array of pages, each with a list of **blocks**.
2. For every page it creates a page element and calls `renderBlock()` for each block. `renderBlock()` looks at the block's `"type"` and calls the matching `render___Block()` function in `blocks.js`, which builds and returns the HTML for that block.
3. The finished pages are handed to **StPageFlip**, which provides the page-turn effect. Page-turning is by the buttons only (mouse dragging is off so clicking activities never flips a page).
4. When an activity is finished its block calls `completeActivity(id)` in `progress.js`. That updates the **Checklist x / 17** button, redraws the checklist page and unlocks the certificate when enough are done.
5. Progress and typed answers live only in memory. Refreshing the page starts over. This is intentional: nothing is stored or sent anywhere, including the certificate name.

### Sizing

Each page is laid out as a sheet 700px wide (`DESIGN_WIDTH` in `flipbook.js`) and then scaled to fit the real page, never below 90% (`MIN_SCALE`). The book itself is sized by the `--book-width` variable at the top of `style.css`. If your text looks too small or too large everywhere, those are the numbers to change.

### Per-page text size

Each page can have a `"textScale"` number in `pages.json` (default 1). It is passed to the CSS as `--text-scale` and multiplies paragraph and subheading sizes for that page only. A larger number makes the text bigger and can make the page scroll. Fixed-size text (such as the true/false statements) is sized in `style.css` instead.

---

## Editing the content (`data/pages.json`)

A page looks like this:

```json
{
  "page": 9,
  "id": "spot-differences",
  "textScale": 1.9,
  "autoTick": "some-activity-id",
  "blocks": [
    { "type": "heading", "text": "Can You Spot The Differences?" },
    { "type": "paragraph", "text": "Spot and circle the differences." }
  ]
}
```

| Page option | Meaning |
|---|---|
| `page`, `id` | Page number and a unique id (used by the checklist and certificate to find pages) |
| `textScale` | Text size multiplier for this page |
| `autoTick` | Activity id marked complete automatically when the page is viewed (for reading-only pages) |
| `lockedBlocks` | (certificate page) what to show while it is locked; a default is used if omitted |

Pages appear in the order they are listed. The checklist's list of activities is a `checklist` block on the "checklist" page.

### Block types

Listed in the order they first appear in the book. Every position or size in a block is a **percentage** of its picture or container unless noted. Add an `activityId` to any activity block for it to count toward the checklist.

| Type | What it is | Main options |
|---|---|---|
| `columns` | Side-by-side columns that hold other blocks | `columns` (arrays of blocks), `weights` |
| `image` | A picture | `src`, `width` |
| `heading` | Page title | `text` |
| `paragraph` | Text (size follows `textScale`) | `text`, `lead` (bold start), `align`, `links` |
| `checklist` | Activity checklist | `items` (`label`, `activityId`, `pageId`) |
| `subheading` | Smaller title | `text` |
| `text-with-image` | Text wrapped around a picture; optional icon bullets | `heading`, `image`, `imagePosition`, `imageWidth`, `imageAfterParagraph`, `paragraphs`, `bulletIcon`, `bulletStartIndex` |
| `true-false` | Teal true/false panel | `heading`, `columnLabel`, `questions` (`text`, `answer`), `activityId` |
| `click-regions` | Picture with clickable areas (circle the differences, tap the safe/unsafe thing) | `image`, `targets` (`x`,`y`,`width`,`height`,`correct`), `activityId`, `hideTargets`, `shape`, `feedback`, `maxWrong`, `parts`/`part` |
| `text-input` | Write-in question (remembered while browsing) | `prompt`, `id`, `rows` |
| `letter-fill` | Fill in missing letters of words | `words` (`pattern` with `_`, `answer`), `prompt`, `size`, `activityId` |
| `path-graph` | Trail map; click arrows to move the ranger hat | `image`, `nodes`, `edges`, `startNode`, `activityId` (plus debug switches) |
| `label-diagram` | Picture with write-in boxes on top | `image`, `fields`, `notes`, `lines`, `activityId` |
| `fact-nest` | Eagle nest with fill-in-the-number facts | `image`, `title`, `facts` (`text` with `_____`, `answer`), `activityId` |
| `match-chain` | Match animal, name and track | `images`, `items`, `activityId` |
| `float-wrap` | Picture floated left with other blocks beside it | `image`, `imageWidth`, `children` |
| `route-maze` | Question maze with route arrows | `image`, `speed`, `start`, `questions`, `activityId` |
| `certificate` | Name/date form, preview and PDF download | `image`, `pdf`, `fileName`, `nameLine`, `signature` |
| `speech-bubble` | Cartoon speech bubble | `title`, `text` |
| `unlock-notice` | "Complete N more activities" counter (locked certificate page) | `text` |

The code comments in `js/blocks.js` list every option for each block in detail.

### Common edits

- **Change wording:** edit the `text` in `pages.json`.
- **Make a page's text bigger or smaller:** change that page's `textScale`.
- **Move a click area or answer box:** change its `x`, `y`, `width`, `height` (percent of the picture).
- **Change how many activities unlock the certificate:** `required` in `js/progress.js` (`PROGRESS_SETTINGS`).
- **Change the testing shortcut word:** `unlockCode` in the same place.

---

## Adding a new block type

1. In `js/blocks.js`, write a `render___Block(block)` function that builds and returns an element.
2. In `js/flipbook.js`, add a `case` for its `"type"` in `renderBlock()`.
3. In `style.css`, add its styles in the "BLOCK STYLES" section.
4. Use it in `data/pages.json`.

## Adding a new page

Add a page object to `data/pages.json`, put its activities' `activityId`s in the `checklist` block if they should count, and add a picture-specific rule in the "PAGE-SPECIFIC" section of `style.css` only if the page needs custom layout.

---

## Styling guide (`style.css`)

The file is divided into four numbered sections:

1. **Root properties:** window background, book size, the page shell, navigation buttons.
2. **Shared building blocks:** headings, paragraphs, pictures, check/X marks, the "Great Job" overlay.
3. **Block styles:** one group per block type, in the order blocks first appear in the book (same order as `blocks.js`).
4. **Page-specific styles:** tweaks for a single page. Pages have no CSS class, so these rules find a page by a picture on it, for example `.page-flip-page:has(img[src$="leaf_identification.png"])`.

Every rule and property is commented. Page-specific rules rely on `:has()`, which needs Safari 15.4+ or a current Chrome, Edge or Firefox.

---

## The certificate

The certificate block shows a preview picture (`assets/pages/certificate_preview.jpg`) with the typed name, date and "Ranger Buck" signature drawn over it in CSS. On download, `pdf-lib` opens the blank PDF (`assets/pages/junior_ranger_certificate.pdf`), writes the name, date and signature at coordinates set in `pages.json` and `blocks.js`, rotates the page and saves it in the user's browser. Nothing is uploaded.

If text needs to move, the PDF coordinates (`nameLine`, `signature`, and the date line in `blocks.js`) and the preview positions (`.cert-overlay-*` in `style.css`) both need adjusting so the preview matches the download.

---

## Known limitations

- Progress and answers reset on refresh (by design).
- Needs an internet connection for pdf-lib and the Google font.
- The certificate fonts are the standard PDF fonts, so only basic letters, numbers and punctuation work in names.
- Page-specific styling uses `:has()` (modern browsers only).
- The checklist page's intro text and `required` in `progress.js` should agree on how many activities unlock the certificate.

---

## Credits and third-party software

- **Activity book content, logos, Bobber the Water Safety Dog and related characters:** U.S. Army Corps of Engineers, National Operations Center for Water Safety. All rights reserved by their owners. See the trademark note on the Bobber page.
- **[StPageFlip](https://github.com/Nodlik/StPageFlip)** (page-flip library, v2.0.7, MIT license): the page-turn effect.
- **[pdf-lib](https://pdf-lib.js.org/)** (v1.17.1, MIT license): writes the certificate PDF in the browser.
- **[Patrick Hand](https://fonts.google.com/specimen/Patrick+Hand)** (Google Fonts, OFL): handwritten-style headings.
- **Student team:** McKenzie Olsen, Steven Steele and Shon Hakanson, Southwestern Oklahoma State University, in partnership with the USACE Tulsa District.
