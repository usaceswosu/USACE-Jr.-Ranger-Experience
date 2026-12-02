/* =====================================================================
   blocks.js  -  BLOCK RENDERERS
   ---------------------------------------------------------------------
   Every page in data/pages.json is a list of "blocks". Each block has a
   "type" (for example "heading" or "click-regions"). flipbook.js calls
   renderBlock(), which looks at the type and calls the matching
   render___Block() function in THIS file. Each render function builds
   the HTML for one block with document.createElement and returns it.

   HOW THIS FILE IS ORGANIZED
   The block types are listed in the order they FIRST APPEAR in the book:
     0. ROOT          - shared storage used by several blocks
     1. Cover         - columns, image, heading
     2. Checklist pg  - paragraph (+ link helper), checklist, subheading
     3. Waterways pg  - text-with-image
     4. History pg    - true-false
     5. Water safety  - click-regions (+ feedback mark helper)
     6. Water rescue  - text-input, letter-fill
     7. Bicycle safety- path-graph (+ curve helpers)
     8. Tree anatomy  - label-diagram
     9. Bald eagles   - fact-nest
    10. Animal tracks - match-chain
    11. Invasive spp. - float-wrap
    12. Right choices - route-maze
    13. Certificate   - certificate, speech-bubble
   (The "unlock-notice" block lives in flipbook.js.)

   TO ADD A NEW BLOCK TYPE
     1. Write a render___Block(block) function that returns an element.
     2. Add a `case` for it inside renderBlock() in flipbook.js.
     3. Add its styles to style.css (the CSS file follows this same order).
   ===================================================================== */


/* =====================================================================
   0. ROOT - SHARED STORAGE
   ===================================================================== */

// Remembers what the user typed into text boxes so it survives a page re-render.
const answerStore = {}; // keys look like "water-safety-talk" or "tree-anatomy:cottonwood"

// Remembers which animal/name/track matches were already made in the match-chain block.
const chainStore = {}; // keys are activityId values, values are arrays of matched item ids


/* =====================================================================
   1. COVER PAGE BLOCKS  (first seen on the "cover" page)
   ===================================================================== */

/* ---------- columns ----------
   Lays out several side-by-side columns. Each column is a list of child
   blocks, so columns can hold any other block type.
   JSON options: columns (array of arrays of blocks), weights (relative widths). */
function renderColumnsBlock(block) { // builds one row of columns
  const row = document.createElement('div'); // outer flex row that holds every column
  row.className = 'block-columns'; // styled in style.css (.block-columns)

  block.columns.forEach((columnBlocks, index) => { // loop over each column in the JSON
    const col = document.createElement('div'); // one column container
    col.className = 'block-column'; // styled in style.css (.block-column)

    const weight = block.weights ? block.weights[index] : 1; // relative width; 1 if no weights are given
    col.style.flex = `${weight} 1 0%`; // flex-grow = weight so a weight of 2 is twice as wide as 1

    columnBlocks.forEach(child => { // loop over the blocks inside this column
      const el = renderBlock(child); // build the child block (renderBlock is in flipbook.js)
      if (el) col.appendChild(el); // add it to the column unless the type was unknown
    }); // end of child loop

    row.appendChild(col); // put the finished column into the row
  }); // end of column loop

  return row; // hand the finished row back to renderBlock
} // end of renderColumnsBlock

/* ---------- image ----------
   A plain picture. JSON options: src (file path), width (percent of the column). */
function renderImageBlock(block) { // builds a standalone image
  const img = document.createElement('img'); // the <img> element
  img.src = block.src; // which picture file to show
  img.className = 'block-image'; // styled in style.css (.block-image)
  if (block.width) { // only when the JSON asks for a custom width
    img.style.width = block.width + '%'; // set the width as a percent of the parent
    img.style.maxWidth = block.width + '%'; // also raise the max-width so the CSS cap does not block it
  } // end if
  return img; // hand the image back to renderBlock
} // end of renderImageBlock

/* ---------- heading ----------
   A big page title. JSON options: text. */
function renderHeadingBlock(block) { // builds a page heading
  const h2 = document.createElement('h2'); // headings use an <h2> tag
  h2.textContent = block.text; // the heading words from the JSON
  h2.className = 'block-heading'; // styled in style.css (.block-heading)
  return h2; // hand the heading back to renderBlock
} // end of renderHeadingBlock


/* =====================================================================
   2. CHECKLIST PAGE BLOCKS  (first seen on the "checklist" page)
   ===================================================================== */

/* ---------- paragraph ----------
   A normal block of text. Its size follows the page's "textScale" value.
   JSON options: text, lead (bold words at the start), align, links. */
function renderParagraphBlock(block) { // builds one paragraph
  const p = document.createElement('p'); // the <p> element
  p.className = 'block-paragraph'; // styled in style.css (.block-paragraph, size uses --text-scale)

  if (block.align) p.style.textAlign = block.align; // optional: "center", "right", etc.

  if (block.lead) { // optional bold lead-in such as "Cartoons –"
    const strong = document.createElement('strong'); // bold element for the lead-in
    strong.textContent = block.lead + ' '; // lead text plus a space before the rest
    p.appendChild(strong); // put the bold part first in the paragraph
  } // end if

  appendTextWithLinks(p, block.text, block.links || []); // add the text, turning any listed words into links
  return p; // hand the paragraph back to renderBlock
} // end of renderParagraphBlock

/* ---------- helper: appendTextWithLinks ----------
   Adds text to an element and turns specific words into clickable links.
   `links` looks like [{ text: "www.Bobber.info", url: "https://..." }]. */
function appendTextWithLinks(parent, text, links) { // parent = element to fill
  let rest = text; // the part of the text we have not placed yet

  links.forEach(link => { // handle each link in the order listed in the JSON
    const index = rest.indexOf(link.text); // find where the link words start
    if (index === -1) return; // skip this link if its words are not in the text

    parent.appendChild(document.createTextNode(rest.slice(0, index))); // add the plain text before the link

    const a = document.createElement('a'); // the clickable link
    a.href = link.url; // where the link goes
    a.target = '_blank'; // open in a new tab
    a.rel = 'noopener noreferrer'; // security setting for links that open new tabs

    const strong = document.createElement('strong'); // links are shown in bold
    strong.textContent = link.text; // the visible link words
    a.appendChild(strong); // put the bold words inside the link

    parent.appendChild(a); // add the link to the paragraph
    rest = rest.slice(index + link.text.length); // continue with the text after the link
  }); // end of link loop

  parent.appendChild(document.createTextNode(rest)); // add whatever plain text is left over
} // end of appendTextWithLinks

/* ---------- checklist ----------
   The list of all activities with a check box that fills in when an
   activity is finished. Clicking a row jumps to that activity's page.
   JSON options: items (array of { label, activityId, pageId }). */
function renderChecklistBlock(block) { // builds the checklist
  const wrapper = document.createElement('div'); // container for the whole list
  wrapper.className = 'block-checklist'; // styled in style.css (.block-checklist)

  const summary = document.createElement('p'); // the "3 of 17 complete" line
  summary.className = 'cl-summary'; // styled in style.css (.cl-summary)
  const done = block.items.filter(item => isActivityComplete(item.activityId)).length; // count finished activities (progress.js)
  summary.textContent = done + ' of ' + block.items.length + ' complete'; // write the count
  wrapper.appendChild(summary); // add the summary above the rows

  block.items.forEach(item => { // one row per activity
    const checked = isActivityComplete(item.activityId); // true when this activity is finished

    const el = document.createElement('div'); // the clickable row
    el.className = 'cl-item'; // styled in style.css (.cl-item)
    el.setAttribute('role', 'checkbox'); // tells screen readers this row acts like a checkbox
    el.setAttribute('aria-checked', checked ? 'true' : 'false'); // tells screen readers whether it is checked

    const box = document.createElement('span'); // the visual check box
    box.className = 'cl-box' + (checked ? ' cl-checked' : ''); // adds the green check style when finished
    el.appendChild(box); // put the box in the row

    const label = document.createElement('span'); // the activity name
    label.className = 'cl-label'; // styled in style.css (.cl-label)
    label.textContent = item.label; // the name from the JSON
    el.appendChild(label); // put the name in the row

    el.addEventListener('click', () => goToPage(findPageIndex(item.pageId))); // clicking jumps to that activity's page

    wrapper.appendChild(el); // add the row to the list
  }); // end of item loop

  return wrapper; // hand the checklist back to renderBlock
} // end of renderChecklistBlock

/* ---------- subheading ----------
   A smaller title inside a page. JSON options: text. */
function renderSubheadingBlock(block) { // builds a subheading
  const h3 = document.createElement('h3'); // subheadings use an <h3> tag
  h3.textContent = block.text; // the words from the JSON
  h3.className = 'block-subheading'; // styled in style.css (.block-subheading)
  return h3; // hand the subheading back to renderBlock
} // end of renderSubheadingBlock


/* =====================================================================
   3. WATERWAYS PAGE BLOCKS  (first seen on the "waterways" page)
   ===================================================================== */

/* ---------- text-with-image ----------
   A heading, several paragraphs, and one picture that text wraps around.
   JSON options: heading, image, imagePosition ("left"/"right"), imageWidth,
   imageAfterParagraph (where the picture sits), paragraphs (strings or
   { lead, text }), bulletIcon + bulletStartIndex (turns later paragraphs
   into icon bullet lines). */
function renderTextWithImageBlock(block) { // builds the wrapped text block
  const wrapper = document.createElement('div'); // container for everything
  wrapper.className = 'block-text-image'; // styled in style.css (.block-text-image)

  if (block.heading) { // heading is optional
    const h2 = document.createElement('h2'); // heading element
    h2.textContent = block.heading; // heading words
    wrapper.appendChild(h2); // heading goes first
  } // end if

  const img = document.createElement('img'); // the picture the text wraps around
  img.src = block.image; // picture file path
  img.className = block.imagePosition === 'left' ? 'flow-image flow-left' : 'flow-image flow-right'; // float left or right (default right)

  if (block.imageWidth !== undefined) { // optional custom picture width
    img.style.width = block.imageWidth + '%'; // width as a percent of the block
    img.style.maxWidth = block.imageWidth + '%'; // raise the CSS cap so the width applies
  } // end if

  const insertAfter = block.imageAfterParagraph ?? -1; // which paragraph the picture follows; -1 means before all text
  const bulletStart = block.bulletStartIndex ?? Infinity; // first paragraph that becomes a bullet; Infinity means none

  block.paragraphs.forEach((item, index) => { // loop over each paragraph
    let line; // will hold the element for this paragraph

    if (block.bulletIcon && index >= bulletStart) { // this paragraph should be an icon bullet
      line = document.createElement('div'); // bullet row container
      line.className = 'bullet-line'; // styled in style.css (.bullet-line)

      const bulletImg = document.createElement('img'); // the small icon
      bulletImg.src = block.bulletIcon; // icon file path
      bulletImg.className = 'bullet-icon'; // styled in style.css (.bullet-icon)
      line.appendChild(bulletImg); // icon goes on the left

      const span = document.createElement('span'); // holds the bullet's words
      appendLeadText(span, item); // fill it with the paragraph text
      line.appendChild(span); // words go next to the icon
    } else { // otherwise it is a normal paragraph
      line = document.createElement('p'); // plain <p> (not .block-paragraph, so it ignores textScale by default)
      appendLeadText(line, item); // fill it with the paragraph text
    } // end if/else

    wrapper.appendChild(line); // add this paragraph or bullet to the block

    if (index === insertAfter) { // time to place the picture?
      wrapper.appendChild(img); // put the picture right after this paragraph
    } // end if
  }); // end of paragraph loop

  if (insertAfter === -1) { // picture was meant to come before the text
    wrapper.insertBefore(img, wrapper.children[block.heading ? 1 : 0]); // insert after the heading if there is one, otherwise first
  } // end if

  return wrapper; // hand the block back to renderBlock
} // end of renderTextWithImageBlock

/* ---------- helper: appendLeadText ----------
   Adds one paragraph's words to an element. The item can be a plain string
   or an object { lead: "Bold words", text: "Normal words" }. */
function appendLeadText(parent, item) { // parent = element to fill
  const entry = typeof item === 'string' ? { text: item } : item; // turn plain strings into the object form

  if (entry.lead) { // optional bold lead-in
    const strong = document.createElement('strong'); // bold element
    strong.textContent = entry.lead + ' '; // lead words plus a space
    parent.appendChild(strong); // lead goes first
  } // end if

  parent.appendChild(document.createTextNode(entry.text)); // then the normal text
} // end of appendLeadText


/* =====================================================================
   4. HISTORY PAGE BLOCKS  (first seen on the "history" page)
   ===================================================================== */

/* ---------- true-false ----------
   A colored panel of statements; the reader checks TRUE or FALSE for each.
   When every row is right the activity is marked complete.
   JSON options: heading, columnLabel, questions [{ text, answer: true/false }],
   activityId (needed for it to count toward the checklist). */
function renderTrueFalseBlock(block) { // builds the true/false panel
  const wrapper = document.createElement('div'); // the colored panel
  wrapper.className = 'block-true-false'; // styled in style.css (.block-true-false)

  const header = document.createElement('div'); // top row with the heading and column label
  header.className = 'tf-header'; // styled in style.css (.tf-header)

  const heading = document.createElement('h2'); // panel title
  heading.textContent = block.heading; // title words
  heading.className = 'tf-heading'; // styled in style.css (.tf-heading)
  header.appendChild(heading); // title goes on the left

  if (block.columnLabel) { // optional label above the checkboxes
    const label = document.createElement('div'); // label element
    label.className = 'tf-column-label'; // styled in style.css (.tf-column-label)
    label.textContent = block.columnLabel; // e.g. "TRUE   FALSE"
    header.appendChild(label); // label goes on the right
  } // end if

  wrapper.appendChild(header); // add the header row to the panel

  const rows = []; // remembers each row's checkboxes and correct answer
  const canWin = block.activityId !== undefined; // only activities with an id can be completed

  function allCorrect() { // true when every row has the right box checked
    return rows.every(r => (r.answer ? r.trueBox.checked : r.falseBox.checked)); // compare each row to its answer
  } // end of allCorrect

  function lockAll() { // disables every checkbox
    rows.forEach(r => { // for each row
      r.trueBox.disabled = true; // lock the TRUE box
      r.falseBox.disabled = true; // lock the FALSE box
    }); // end of row loop
  } // end of lockAll

  function showWin() { // shows the "Great Job" overlay
    lockAll(); // stop further changes
    wrapper.appendChild(createCompleteOverlay()); // overlay comes from progress.js
  } // end of showWin

  function checkWin() { // runs after every checkbox change
    if (!canWin || !allCorrect()) return; // do nothing until everything is right
    lockAll(); // lock the boxes
    completeActivity(block.activityId); // record the activity as done (progress.js)
    setTimeout(showWin, 600); // show the overlay shortly after
  } // end of checkWin

  block.questions.forEach((q, index) => { // build one row per question
    const row = document.createElement('div'); // the row container
    row.className = 'tf-row'; // styled in style.css (.tf-row)

    const number = document.createElement('div'); // numbered circle
    number.className = 'tf-number'; // styled in style.css (.tf-number)
    number.textContent = index + 1; // question number starting at 1
    row.appendChild(number); // number goes first

    const text = document.createElement('div'); // the statement
    text.className = 'tf-text'; // styled in style.css (.tf-text)
    text.textContent = q.text; // statement words
    row.appendChild(text); // statement goes in the middle

    const choices = document.createElement('div'); // holds the two checkboxes
    choices.className = 'tf-choices'; // styled in style.css (.tf-choices)

    const trueBox = document.createElement('input'); // TRUE checkbox
    trueBox.type = 'checkbox'; // make it a checkbox
    trueBox.className = 'tf-checkbox'; // styled in style.css (.tf-checkbox)

    const falseBox = document.createElement('input'); // FALSE checkbox
    falseBox.type = 'checkbox'; // make it a checkbox
    falseBox.className = 'tf-checkbox'; // styled in style.css (.tf-checkbox)

    trueBox.addEventListener('change', () => { // when TRUE is clicked
      if (trueBox.checked) falseBox.checked = false; // only one box may be checked
      checkWin(); // see if the whole panel is now correct
    }); // end of TRUE listener
    falseBox.addEventListener('change', () => { // when FALSE is clicked
      if (falseBox.checked) trueBox.checked = false; // only one box may be checked
      checkWin(); // see if the whole panel is now correct
    }); // end of FALSE listener

    rows.push({ trueBox, falseBox, answer: q.answer }); // remember this row for checking later

    choices.appendChild(trueBox); // TRUE box first
    choices.appendChild(falseBox); // FALSE box second
    row.appendChild(choices); // checkboxes go on the right

    wrapper.appendChild(row); // add the row to the panel
  }); // end of question loop

  if (canWin && isActivityComplete(block.activityId)) { // already finished earlier in this visit?
    rows.forEach(r => { // fill in the correct answers again
      r.trueBox.checked = r.answer; // check TRUE where the answer is true
      r.falseBox.checked = !r.answer; // check FALSE where the answer is false
    }); // end of row loop
    showWin(); // and show the overlay again
  } // end if

  return wrapper; // hand the panel back to renderBlock
} // end of renderTrueFalseBlock


/* =====================================================================
   5. WATER SAFETY PAGE BLOCKS  (first seen on the "water-safety" page)
   ===================================================================== */

/* ---------- helper: createFeedbackMark ----------
   Draws a green check or red X as an SVG. Used by click-regions and
   match-chain. Style: .feedback-mark in style.css. */
function createFeedbackMark(isCorrect) { // isCorrect picks check (true) or X (false)
  const svgNS = 'http://www.w3.org/2000/svg'; // required namespace for SVG elements
  const svg = document.createElementNS(svgNS, 'svg'); // the drawing canvas
  svg.setAttribute('viewBox', '0 0 100 100'); // internal drawing grid is 100 by 100
  svg.setAttribute('class', 'feedback-mark ' + (isCorrect ? 'feedback-check' : 'feedback-x')); // classes choose the color
  const path = document.createElementNS(svgNS, 'path'); // the line shape
  path.setAttribute('d', isCorrect ? 'M12 54 L38 80 L88 22' : 'M16 16 L84 84 M84 16 L16 84'); // check shape or X shape
  svg.appendChild(path); // put the shape in the canvas
  return svg; // caller positions it on the picture
} // end of createFeedbackMark

/* ---------- click-regions ----------
   A picture with invisible clickable areas ("targets"). Used for the
   "Spot the Differences" and "Water Safety" pictures.
   JSON options: image, targets [{ id, x, y, width, height, correct, rotation }]
   (all positions are percentages of the picture), activityId, hideTargets,
   shape ("ellipse"), feedback ("marks" = show check/X instead of circling),
   maxWrong (wrong picks allowed before a reset), parts + part (for pictures
   that are halves of one activity). */
function renderClickRegionsBlock(block) { // builds the clickable picture
  const wrapper = document.createElement('div'); // container that the targets are positioned inside
  wrapper.className = 'block-click-regions'; // styled in style.css (.block-click-regions)

  const useMarks = block.feedback === 'marks'; // true = show check/X marks; false = just circle the area
  const placed = new Map(); // hotspot -> mark that is currently on screen
  const correctHotspots = new Set(); // every hotspot that is a right answer
  const totalCorrect = block.targets.filter(t => t.correct === true).length; // how many right answers exist
  const canWin = block.activityId !== undefined && totalCorrect > 0; // needs an id and at least one right answer
  const isParted = block.parts !== undefined; // true when this picture is only one part of an activity
  let wrongPicks = 0; // how many wrong marks are on screen
  let locked = false; // true while clicks should be ignored

  if (block.hideTargets) { wrapper.classList.add('targets-hidden'); } // hide the red boxes until clicked
  if (block.shape === 'ellipse') { wrapper.classList.add('shape-ellipse'); } // draw targets as ovals

  const img = document.createElement('img'); // the picture itself
  img.src = block.image; // picture file path
  img.className = 'click-regions-img'; // styled in style.css (.click-regions-img)
  wrapper.appendChild(img); // add the picture first so targets sit on top

  function correctFound() { // counts right answers the reader has found
    let count = 0; // running total
    if (useMarks) { // marks mode: count placed marks that are on correct targets
      placed.forEach((mark, hotspot) => { if (correctHotspots.has(hotspot)) count++; }); // add one per correct mark
    } else { // circle mode: count circled correct targets
      correctHotspots.forEach(hotspot => { if (hotspot.classList.contains('circled')) count++; }); // add one per circled target
    } // end if/else
    return count; // the total
  } // end of correctFound

  function alreadyDone() { // true if this activity (or part) was finished earlier
    return isParted ? isPartComplete(block.activityId, block.part) : isActivityComplete(block.activityId); // part check or whole check (progress.js)
  } // end of alreadyDone

  function recordWin() { // saves the win in the progress tracker
    if (isParted) { // this is one half of a bigger activity
      completePart(block.activityId, block.part, block.parts); // mark just this part (activity finishes when all parts are done)
    } else { // a normal single-picture activity
      completeActivity(block.activityId); // mark the whole activity done
    } // end if/else
  } // end of recordWin

  function showWin() { // shows the "Great Job" overlay
    locked = true; // stop further clicks
    wrapper.appendChild(createCompleteOverlay()); // overlay comes from progress.js
  } // end of showWin

  function winActivity() { // called the moment the last right answer is found
    locked = true; // stop further clicks
    recordWin(); // save progress
    setTimeout(showWin, 900); // show the overlay after a short pause
  } // end of winActivity

  function resetSelections() { // clears everything after too many wrong picks
    locked = true; // ignore clicks while the marks flash
    placed.forEach(mark => mark.classList.add('feedback-flashing')); // make every mark blink
    setTimeout(() => { // after the blink finishes
      placed.forEach(mark => mark.remove()); // delete every mark from the picture
      placed.clear(); // forget them
      wrongPicks = 0; // reset the wrong count
      locked = false; // allow clicks again
    }, 1500); // blink lasts 1.5 seconds
  } // end of resetSelections

  block.targets.forEach(target => { // create one clickable area per target
    const hotspot = document.createElement('div'); // the clickable box
    hotspot.className = 'hotspot'; // styled in style.css (.hotspot)
    hotspot.style.left = target.x + '%'; // distance from the picture's left edge
    hotspot.style.top = target.y + '%'; // distance from the picture's top edge
    hotspot.style.width = target.width + '%'; // box width
    hotspot.style.height = target.height + '%'; // box height
    if (target.rotation) { hotspot.style.transform = `rotate(${target.rotation}deg)`; } // optional tilt in degrees
    if (target.correct === true) { correctHotspots.add(hotspot); } // remember right answers

    hotspot.addEventListener('click', () => { // runs when the reader clicks this area
      if (locked) return; // ignore clicks while locked

      if (!useMarks) { // circle mode
        hotspot.classList.toggle('circled'); // click again to un-circle
        if (canWin && correctFound() === totalCorrect) { winActivity(); } // won when every right answer is circled
        return; // done handling this click
      } // end circle mode

      if (placed.has(hotspot)) { // marks mode: clicking an already-marked spot removes its mark
        placed.get(hotspot).remove(); // delete the mark from the picture
        placed.delete(hotspot); // forget it
        return; // done handling this click
      } // end remove

      const isCorrect = target.correct === true; // is this a right answer?
      const mark = createFeedbackMark(isCorrect); // green check or red X
      mark.style.left = (target.x + target.width / 2) + '%'; // center the mark horizontally on the target
      mark.style.top = (target.y + target.height / 2) + '%'; // center the mark vertically on the target
      wrapper.appendChild(mark); // show it on the picture
      placed.set(hotspot, mark); // remember it

      if (!isCorrect) { // wrong answer
        wrongPicks++; // count it
        if (block.maxWrong !== undefined && wrongPicks > block.maxWrong) { resetSelections(); } // too many wrong: start over
        return; // done handling this click
      } // end wrong

      if (canWin && correctFound() === totalCorrect) { winActivity(); } // won when every right answer is found
    }); // end of click listener

    wrapper.appendChild(hotspot); // add the clickable area on top of the picture
  }); // end of target loop

  if (canWin && alreadyDone()) { showWin(); } // if already completed, show the overlay immediately

  return wrapper; // hand the picture back to renderBlock
} // end of renderClickRegionsBlock


/* =====================================================================
   6. WATER RESCUE PAGE BLOCKS  (first seen on the "water-rescue" page)
   ===================================================================== */

/* ---------- text-input ----------
   A question with a write-in box (one line, or several lines if "rows" > 1).
   What the reader types is remembered in answerStore.
   JSON options: prompt, id (needed to remember the answer), rows. */
function renderTextInputBlock(block) { // builds the question and answer box
  const wrapper = document.createElement('div'); // container for the question and box
  wrapper.className = 'block-text-input'; // styled in style.css (.block-text-input)

  const prompt = document.createElement('p'); // the question text
  prompt.className = 'block-paragraph'; // reuse paragraph styling (so it follows textScale)
  prompt.textContent = block.prompt; // question words
  wrapper.appendChild(prompt); // question goes above the box

  let field; // will be a <textarea> or an <input>
  if (block.rows && block.rows > 1) { // more than one row requested
    field = document.createElement('textarea'); // multi-line box
    field.rows = block.rows; // how many lines tall
  } else { // single line
    field = document.createElement('input'); // one-line box
    field.type = 'text'; // plain text
  } // end if/else
  field.className = 'ti-field'; // styled in style.css (.ti-field)

  if (block.id) { // only remember answers for blocks that have an id
    if (answerStore[block.id] !== undefined) { // something was typed earlier
      field.value = answerStore[block.id]; // put it back
    } // end if
    field.addEventListener('input', () => { // every keystroke
      answerStore[block.id] = field.value; // save the current text
    }); // end of listener
  } // end if

  wrapper.appendChild(field); // box goes below the question

  return wrapper; // hand the block back to renderBlock
} // end of renderTextInputBlock

/* ---------- helper: checkWord ----------
   Colors one word of the letter-fill block green (all right) or red (wrong)
   once every blank in that word has a letter. */
function checkWord(wordEl, inputs) { // wordEl = the word container, inputs = its blanks
  const filled = inputs.every(input => input.value !== ''); // every blank has a letter
  const correct = inputs.every(input => input.value === input.dataset.answer); // every letter matches its answer
  wordEl.classList.toggle('lf-correct', filled && correct); // green when finished and right
  wordEl.classList.toggle('lf-wrong', filled && !correct); // red when finished and wrong
} // end of checkWord

/* ---------- letter-fill ----------
   Words with missing letters; the reader types one letter per blank.
   JSON options: prompt, words [{ pattern: "WA_ER", answer: "WATER" }]
   (an underscore in pattern = a blank, a space = a gap between words),
   size (scales the whole thing), activityId. */
function renderLetterFillBlock(block) { // builds the fill-in-the-letters puzzle
  const wrapper = document.createElement('div'); // container
  wrapper.className = 'block-letter-fill'; // styled in style.css (.block-letter-fill)

  if (block.size) { // optional size multiplier
    wrapper.style.setProperty('--lf-scale', block.size); // CSS uses this to scale letters, boxes and gaps
  } // end if

  if (block.prompt) { // optional instruction line
    const prompt = document.createElement('p'); // instruction text
    prompt.className = 'block-paragraph'; // reuse paragraph styling
    prompt.textContent = block.prompt; // instruction words
    wrapper.appendChild(prompt); // goes above the words
  } // end if

  const wordsRow = document.createElement('div'); // wraps all the words
  wordsRow.className = 'lf-words'; // styled in style.css (.lf-words)
  const allInputs = []; // every blank on the block in reading order (used for auto-advance)
  const canWin = block.activityId !== undefined; // needs an id to count toward the checklist

  function allCorrect() { // true when every blank is right
    return allInputs.every(input => input.value === input.dataset.answer); // compare each blank to its answer
  } // end of allCorrect

  function showWin() { // locks the blanks and shows the overlay
    allInputs.forEach(input => { input.disabled = true; }); // stop further typing
    wrapper.appendChild(createCompleteOverlay()); // overlay comes from progress.js
  } // end of showWin

  function checkWin() { // runs after each letter is typed
    if (!canWin || !allCorrect()) return; // nothing to do until everything is right
    allInputs.forEach(input => { input.disabled = true; }); // lock the blanks
    completeActivity(block.activityId); // record the activity as done
    setTimeout(showWin, 700); // show the overlay shortly after
  } // end of checkWin

  block.words.forEach(word => { // build each word
    const wordEl = document.createElement('div'); // one word container
    wordEl.className = 'lf-word'; // styled in style.css (.lf-word)
    const wordInputs = []; // the blanks that belong to just this word

    for (let i = 0; i < word.pattern.length; i++) { // walk through each character in the pattern
      const ch = word.pattern[i]; // the current character

      if (ch === '_') { // an underscore is a blank to fill in
        const input = document.createElement('input'); // single-letter box
        input.type = 'text'; // plain text
        input.maxLength = 1; // only one letter allowed
        input.className = 'lf-input'; // styled in style.css (.lf-input)
        input.dataset.answer = word.answer[i].toUpperCase(); // store the right letter on the element
        wordInputs.push(input); // belongs to this word
        allInputs.push(input); // and to the whole block
        wordEl.appendChild(input); // show it
      } else if (ch === ' ') { // a space is a gap
        const gap = document.createElement('span'); // empty spacer
        gap.className = 'lf-gap'; // styled in style.css (.lf-gap)
        wordEl.appendChild(gap); // show it
      } else { // any other character is a printed letter
        const letter = document.createElement('span'); // fixed letter
        letter.className = 'lf-letter'; // styled in style.css (.lf-letter)
        letter.textContent = ch; // the letter
        wordEl.appendChild(letter); // show it
      } // end if/else chain
    } // end of character loop

    wordInputs.forEach(input => { // wire up typing for each blank
      input.addEventListener('input', () => { // when a letter is typed
        input.value = input.value.toUpperCase(); // always show capitals
        const index = allInputs.indexOf(input); // this blank's position in the whole block
        if (input.value && allInputs[index + 1]) allInputs[index + 1].focus(); // jump to the next blank
        checkWord(wordEl, wordInputs); // color the word if it is complete
        checkWin(); // see if the whole puzzle is solved
      }); // end of input listener

      input.addEventListener('keydown', e => { // when a key is pressed
        if (e.key === 'Backspace' && !input.value) { // backspace in an empty blank
          const index = allInputs.indexOf(input); // this blank's position
          if (allInputs[index - 1]) allInputs[index - 1].focus(); // move back one blank
        } // end if
      }); // end of keydown listener
    }); // end of blank loop

    wordsRow.appendChild(wordEl); // add the word to the row
  }); // end of word loop

  wrapper.appendChild(wordsRow); // add all words to the block

  if (canWin && isActivityComplete(block.activityId)) { // already finished earlier?
    allInputs.forEach(input => { input.value = input.dataset.answer; }); // fill in the right letters
    wordsRow.querySelectorAll('.lf-word').forEach(el => el.classList.add('lf-correct')); // color every word green
    showWin(); // and show the overlay again
  } // end if

  return wrapper; // hand the block back to renderBlock
} // end of renderLetterFillBlock


/* =====================================================================
   7. BICYCLE SAFETY PAGE BLOCKS  (first seen on the "bicycle-safety" page)
   ===================================================================== */

/* ---------- helper: midpoint ----------
   Returns the point halfway between points a and b ({x, y} objects). */
function midpoint(a, b) { // a and b are { x, y }
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; // average the x and y values
} // end of midpoint

/* ---------- helper: buildGuidePoints ----------
   Collects the points a path travels through: the start node, any control
   points written in the JSON edge, then the end node. */
function buildGuidePoints(edge, fromNode, toNode) { // edge = one path from the JSON
  const points = []; // middle points of the path

  if (edge.controlPoints && edge.controlPoints.length) { // edge lists several bend points
    edge.controlPoints.forEach(p => points.push(p)); // keep them in order
  } else if (edge.cx !== undefined && edge.cy !== undefined) { // edge lists one bend point
    points.push({ x: edge.cx, y: edge.cy }); // use it
  } // end if/else

  return [{ x: fromNode.x, y: fromNode.y }, ...points, { x: toNode.x, y: toNode.y }]; // start + bends + end
} // end of buildGuidePoints

/* ---------- helper: buildSegments ----------
   Turns guide points into smooth curve pieces (quadratic curves) so the
   token glides around corners instead of turning sharply. */
function buildSegments(guidePoints) { // guidePoints comes from buildGuidePoints
  const n = guidePoints.length; // how many points

  if (n === 2) { // straight path: only start and end
    const [p0, p1] = guidePoints; // split into the two points
    return [{ start: p0, control: midpoint(p0, p1), end: p1 }]; // one straight segment
  } // end if

  if (n === 3) { // one bend point
    return [{ start: guidePoints[0], control: guidePoints[1], end: guidePoints[2] }]; // one curved segment
  } // end if

  const segments = []; // several bends: build a chain of curves
  for (let i = 1; i < n - 1; i++) { // every middle point becomes a curve control point
    const start = i === 1 ? guidePoints[0] : midpoint(guidePoints[i - 1], guidePoints[i]); // curve starts at the previous midpoint
    const end = i === n - 2 ? guidePoints[n - 1] : midpoint(guidePoints[i], guidePoints[i + 1]); // curve ends at the next midpoint
    segments.push({ start, control: guidePoints[i], end }); // save this curve piece
  } // end of loop
  return segments; // the chain of curve pieces
} // end of buildSegments

/* ---------- path-graph ----------
   A picture of a trail with a ranger-hat token. At each junction the reader
   clicks a flashing arrow to choose a direction; the token glides along.
   JSON options: image, nodes [{ id, x, y, finish }], edges [{ from, to,
   label, arrowX, arrowY, arrowRotation, controlPoints / cx, cy }],
   startNode, activityId, and debug switches showAllNodes, showAllEdges,
   showAllChoiceArrows, previewAllArrows. */
function renderPathGraphBlock(block) { // builds the trail picture with the moving token
  const wrapper = document.createElement('div'); // container
  wrapper.className = 'block-path-graph'; // styled in style.css (.block-path-graph)

  const img = document.createElement('img'); // the trail picture
  img.src = block.image; // picture file path
  img.className = 'path-graph-img'; // styled in style.css (.path-graph-img)
  wrapper.appendChild(img); // picture goes first so everything sits on top

  const nodesById = {}; // quick lookup of nodes by their id
  block.nodes.forEach(node => { nodesById[node.id] = node; }); // fill the lookup

  let imageRatio = 1; // picture width divided by height (fixes arrow angles on wide pictures)

  function updateImageRatio() { // reads the picture's real size
    if (img.naturalWidth && img.naturalHeight) { // only once the picture has loaded
      imageRatio = img.naturalWidth / img.naturalHeight; // save the ratio
    } // end if
  } // end of updateImageRatio

  function getEdgesFrom(nodeId) { // all paths that leave a node
    return block.edges.filter(edge => edge.from === nodeId); // pick edges that start here
  } // end of getEdgesFrom

  function angleBetween(fromPoint, toPoint) { // direction from one point to another in degrees
    const dx = (toPoint.x - fromPoint.x) * imageRatio; // horizontal distance, corrected for picture shape
    const dy = toPoint.y - fromPoint.y; // vertical distance
    return Math.atan2(dy, dx) * (180 / Math.PI); // radians converted to degrees
  } // end of angleBetween

  function getArrowAngle(edge, fromNode, guidePoints) { // which way the arrow should point
    if (edge.arrowRotation !== undefined) { // JSON overrides the angle
      return edge.arrowRotation; // use it
    } // end if
    return angleBetween(fromNode, guidePoints[1]); // otherwise point toward the next guide point
  } // end of getArrowAngle

  function createArrowIcon(angleDeg, debugStyle) { // draws one arrow as an SVG
    const svgNS = 'http://www.w3.org/2000/svg'; // SVG namespace
    const svg = document.createElementNS(svgNS, 'svg'); // arrow canvas
    svg.setAttribute('viewBox', '0 0 24 24'); // internal 24 by 24 grid
    svg.classList.add('maze-arrow-floating'); // styled in style.css (.maze-arrow-floating, flashes)
    if (debugStyle) svg.classList.add('maze-arrow-floating-debug'); // debug arrows are faded and do not flash
    svg.style.transform = `rotate(${angleDeg}deg)`; // turn the arrow to point the right way

    const path = document.createElementNS(svgNS, 'path'); // the arrow lines
    path.setAttribute('d', 'M2 12 L18 12 M12 6 L18 12 L12 18'); // a shaft plus an arrow head
    svg.appendChild(path); // put the lines in the canvas
    return svg; // caller positions it
  } // end of createArrowIcon

  if (block.showAllNodes) { // DEBUG: show a dot on every junction
    block.nodes.forEach(node => { // each node
      const marker = document.createElement('div'); // dot element
      marker.className = 'maze-debug-node'; // styled in style.css (.maze-debug-node)
      marker.style.left = node.x + '%'; // horizontal position
      marker.style.top = node.y + '%'; // vertical position
      marker.title = node.id; // hover text shows the node id
      wrapper.appendChild(marker); // show it
    }); // end of node loop
  } // end if

  if (block.showAllEdges) { // DEBUG: draw every path as a pink curve
    const svgNS = 'http://www.w3.org/2000/svg'; // SVG namespace
    const svg = document.createElementNS(svgNS, 'svg'); // full-size drawing layer
    svg.setAttribute('viewBox', '0 0 100 100'); // grid matches percent positions
    svg.setAttribute('preserveAspectRatio', 'none'); // stretch to fit the picture
    svg.classList.add('maze-debug-edges'); // styled in style.css (.maze-debug-edges)

    block.edges.forEach(edge => { // each path
      const from = nodesById[edge.from]; // starting node
      const to = nodesById[edge.to]; // ending node
      if (!from || !to) return; // skip paths that point at missing nodes

      const guidePoints = buildGuidePoints(edge, from, to); // points along the path
      const segments = buildSegments(guidePoints); // curve pieces

      segments.forEach(seg => { // draw each curve piece
        const path = document.createElementNS(svgNS, 'path'); // curve element
        path.setAttribute('d', `M ${seg.start.x} ${seg.start.y} Q ${seg.control.x} ${seg.control.y}, ${seg.end.x} ${seg.end.y}`); // "move to start, quadratic curve to end"
        svg.appendChild(path); // add to the layer
      }); // end of segment loop

      guidePoints.slice(1, -1).forEach(cp => { // draw a dot on each bend point
        const dot = document.createElementNS(svgNS, 'circle'); // dot element
        dot.setAttribute('cx', cp.x); // dot center x
        dot.setAttribute('cy', cp.y); // dot center y
        dot.setAttribute('r', 0.6); // dot radius
        dot.classList.add('maze-debug-control-dot'); // styled in style.css (.maze-debug-control-dot)
        svg.appendChild(dot); // add to the layer
      }); // end of dot loop
    }); // end of edge loop

    wrapper.appendChild(svg); // show the debug layer
  } // end if

  if (block.showAllChoiceArrows) { // DEBUG: show every arrow at once (faded)
    block.nodes.forEach(node => { // each node
      getEdgesFrom(node.id).forEach(edge => { // each path leaving it
        const toNode = nodesById[edge.to]; // where the path ends
        const guidePoints = buildGuidePoints(edge, node, toNode); // points along the path
        const angle = getArrowAngle(edge, node, guidePoints); // which way to point
        const posX = edge.arrowX ?? node.x; // arrow x (JSON override or the node's x)
        const posY = edge.arrowY ?? node.y; // arrow y (JSON override or the node's y)

        const marker = document.createElement('div'); // arrow holder
        marker.className = 'maze-arrow-debug-marker'; // styled in style.css (.maze-arrow-debug-marker)
        marker.style.left = posX + '%'; // horizontal position
        marker.style.top = posY + '%'; // vertical position
        marker.title = `${edge.from} -> ${edge.to} (${edge.label || ''})`; // hover text describes the path
        marker.appendChild(createArrowIcon(angle, true)); // faded arrow inside the holder
        wrapper.appendChild(marker); // show it
      }); // end of edge loop
    }); // end of node loop
  } // end if

  if (block.previewAllArrows) { // DEBUG: show every arrow at once (full strength)
    block.nodes.forEach(node => { // each node
      getEdgesFrom(node.id).forEach(edge => { // each path leaving it
        const toNode = nodesById[edge.to]; // where the path ends
        const guidePoints = buildGuidePoints(edge, node, toNode); // points along the path
        const angle = getArrowAngle(edge, node, guidePoints); // which way to point
        const posX = edge.arrowX ?? node.x; // arrow x
        const posY = edge.arrowY ?? node.y; // arrow y

        const marker = document.createElement('div'); // arrow holder
        marker.className = 'maze-arrow-preview-marker'; // styled in style.css (.maze-arrow-preview-marker)
        marker.style.left = posX + '%'; // horizontal position
        marker.style.top = posY + '%'; // vertical position
        marker.title = `${edge.from} -> ${edge.to} (${edge.label || ''})`; // hover text describes the path
        marker.appendChild(createArrowIcon(angle, false)); // normal flashing arrow
        wrapper.appendChild(marker); // show it
      }); // end of edge loop
    }); // end of node loop
  } // end if

  const token = document.createElement('div'); // the ranger-hat marker that moves
  token.className = 'maze-token'; // styled in style.css (.maze-token)
  wrapper.appendChild(token); // show it

  const message = document.createElement('div'); // overlay used for the success message
  message.className = 'maze-message'; // styled in style.css (.maze-message, hidden while empty)
  wrapper.appendChild(message); // add it

  let currentNodeId = block.startNode; // which junction the token is standing on

  function positionToken(nodeId) { // jumps the token to a junction
    const node = nodesById[nodeId]; // find the node
    token.style.left = node.x + '%'; // horizontal position
    token.style.top = node.y + '%'; // vertical position
  } // end of positionToken

  function clearChoices() { // removes all clickable arrows
    wrapper.querySelectorAll('.maze-choice-btn').forEach(btn => btn.remove()); // delete each one
  } // end of clearChoices

  function renderChoices(nodeId) { // shows the clickable arrows for a junction
    clearChoices(); // remove old arrows first
    const fromNode = nodesById[nodeId]; // the junction

    getEdgesFrom(nodeId).forEach(edge => { // one arrow per path leaving it
      const toNode = nodesById[edge.to]; // where the path ends
      const guidePoints = buildGuidePoints(edge, fromNode, toNode); // points along the path
      const angle = getArrowAngle(edge, fromNode, guidePoints); // which way to point
      const posX = edge.arrowX ?? fromNode.x; // arrow x
      const posY = edge.arrowY ?? fromNode.y; // arrow y

      const btn = document.createElement('div'); // the clickable arrow
      btn.className = 'maze-choice-btn'; // styled in style.css (.maze-choice-btn)
      btn.style.left = posX + '%'; // horizontal position
      btn.style.top = posY + '%'; // vertical position
      btn.title = edge.label || ''; // hover text
      btn.appendChild(createArrowIcon(angle, false)); // the flashing arrow graphic
      btn.addEventListener('click', () => moveTo(edge)); // clicking sends the token along this path
      wrapper.appendChild(btn); // show it
    }); // end of edge loop
  } // end of renderChoices

  function animateSegment(fromPoint, controlPoint, toPoint, onComplete, duration) { // glides the token along ONE curve
    const startTime = performance.now(); // when the animation began

    function step(now) { // runs once per screen refresh
      const elapsed = now - startTime; // milliseconds since the start
      const t = Math.min(elapsed / duration, 1); // progress from 0 to 1
      const oneMinusT = 1 - t; // used by the curve formula

      const x = oneMinusT * oneMinusT * fromPoint.x // quadratic Bezier curve formula for x:
              + 2 * oneMinusT * t * controlPoint.x //   (1-t)^2 * start + 2(1-t)t * control
              + t * t * toPoint.x; //   + t^2 * end
      const y = oneMinusT * oneMinusT * fromPoint.y // same formula for y:
              + 2 * oneMinusT * t * controlPoint.y //   start, control, end
              + t * t * toPoint.y; //   weighted by t

      token.style.left = x + '%'; // move the token horizontally
      token.style.top = y + '%'; // move the token vertically

      if (t < 1) { // not at the end yet
        requestAnimationFrame(step); // schedule the next frame
      } else if (onComplete) { // finished
        onComplete(); // tell the caller
      } // end if/else
    } // end of step

    requestAnimationFrame(step); // start the animation
  } // end of animateSegment

  function animateAlongSegments(segments, onComplete, totalDuration = 1200) { // glides along a chain of curves
    const segDuration = totalDuration / segments.length; // each piece gets an equal share of the time
    let index = 0; // which piece is running

    function runSegment() { // starts the current piece
      const seg = segments[index]; // the piece
      animateSegment(seg.start, seg.control, seg.end, () => { // animate it, then:
        index++; // move to the next piece
        if (index < segments.length) { // more pieces left
          runSegment(); // start the next one
        } else if (onComplete) { // that was the last one
          onComplete(); // tell the caller
        } // end if/else
      }, segDuration); // duration for this piece
    } // end of runSegment

    runSegment(); // start with the first piece
  } // end of animateAlongSegments

  function moveTo(edge) { // the reader clicked an arrow
    const fromNode = nodesById[currentNodeId]; // where the token is now
    const toNode = nodesById[edge.to]; // where it is going
    const guidePoints = buildGuidePoints(edge, fromNode, toNode); // points along the path
    const segments = buildSegments(guidePoints); // curve pieces

    clearChoices(); // hide arrows while moving
    message.textContent = ''; // clear any message
    message.className = 'maze-message'; // reset message styling

    animateAlongSegments(segments, () => { // glide, then:
      currentNodeId = edge.to; // the token now stands on the new node

      if (toNode.finish) { // reached the end of the trail
        message.textContent = 'Great Job, Junior Ranger!'; // success text
        message.className = 'maze-message maze-message-success'; // show it in green
        completeActivity(block.activityId); // record the activity as done
        return; // no more arrows needed
      } // end if

      renderChoices(edge.to); // show the arrows for the new junction
    }); // end of glide callback
  } // end of moveTo

  function init() { // sets up the starting state
    updateImageRatio(); // read the picture shape for angle math
    positionToken(currentNodeId); // put the token on the start node
    renderChoices(currentNodeId); // show the first arrows
  } // end of init

  if (img.complete) { // picture is already loaded
    init(); // set up now
  } else { // picture still loading
    img.addEventListener('load', init); // set up once it finishes
  } // end if/else

  return wrapper; // hand the block back to renderBlock
} // end of renderPathGraphBlock


/* =====================================================================
   8. TREE ANATOMY PAGE BLOCKS  (first seen on the "tree-anatomy" page)
   ===================================================================== */

/* ---------- helper: normalizeAnswer ----------
   Makes typed answers easier to match: lowercase, no punctuation,
   single spaces, trimmed. "Red  Maple!" becomes "red maple". */
function normalizeAnswer(text) { // text = what was typed or stored
  return text.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim(); // lowercase, strip symbols, collapse spaces, trim ends
} // end of normalizeAnswer

/* ---------- label-diagram ----------
   A picture with write-in boxes placed on top of it (used for "label the
   tree parts" and "identify the leaves"). Boxes turn green when right.
   JSON options: image, fields [{ id, x, y, width, height, prefix, letter,
   suffix, align, inputWidth, answers[] }], notes [{ x, y, width, text }],
   lines [[x1, y1, x2, y2]], activityId. All positions are percentages. */
function renderLabelDiagramBlock(block) { // builds the labeling picture
  const svgNS = 'http://www.w3.org/2000/svg'; // SVG namespace for the lines layer
  const wrapper = document.createElement('div'); // container that everything is placed in
  wrapper.className = 'block-label-diagram'; // styled in style.css (.block-label-diagram)

  const img = document.createElement('img'); // the diagram picture
  img.src = block.image; // picture file path
  img.className = 'label-diagram-img'; // styled in style.css (.label-diagram-img)
  wrapper.appendChild(img); // picture goes first

  const svg = document.createElementNS(svgNS, 'svg'); // layer for pointer lines
  svg.setAttribute('viewBox', '0 0 100 100'); // grid matches percent positions
  svg.setAttribute('preserveAspectRatio', 'none'); // stretch to fit the picture
  svg.classList.add('label-diagram-lines'); // styled in style.css (.label-diagram-lines)
  (block.lines || []).forEach(line => { // draw each pointer line
    const el = document.createElementNS(svgNS, 'line'); // line element
    el.setAttribute('x1', line[0]); // start x
    el.setAttribute('y1', line[1]); // start y
    el.setAttribute('x2', line[2]); // end x
    el.setAttribute('y2', line[3]); // end y
    svg.appendChild(el); // add it to the layer
  }); // end of line loop
  wrapper.appendChild(svg); // show the lines layer

  (block.notes || []).forEach(note => { // fixed text notes printed on the picture
    const el = document.createElement('p'); // note element
    el.className = 'label-diagram-note'; // styled in style.css (.label-diagram-note)
    el.style.left = note.x + '%'; // horizontal position
    el.style.top = note.y + '%'; // vertical position
    el.style.width = note.width + '%'; // width of the text area
    el.textContent = note.text; // the note words
    wrapper.appendChild(el); // show it
  }); // end of note loop

  const canWin = block.activityId !== undefined; // needs an id to count toward the checklist
  const entries = []; // every write-in box with its data

  function storeKey(field) { // key used in answerStore for this box
    return block.activityId + ':' + field.id; // e.g. "tree-anatomy:cottonwood"
  } // end of storeKey

  function isCorrect(entry) { // does the typed text match any accepted answer?
    const typed = normalizeAnswer(entry.input.value); // clean up what was typed
    return entry.field.answers.some(answer => normalizeAnswer(answer) === typed); // compare against each accepted answer
  } // end of isCorrect

  function lockAll() { // disables every box
    entries.forEach(entry => { entry.input.disabled = true; }); // lock each input
  } // end of lockAll

  function showWin() { // locks the boxes and shows the overlay
    lockAll(); // stop further typing
    wrapper.appendChild(createCompleteOverlay()); // overlay comes from progress.js
  } // end of showWin

  function refresh(entry) { // updates one box's green color
    const correct = isCorrect(entry); // right or not
    entry.box.classList.toggle('ld-correct', correct); // green when right
    if (correct) entry.box.classList.remove('ld-wrong'); // never show red and green together
  } // end of refresh

  function checkWin() { // runs after each keystroke
    if (!canWin || !entries.every(isCorrect)) return; // wait until every box is right
    lockAll(); // lock the boxes
    completeActivity(block.activityId); // record the activity as done
    setTimeout(showWin, 700); // show the overlay shortly after
  } // end of checkWin

  block.fields.forEach(field => { // build one write-in box per field
    const box = document.createElement('label'); // wrapper positioned on the picture
    box.className = 'label-diagram-field' + (field.align === 'center' ? ' ld-centered' : ''); // optional centered style
    box.style.left = field.x + '%'; // horizontal position
    box.style.top = field.y + '%'; // vertical position
    box.style.width = field.width + '%'; // box width
    box.style.height = field.height + '%'; // box height

    if (field.prefix) { // optional fixed text before the box (like "A.")
      const prefix = document.createElement('span'); // prefix element
      prefix.className = field.letter ? 'ld-letter' : 'ld-text'; // bold letter style or normal text style
      prefix.textContent = field.prefix; // the prefix words
      box.appendChild(prefix); // goes before the input
    } // end if

    const input = document.createElement('input'); // the box the reader types in
    input.type = 'text'; // plain text
    input.className = 'ld-input'; // styled in style.css (.ld-input)
    input.autocomplete = 'off'; // no browser suggestions
    input.spellcheck = false; // no red squiggles
    if (field.inputWidth) input.style.width = field.inputWidth + 'cqw'; // optional fixed width (cqw = % of the diagram width)
    box.appendChild(input); // put the input in the wrapper

    if (field.suffix) { // optional fixed text after the box
      const suffix = document.createElement('span'); // suffix element
      suffix.className = 'ld-text'; // normal text style
      suffix.textContent = field.suffix; // the suffix words
      box.appendChild(suffix); // goes after the input
    } // end if

    const entry = { field, box, input }; // bundle everything about this box
    entries.push(entry); // remember it for checking

    const saved = answerStore[storeKey(field)]; // anything typed earlier?
    if (saved !== undefined) input.value = saved; // restore it

    input.addEventListener('input', () => { // every keystroke
      answerStore[storeKey(field)] = input.value; // save what was typed
      box.classList.remove('ld-wrong'); // clear the red state while typing
      refresh(entry); // update green state
      checkWin(); // see if all boxes are now right
    }); // end of input listener

    input.addEventListener('blur', () => { // when the reader leaves the box
      if (input.value.trim() !== '' && !isCorrect(entry)) box.classList.add('ld-wrong'); // show red if something wrong was typed
    }); // end of blur listener

    wrapper.appendChild(box); // show the box on the picture
  }); // end of field loop

  if (canWin && isActivityComplete(block.activityId)) { // already finished earlier?
    entries.forEach(entry => { entry.input.value = entry.field.answers[0]; }); // fill in the first accepted answer
    showWin(); // and show the overlay again
  } // end if

  entries.forEach(refresh); // set the starting green states (for restored answers)

  return wrapper; // hand the block back to renderBlock
} // end of renderLabelDiagramBlock


/* =====================================================================
   9. BALD EAGLES PAGE BLOCKS  (first seen on the "bald-eagles" page)
   ===================================================================== */

/* ---------- fact-nest ----------
   A picture of a nest with a text panel on top. The facts have blanks that
   the reader fills in with numbers. Each blank turns green when right.
   JSON options: image, title, width, facts [{ text: "... _____ ...",
   answer: "20" }], activityId. */
function renderFactNestBlock(block) { // builds the nest with fill-in facts
  const wrapper = document.createElement('div'); // container
  wrapper.className = 'block-fact-nest'; // styled in style.css (.block-fact-nest)
  if (block.width) wrapper.style.width = block.width + '%'; // optional custom width

  const img = document.createElement('img'); // the nest picture
  img.src = block.image; // picture file path
  img.className = 'fn-image'; // styled in style.css (.fn-image)
  wrapper.appendChild(img); // picture goes first

  const panel = document.createElement('div'); // text area laid over the nest
  panel.className = 'fn-panel'; // styled in style.css (.fn-panel)
  wrapper.appendChild(panel); // add it over the picture

  if (block.title) { // optional title inside the panel
    const title = document.createElement('h3'); // title element
    title.className = 'fn-title'; // styled in style.css (.fn-title)
    title.textContent = block.title; // title words
    panel.appendChild(title); // title goes at the top
  } // end if

  const inputs = []; // every blank, in order
  const canWin = block.activityId !== undefined; // needs an id to count toward the checklist

  function normalize(value) { // cleans up a typed number
    return value.replace(/,/g, '').trim(); // remove commas and spaces so "1,400" equals "1400"
  } // end of normalize

  function allCorrect() { // true when every blank is right
    return inputs.every(input => normalize(input.value) === input.dataset.answer); // compare each blank to its answer
  } // end of allCorrect

  function showWin() { // locks the blanks and shows the overlay
    inputs.forEach(input => { input.disabled = true; }); // stop further typing
    wrapper.appendChild(createCompleteOverlay()); // overlay comes from progress.js
  } // end of showWin

  function checkWin() { // runs after each keystroke
    if (!canWin || !allCorrect()) return; // wait until everything is right
    completeActivity(block.activityId); // record the activity as done
    setTimeout(showWin, 700); // show the overlay shortly after
  } // end of checkWin

  block.facts.forEach((fact, index) => { // build one line per fact
    const line = document.createElement('p'); // the fact's line
    line.className = 'fn-fact'; // styled in style.css (.fn-fact)
    line.appendChild(document.createTextNode((index + 1) + '. ')); // fact number

    const pieces = fact.text.split('_____'); // split the sentence at the blank marker
    line.appendChild(document.createTextNode(pieces[0])); // text before the blank

    const input = document.createElement('input'); // the blank
    input.type = 'text'; // plain text
    input.className = 'fn-input'; // styled in style.css (.fn-input)
    input.maxLength = fact.answer.length + 1; // allow one extra character of slack
    input.dataset.answer = fact.answer; // store the right answer on the element
    input.style.width = (fact.answer.length + 1.5) + 'ch'; // size the blank to the answer length (ch = width of a zero)
    input.addEventListener('input', () => { // every keystroke
      const correct = normalize(input.value) === input.dataset.answer; // right or not
      input.classList.toggle('fn-correct', correct); // green when right
      if (correct && inputs[index + 1]) inputs[index + 1].focus(); // jump to the next blank
      checkWin(); // see if all blanks are now right
    }); // end of input listener
    inputs.push(input); // remember it for checking
    line.appendChild(input); // show the blank in the sentence

    line.appendChild(document.createTextNode(pieces[1] || '')); // text after the blank
    panel.appendChild(line); // add the finished line to the panel
  }); // end of fact loop

  if (canWin && isActivityComplete(block.activityId)) { // already finished earlier?
    inputs.forEach(input => { // fill in every answer
      input.value = input.dataset.answer; // right answer
      input.classList.add('fn-correct'); // green
    }); // end of input loop
    showWin(); // and show the overlay again
  } // end if

  return wrapper; // hand the block back to renderBlock
} // end of renderFactNestBlock


/* =====================================================================
   10. ANIMAL TRACKS PAGE BLOCKS  (first seen on the "animal-tracks" page)
   ===================================================================== */

/* ---------- match-chain ----------
   Three pictures in a row (animals, names, tracks). The reader picks an
   animal, then its name, then its track. A full correct chain is locked in
   with check marks.
   JSON options: images { animals, names, tracks }, items [{ id, animal,
   name, track }] where each of those three is a { x, y, width, height }
   hotspot (percentages), activityId. */
function renderMatchChainBlock(block) { // builds the three-step matching game
  const wrapper = document.createElement('div'); // container
  wrapper.className = 'block-match-chain'; // styled in style.css (.block-match-chain)

  const total = block.items.length; // how many matches are needed
  const matched = new Set(chainStore[block.activityId] || []); // ids already matched (restored if the page re-rendered)
  let pickedAnimal = null; // the animal currently selected
  let pickedName = null; // the name currently selected

  const counter = document.createElement('p'); // "3 of 8 matched" text
  counter.className = 'mc-counter'; // styled in style.css (.mc-counter)
  wrapper.appendChild(counter); // goes at the top

  const stages = {}; // the three picture areas, keyed by 'animal' / 'name' / 'track'
  const hotspots = []; // every clickable area, for highlighting

  ['animal', 'name', 'track'].forEach(kind => { // build the three stages in order
    const stage = document.createElement('div'); // stage container
    stage.className = 'mc-stage'; // styled in style.css (.mc-stage)
    const img = document.createElement('img'); // the stage's picture
    img.src = block.images[kind + 's']; // picks images.animals / images.names / images.tracks
    img.className = 'mc-img'; // styled in style.css (.mc-img)
    stage.appendChild(img); // add the picture
    wrapper.appendChild(stage); // add the stage to the block
    stages[kind] = stage; // remember it
  }); // end of stage loop

  function updateCounter() { // refreshes the counter text
    counter.textContent = matched.size + ' of ' + total + ' matched'; // e.g. "3 of 8 matched"
  } // end of updateCounter

  function updateStages() { // dims the stages that cannot be used yet
    stages.name.classList.toggle('mc-locked', pickedAnimal === null); // names unlock after an animal is picked
    stages.track.classList.toggle('mc-locked', pickedName === null); // tracks unlock after a name is picked
  } // end of updateStages

  function updateHighlights() { // colors the selected and finished hotspots
    hotspots.forEach(h => { // each clickable area
      const done = matched.has(h.item.id); // is this item already matched?
      h.el.classList.toggle('mc-done', done); // finished items are whited out
      h.el.classList.toggle('mc-selected', // selected items get a blue outline
        !done && ((h.kind === 'animal' && h.item === pickedAnimal) || (h.kind === 'name' && h.item === pickedName))); // only the currently picked animal or name
    }); // end of hotspot loop
  } // end of updateHighlights

  function placeMark(kind, item, isCorrect, persist) { // puts a check or X on a stage
    const spot = item[kind]; // the hotspot rectangle for this item and stage
    const mark = createFeedbackMark(isCorrect); // green check or red X
    mark.style.left = (spot.x + spot.width / 2) + '%'; // center horizontally on the hotspot
    mark.style.top = (spot.y + spot.height / 2) + '%'; // center vertically on the hotspot
    stages[kind].appendChild(mark); // show it on the stage
    if (!persist) { // temporary marks (wrong answers)
      mark.classList.add('feedback-flashing'); // make it blink
      setTimeout(() => mark.remove(), 1500); // remove it after 1.5 seconds
    } // end if
  } // end of placeMark

  function showMatch(item) { // shows green checks on all three stages for a finished item
    ['animal', 'name', 'track'].forEach(kind => placeMark(kind, item, true, true)); // permanent checks
  } // end of showMatch

  function showWin() { // shows the "Great Job" overlay
    wrapper.appendChild(createCompleteOverlay()); // overlay comes from progress.js
  } // end of showWin

  function recordMatch(item) { // called when a full chain is correct
    matched.add(item.id); // remember it
    chainStore[block.activityId] = Array.from(matched); // save so a re-render can restore it
    showMatch(item); // show the checks
    updateCounter(); // update the counter text
    if (matched.size === total) { // that was the last match
      completeActivity(block.activityId); // record the activity as done
      setTimeout(showWin, 900); // show the overlay after a pause
    } // end if
  } // end of recordMatch

  function pickAnimal(item) { // the reader clicked an animal
    pickedAnimal = pickedAnimal === item ? null : item; // clicking the same animal again deselects it
    pickedName = null; // changing animals clears the name choice
    updateStages(); // update locked states
    updateHighlights(); // update outlines
  } // end of pickAnimal

  function pickName(item) { // the reader clicked a name
    if (pickedAnimal === null) return; // an animal must be chosen first
    if (item.id === pickedAnimal.id) { // name belongs to the chosen animal
      pickedName = item; // accept it
    } else { // wrong name
      pickedName = null; // reject it
      placeMark('name', item, false, false); // flash a red X
    } // end if/else
    updateStages(); // update locked states
    updateHighlights(); // update outlines
  } // end of pickName

  function pickTrack(item) { // the reader clicked a track
    if (pickedName === null) return; // a name must be chosen first
    if (item.id === pickedAnimal.id) { // track belongs to the chosen animal
      recordMatch(item); // lock in the full match
      pickedAnimal = null; // clear the choices for the next round
      pickedName = null; // clear the name choice
    } else { // wrong track
      placeMark('track', item, false, false); // flash a red X
    } // end if/else
    updateStages(); // update locked states
    updateHighlights(); // update outlines
  } // end of pickTrack

  const handlers = { animal: pickAnimal, name: pickName, track: pickTrack }; // which function handles each stage

  block.items.forEach(item => { // create clickable areas for every item
    ['animal', 'name', 'track'].forEach(kind => { // on each of the three stages
      const spot = item[kind]; // the hotspot rectangle
      const el = document.createElement('div'); // the clickable area
      el.className = 'mc-hotspot'; // styled in style.css (.mc-hotspot)
      el.style.left = spot.x + '%'; // horizontal position
      el.style.top = spot.y + '%'; // vertical position
      el.style.width = spot.width + '%'; // width
      el.style.height = spot.height + '%'; // height
      el.addEventListener('click', () => { // when clicked
        if (matched.has(item.id)) return; // finished items cannot be clicked
        if (stages[kind].classList.contains('mc-locked')) return; // locked stages ignore clicks
        handlers[kind](item); // run the matching handler
      }); // end of click listener
      stages[kind].appendChild(el); // place it on its stage
      hotspots.push({ el, item, kind }); // remember it for highlighting
    }); // end of stage loop
  }); // end of item loop

  matched.forEach(id => { // re-show checks for matches made before a re-render
    const item = block.items.find(entry => entry.id === id); // look up the item
    if (item) showMatch(item); // show its checks
  }); // end of restore loop

  if (isActivityComplete(block.activityId)) { // already finished earlier?
    block.items.forEach(item => { // show every item as matched
      if (!matched.has(item.id)) { // skip ones already shown
        matched.add(item.id); // mark matched
        showMatch(item); // show its checks
      } // end if
    }); // end of item loop
    showWin(); // and show the overlay again
  } // end if

  updateCounter(); // set the starting counter text
  updateStages(); // set the starting locked states
  updateHighlights(); // set the starting outlines

  return wrapper; // hand the block back to renderBlock
} // end of renderMatchChainBlock


/* =====================================================================
   11. INVASIVE SPECIES PAGE BLOCKS  (first seen on the "invasive-species" page)
   ===================================================================== */

/* ---------- float-wrap ----------
   A picture floated to the left with other blocks (paragraphs, columns)
   wrapping around it.
   JSON options: image, imageWidth (percent, default 30), children (array of blocks). */
function renderFloatWrapBlock(block) { // builds the floated picture with wrapping content
  const wrapper = document.createElement('div'); // container
  wrapper.className = 'block-float-wrap'; // styled in style.css (.block-float-wrap)

  const img = document.createElement('img'); // the floated picture
  img.src = block.image; // picture file path
  img.className = 'fw-image'; // styled in style.css (.fw-image, floats left)
  img.style.width = (block.imageWidth || 30) + '%'; // width as a percent (30 if not set)
  wrapper.appendChild(img); // picture goes first so text flows beside it

  (block.children || []).forEach(child => { // build each wrapped block
    wrapper.appendChild(renderBlock(child)); // add it next to the picture
  }); // end of child loop

  return wrapper; // hand the block back to renderBlock
} // end of renderFloatWrapBlock


/* =====================================================================
   12. RIGHT CHOICES PAGE BLOCKS  (first seen on the "right-choices" page)
   ===================================================================== */

/* ---------- helper: polygonCentroid ----------
   Finds the center of a polygon given as [[x, y], ...] (simple average). */
function polygonCentroid(points) { // points = list of [x, y] pairs
  let x = 0; // running total of x values
  let y = 0; // running total of y values
  points.forEach(p => { // add up every point
    x += p[0]; // add this point's x
    y += p[1]; // add this point's y
  }); // end of loop
  return [x / points.length, y / points.length]; // average = center
} // end of polygonCentroid

/* ---------- route-maze ----------
   A maze picture with questions. At each question the reader clicks an
   arrow answer; the ranger-hat token travels along that route. A wrong
   answer ends at a red ring and the token travels back; the right answer
   continues to the next question.
   JSON options: image, speed, start (first question id), questions [{ id,
   hub: [x, y], answers: [{ arrow: [[x, y], ...polygon], route: [[x, y],
   ...], correct, next }] }] (next is a question id or "finish"),
   activityId. Positions are percentages. */
function renderRouteMazeBlock(block) { // builds the question maze
  const svgNS = 'http://www.w3.org/2000/svg'; // SVG namespace for the arrow layer
  const speed = block.speed || 40; // travel speed in percent-of-picture per second

  const wrapper = document.createElement('div'); // container
  wrapper.className = 'block-route-maze'; // styled in style.css (.block-route-maze)

  const img = document.createElement('img'); // the maze picture
  img.src = block.image; // picture file path
  img.className = 'route-maze-img'; // styled in style.css (.route-maze-img)
  wrapper.appendChild(img); // picture goes first

  const overlay = document.createElementNS(svgNS, 'svg'); // layer that holds the clickable arrows
  overlay.setAttribute('viewBox', '0 0 100 100'); // grid matches percent positions
  overlay.setAttribute('preserveAspectRatio', 'none'); // stretch to fit the picture
  overlay.classList.add('route-maze-overlay'); // styled in style.css (.route-maze-overlay)
  wrapper.appendChild(overlay); // add the layer

  const token = document.createElement('div'); // the ranger-hat marker that moves
  token.className = 'maze-token'; // styled in style.css (.maze-token)
  wrapper.appendChild(token); // add it

  const ring = document.createElement('div'); // red ring that pulses where a wrong route ends
  ring.className = 'maze-stop-ring'; // styled in style.css (.maze-stop-ring)
  wrapper.appendChild(ring); // add it

  const message = document.createElement('div'); // overlay used for the success message
  message.className = 'maze-message'; // styled in style.css (.maze-message, hidden while empty)
  wrapper.appendChild(message); // add it

  const questions = {}; // quick lookup of questions by id
  block.questions.forEach(q => { questions[q.id] = q; }); // fill the lookup

  function placeToken(point) { // jumps the token to [x, y]
    token.style.left = point[0] + '%'; // horizontal position
    token.style.top = point[1] + '%'; // vertical position
  } // end of placeToken

  function clearArrows() { // removes all answer arrows
    while (overlay.firstChild) overlay.removeChild(overlay.firstChild); // delete children until none are left
  } // end of clearArrows

  function showArrows(questionId) { // draws the answer arrows for one question
    clearArrows(); // remove old arrows first
    const question = questions[questionId]; // the question to show

    question.answers.forEach(answer => { // one arrow per answer
      const pointsAttr = answer.arrow.map(p => p[0] + ',' + p[1]).join(' '); // polygon points as "x,y x,y ..."

      const group = document.createElementNS(svgNS, 'g'); // groups the visible arrow and its click area
      group.classList.add('rm-arrow'); // styled in style.css (.rm-arrow)

      const shape = document.createElementNS(svgNS, 'polygon'); // the visible flashing arrow
      shape.setAttribute('points', pointsAttr); // arrow outline
      shape.classList.add('rm-arrow-shape'); // styled in style.css (.rm-arrow-shape)
      group.appendChild(shape); // add it to the group

      const hit = document.createElementNS(svgNS, 'polygon'); // invisible, slightly fatter click area
      hit.setAttribute('points', pointsAttr); // same outline
      hit.classList.add('rm-arrow-hit'); // styled in style.css (.rm-arrow-hit)
      group.appendChild(hit); // add it to the group

      group.addEventListener('click', () => choose(question, answer)); // clicking picks this answer
      overlay.appendChild(group); // show the arrow
    }); // end of answer loop
  } // end of showArrows

  function travelAlong(points, onDone) { // glides the token along a list of [x, y] points
    const ratio = img.naturalWidth && img.naturalHeight ? img.naturalWidth / img.naturalHeight : 1; // picture shape, so distances are measured correctly
    const lengths = []; // length of each leg between points
    let total = 0; // total route length

    for (let i = 1; i < points.length; i++) { // measure each leg
      const dx = points[i][0] - points[i - 1][0]; // horizontal distance
      const dy = (points[i][1] - points[i - 1][1]) / ratio; // vertical distance, corrected for picture shape
      const length = Math.hypot(dx, dy); // straight-line length of the leg
      lengths.push(length); // save it
      total += length; // add to the total
    } // end of loop

    if (total === 0) { // nothing to travel
      onDone(); // finish right away
      return; // stop
    } // end if

    const duration = (total / speed) * 1000; // travel time in milliseconds
    const startTime = performance.now(); // when the animation began

    function step(now) { // runs once per screen refresh
      const t = Math.min((now - startTime) / duration, 1); // progress from 0 to 1
      let remaining = t * total; // distance covered so far
      let i = 0; // which leg the token is on

      while (i < lengths.length - 1 && remaining > lengths[i]) { // skip past finished legs
        remaining -= lengths[i]; // subtract the finished leg
        i++; // move to the next leg
      } // end of while

      const f = lengths[i] === 0 ? 1 : Math.min(remaining / lengths[i], 1); // fraction of the current leg completed
      placeToken([ // move the token to the interpolated position
        points[i][0] + (points[i + 1][0] - points[i][0]) * f, // x between the leg's two points
        points[i][1] + (points[i + 1][1] - points[i][1]) * f // y between the leg's two points
      ]); // end of placeToken

      if (t < 1) { // not at the end yet
        requestAnimationFrame(step); // schedule the next frame
      } else { // finished
        onDone(); // tell the caller
      } // end if/else
    } // end of step

    requestAnimationFrame(step); // start the animation
  } // end of travelAlong

  function showSuccess() { // shows the win message
    message.textContent = 'Great Job, Junior Ranger!'; // success text
    message.className = 'maze-message maze-message-success'; // show it in green
    completeActivity(block.activityId); // record the activity as done
  } // end of showSuccess

  function choose(question, answer) { // the reader clicked an answer arrow
    clearArrows(); // hide the arrows while the token moves
    const outbound = [question.hub, polygonCentroid(answer.arrow), ...answer.route]; // route: hub -> arrow center -> the answer's route points

    if (answer.correct) { // right answer
      const trip = answer.next === 'finish' ? outbound : [...outbound, questions[answer.next].hub]; // continue to the next question's hub unless finished
      travelAlong(trip, () => { // travel, then:
        if (answer.next === 'finish') { // that was the last question
          showSuccess(); // show the win message
        } else { // more questions
          showArrows(answer.next); // show the next question's arrows
        } // end if/else
      }); // end of travel callback
      return; // done handling the right answer
    } // end if

    travelAlong(outbound, () => { // wrong answer: travel out, then:
      const end = outbound[outbound.length - 1]; // where the wrong route ends
      ring.style.left = end[0] + '%'; // place the ring horizontally
      ring.style.top = end[1] + '%'; // place the ring vertically
      ring.classList.remove('maze-stop-ring-active'); // reset the pulse animation
      void ring.offsetWidth; // force the browser to notice the reset (so the animation can restart)
      ring.classList.add('maze-stop-ring-active'); // play the pulse animation

      setTimeout(() => { // wait for the pulse
        travelAlong([...outbound].reverse(), () => showArrows(question.id)); // travel back, then show the same question again
      }, 1200); // pulse lasts 1.2 seconds
    }); // end of wrong-answer travel
  } // end of choose

  placeToken(questions[block.start].hub); // start the token on the first question's hub

  if (isActivityComplete(block.activityId)) { // already finished earlier?
    showSuccess(); // show the win message again
  } else { // otherwise
    showArrows(block.start); // show the first question's arrows
  } // end if/else

  return wrapper; // hand the block back to renderBlock
} // end of renderRouteMazeBlock


/* =====================================================================
   13. CERTIFICATE PAGE BLOCKS  (first seen on the "certificate" page)
   ===================================================================== */

/* ---------- certificate ----------
   Lets the reader type a name and date, previews them on the certificate
   picture, and downloads a filled-in PDF made with the pdf-lib library
   (loaded from a CDN in index.html as the global PDFLib).
   JSON options: image (preview picture), pdf (blank certificate PDF),
   fileName, nameLine { x, y, length } (where the name goes in PDF units),
   signature { text, x, y, length, size } (the pre-printed "Ranger Buck"). */
function renderCertificateBlock(block) { // builds the certificate form and preview
  const wrapper = document.createElement('div'); // container
  wrapper.className = 'block-certificate'; // styled in style.css (.block-certificate)

  const controls = document.createElement('div'); // row holding the inputs and the button
  controls.className = 'cert-controls'; // styled in style.css (.cert-controls)

  function makeField(labelText, placeholder, extraClass) { // builds one labeled text box
    const label = document.createElement('label'); // label wraps the text and the box
    label.className = 'cert-field ' + extraClass; // styled in style.css (.cert-field plus .cert-name or .cert-date)
    const span = document.createElement('span'); // the label words
    span.textContent = labelText; // e.g. "Your Name"
    const input = document.createElement('input'); // the text box
    input.type = 'text'; // plain text
    input.placeholder = placeholder; // gray hint text
    input.autocomplete = 'off'; // no browser suggestions
    input.maxLength = 40; // limit the length so it fits on the certificate
    label.appendChild(span); // label words first
    label.appendChild(input); // box below them
    controls.appendChild(label); // add to the controls row
    return input; // caller needs the input to read its value
  } // end of makeField

  const nameInput = makeField('Your Name', 'First and last name', 'cert-name'); // name box
  const dateInput = makeField('Date', 'XX/XX/XXXX', 'cert-date'); // date box

  const button = document.createElement('button'); // the download button
  button.type = 'button'; // not a form submit button
  button.className = 'cert-button'; // styled in style.css (.cert-button)
  button.textContent = 'Download Certificate'; // button label
  controls.appendChild(button); // add to the controls row
  wrapper.appendChild(controls); // controls go above the preview

  const nameLine = block.nameLine || { x: 417.5, y: 228.5, length: 160 }; // where the name is written on the PDF (PDF points)
  const dateLine = { x: 552.5, y: 217.5, length: 125 }; // where the date is written on the PDF (PDF points)

  const preview = document.createElement('div'); // box that holds the picture and the typed text
  preview.className = 'cert-preview'; // styled in style.css (.cert-preview)

  const img = document.createElement('img'); // the certificate picture
  img.src = block.image; // picture file path
  img.className = 'cert-image'; // styled in style.css (.cert-image)
  preview.appendChild(img); // picture goes first

  const nameText = document.createElement('div'); // live preview of the typed name
  nameText.className = 'cert-overlay cert-overlay-name'; // styled in style.css (.cert-overlay-name)
  preview.appendChild(nameText); // placed over the picture

  const dateText = document.createElement('div'); // live preview of the typed date
  dateText.className = 'cert-overlay cert-overlay-date'; // styled in style.css (.cert-overlay-date)
  preview.appendChild(dateText); // placed over the picture

  if (block.signature) { // the ranger signature is optional
    const signatureText = document.createElement('div'); // preview of the signature
    signatureText.className = 'cert-overlay cert-overlay-signature'; // styled in style.css (.cert-overlay-signature)
    signatureText.textContent = block.signature.text; // the signature words
    preview.appendChild(signatureText); // placed over the picture
  } // end if

  wrapper.appendChild(preview); // preview goes below the controls

  nameInput.addEventListener('input', () => { nameText.textContent = nameInput.value; }); // mirror the typed name onto the preview
  dateInput.addEventListener('input', () => { dateText.textContent = dateInput.value; }); // mirror the typed date onto the preview

  function drawLine(page, font, text, line, maxSize) { // writes centered text onto the PDF
    const width = font.widthOfTextAtSize(text, maxSize); // how wide the text would be at full size
    const size = width > line.length ? maxSize * line.length / width : maxSize; // shrink the text if it is too long for the line
    const offset = (line.length - font.widthOfTextAtSize(text, size)) / 2; // space to leave so the text is centered
    page.drawText(text, { // pdf-lib call that writes the text
      x: line.x, // horizontal position on the page
      y: line.y + offset, // vertical position (page is rotated, so y runs along the text)
      size: size, // final font size
      font: font, // which font to use
      color: PDFLib.rgb(0.1, 0.1, 0.25), // dark navy ink
      rotate: PDFLib.degrees(90) // turn the text 90 degrees to match the rotated page
    }); // end of drawText
  } // end of drawLine

  async function download() { // runs when the button is clicked
    const name = nameInput.value.trim(); // typed name without extra spaces
    if (!name) { // a name is required
      nameInput.focus(); // put the cursor in the name box
      showNotice('Type your name first.'); // show a message under the book (progress.js)
      return; // stop
    } // end if

    button.disabled = true; // prevent double clicks while working
    try { // PDF work can fail (for example on unsupported characters)
      const bytes = await fetch(block.pdf).then(r => r.arrayBuffer()); // download the blank certificate PDF
      const doc = await PDFLib.PDFDocument.load(bytes); // open it with pdf-lib
      const page = doc.getPage(0); // the certificate is page one
      const font = await doc.embedFont(PDFLib.StandardFonts.TimesRomanItalic); // italic serif font for name and date

      drawLine(page, font, name, nameLine, 18); // write the name (up to 18 pt)
      if (dateInput.value.trim()) { // the date is optional
        drawLine(page, font, dateInput.value.trim(), dateLine, 12); // write the date (up to 12 pt)
      } // end if
      if (block.signature) { // write the ranger signature if the JSON has one
        const signatureFont = await doc.embedFont(PDFLib.StandardFonts.TimesRomanBoldItalic); // bold italic font for the signature
        drawLine(page, signatureFont, block.signature.text, block.signature, block.signature.size || 20); // write it (20 pt unless "size" is set)
      } // end if
      page.setRotation(PDFLib.degrees(90)); // rotate the page last so it opens in landscape

      const blob = new Blob([await doc.save()], { type: 'application/pdf' }); // package the finished PDF as a file
      const link = document.createElement('a'); // temporary download link
      link.href = URL.createObjectURL(blob); // point it at the file in memory
      link.download = block.fileName || 'Junior-Ranger-Certificate.pdf'; // the saved file name
      link.click(); // trigger the download
      setTimeout(() => URL.revokeObjectURL(link.href), 1000); // free the memory a second later

      nameInput.value = ''; // clear the name box (the name is not stored anywhere)
      dateInput.value = ''; // clear the date box
      nameText.textContent = ''; // clear the name preview
      dateText.textContent = ''; // clear the date preview
    } catch (error) { // something went wrong while making the PDF
      showNotice('Please use letters, numbers, and basic punctuation only.'); // the standard fonts only support basic characters
    } // end of try/catch
    button.disabled = false; // allow another download
  } // end of download

  button.addEventListener('click', download); // clicking the button starts the download

  return wrapper; // hand the block back to renderBlock
} // end of renderCertificateBlock

/* ---------- speech-bubble ----------
   A cartoon speech bubble with an optional title and text.
   JSON options: title, text. */
function renderSpeechBubbleBlock(block) { // builds the speech bubble
  const bubble = document.createElement('div'); // the bubble
  bubble.className = 'block-speech-bubble'; // styled in style.css (.block-speech-bubble, tail drawn by ::before)

  if (block.title) { // optional title
    const title = document.createElement('h3'); // title element
    title.className = 'sb-title'; // styled in style.css (.sb-title)
    title.textContent = block.title; // title words
    bubble.appendChild(title); // title goes first
  } // end if

  const text = document.createElement('p'); // the bubble text
  text.className = 'sb-text'; // styled in style.css (.sb-text, follows textScale)
  text.textContent = block.text; // the words
  bubble.appendChild(text); // add to the bubble

  return bubble; // hand the bubble back to renderBlock
} // end of renderSpeechBubbleBlock