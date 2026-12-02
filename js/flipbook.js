/* =====================================================================
   flipbook.js  -  THE BOOK ITSELF
   ---------------------------------------------------------------------
   Loads data/pages.json, builds one page element per entry, fills each
   page with blocks (using the render___Block functions in blocks.js),
   hands the pages to the StPageFlip library for the page-turn effect,
   scales the pages to fit the window, and wires up the Prev/Next buttons.
   Loaded LAST (see index.html), so it can use everything from
   progress.js and blocks.js.
   ===================================================================== */

/* =====================================================================
   1. ROOT - SHARED STATE AND SETTINGS
   ===================================================================== */
let pagesJsonData = []; // the pages array loaded from data/pages.json
let currentPageIndex = 0; // index of the left page of the spread now showing
let pageFlip = null; // the StPageFlip object (created in buildFlipbook)
let certificateOpen = false; // true once the certificate page has been drawn in its unlocked state
let lastCompletedCount = -1; // activity count the last time dynamic pages were redrawn
let lastCertificateState = null; // unlock state the last time dynamic pages were redrawn

const pageContents = []; // for each page: the .page-blocks element that holds its blocks
const pageSheets = []; // for each page: the .page-sheet element that gets scaled

const DESIGN_WIDTH = 700; // page width (px) the layout is designed for; lower = everything bigger
const MIN_SCALE = 0.9; // never scale pages smaller than 90% of the design size (keeps text readable)

const DEFAULT_LOCKED_BLOCKS = [ // what the certificate page shows while locked, unless the page defines "lockedBlocks"
  { type: 'heading', text: 'Junior Ranger Certificate' }, // title
  { type: 'unlock-notice', text: 'Complete {remaining} more {activities} to unlock your Junior Ranger Certificate.' } // counter + message
]; // end of DEFAULT_LOCKED_BLOCKS

/* =====================================================================
   2. STARTUP - LOAD THE JSON AND BUILD THE BOOK
   ===================================================================== */
async function loadPages() { // runs once when the page loads
  const response = await fetch('data/pages.json'); // download the page data
  pagesJsonData = await response.json(); // turn it into a JavaScript array
  buildFlipbook(); // create the book from that data
} // end of loadPages

function buildFlipbook() { // creates every page element and starts StPageFlip
  const container = document.getElementById('flipbook'); // the empty div in index.html
  const pageElements = []; // the page elements handed to StPageFlip

  pagesJsonData.forEach((page, index) => { // one pass per page in the JSON
    const pageEl = document.createElement('div'); // the page StPageFlip will flip
    pageEl.className = 'page-flip-page'; // styled in style.css (.page-flip-page)

    const sheet = document.createElement('div'); // inner layer that gets scaled to fit the window
    sheet.className = 'page-sheet'; // styled in style.css (.page-sheet)

    const content = document.createElement('div'); // holds this page's blocks
    content.className = 'page-blocks'; // styled in style.css (.page-blocks)

    sheet.appendChild(content); // content lives inside the sheet
    pageEl.appendChild(sheet); // sheet lives inside the page
    container.appendChild(pageEl); // page goes into the book container

    pageElements.push(pageEl); // list for StPageFlip
    pageSheets.push(sheet); // list for scaling
    pageContents.push(content); // list for filling and refilling
    fillPage(index); // put this page's blocks inside it
  }); // end of page loop

  pageFlip = new St.PageFlip(container, { // create the page-flip engine (St comes from js/page-flip.browser.js)
    width: 550, // base page width the library starts from
    height: 711, // base page height (keeps the book's proportions)
    size: 'stretch', // let the book stretch to fill its container
    minWidth: 300, // smallest page width allowed
    maxWidth: 3000, // largest page width allowed
    minHeight: 388, // smallest page height allowed
    maxHeight: 3900, // largest page height allowed
    usePortrait: true, // show one page at a time on narrow screens
    showCover: true, // first page is a single cover
    useMouseEvents: false, // pages turn with the buttons only (so clicking activities does not flip pages)
    showPageCorners: false, // no curled-corner hint
    disableFlipByClick: false, // (kept at the library default)
    flippingTime: 800 // page-turn animation time in milliseconds
  }); // end of StPageFlip options

  pageFlip.on('flip', onSpreadShown); // after every page turn
  pageFlip.on('init', () => { // when the book first appears
    applyPageScale(); // size the pages to fit
    onSpreadShown(); // set up the first spread
  }); // end of init listener
  pageFlip.on('changeOrientation', applyPageScale); // re-fit when switching between one-page and two-page view
  pageFlip.on('update', applyPageScale); // re-fit whenever the library re-measures

  pageFlip.loadFromHTML(pageElements); // hand the pages to the library

  window.addEventListener('resize', () => requestAnimationFrame(applyPageScale)); // re-fit when the window changes size
  updateProgressUI(); // set the starting button text
} // end of buildFlipbook

/* =====================================================================
   3. PAGE CONTENT - FILLING PAGES WITH BLOCKS
   ===================================================================== */
function isCertificatePage(page) { // is this the certificate page?
  return page.id === PROGRESS_SETTINGS.certificatePageId; // compare ids (setting is in progress.js)
} // end of isCertificatePage

function isPageLocked(page) { // should this page currently show its locked version?
  return isCertificatePage(page) && PROGRESS_SETTINGS.lockCertificate && !certificateUnlocked(); // only the certificate can be locked
} // end of isPageLocked

function blocksForPage(page) { // which blocks to draw for a page right now
  if (isPageLocked(page)) return page.lockedBlocks || DEFAULT_LOCKED_BLOCKS; // locked version
  return page.blocks; // normal version
} // end of blocksForPage

function fillPage(index) { // (re)draws one page's blocks
  const page = pagesJsonData[index]; // the page's JSON
  const content = pageContents[index]; // the element to fill

  content.innerHTML = ''; // empty it first (this also lets us redraw)
  content.style.setProperty('--text-scale', page.textScale ?? 1); // per-page text size multiplier read by style.css

  blocksForPage(page).forEach(block => { // draw each block in order
    const el = renderBlock(block); // build it
    if (el) content.appendChild(el); // add it unless the type was unknown
  }); // end of block loop

  if (isCertificatePage(page)) certificateOpen = !isPageLocked(page); // remember which version of the certificate page is showing
} // end of fillPage

function refreshDynamicPages() { // redraws the pages that depend on progress
  const completed = progress.completed.size; // activities finished so far
  const unlocked = certificateUnlocked(); // is the certificate unlocked?
  if (completed === lastCompletedCount && unlocked === lastCertificateState) return; // nothing changed, so do nothing
  lastCompletedCount = completed; // remember the new count
  lastCertificateState = unlocked; // remember the new state

  pagesJsonData.forEach((page, index) => { // check every page
    if (!pageContents[index]) return; // skip pages that are not built yet
    if (findBlockOfType(page.blocks, 'checklist')) { // the checklist page shows progress
      fillPage(index); // redraw it
    } else if (isCertificatePage(page) && (isPageLocked(page) || !certificateOpen)) { // the certificate page must switch between locked and unlocked
      fillPage(index); // redraw it
    } // end if/else
  }); // end of page loop
} // end of refreshDynamicPages

/* =====================================================================
   4. BLOCK DISPATCHER  (listed in the order blocks first appear in the book)
   ===================================================================== */
function renderBlock(block) { // turns one JSON block into an HTML element
  switch (block.type) { // pick the renderer by the block's "type"
    case 'columns': // cover page
      return renderColumnsBlock(block); // blocks.js section 1
    case 'image': // cover page
      return renderImageBlock(block); // blocks.js section 1
    case 'heading': // cover page
      return renderHeadingBlock(block); // blocks.js section 1
    case 'paragraph': // checklist page
      return renderParagraphBlock(block); // blocks.js section 2
    case 'checklist': // checklist page
      return renderChecklistBlock(block); // blocks.js section 2
    case 'subheading': // checklist page
      return renderSubheadingBlock(block); // blocks.js section 2
    case 'text-with-image': // waterways page
      return renderTextWithImageBlock(block); // blocks.js section 3
    case 'true-false': // history page
      return renderTrueFalseBlock(block); // blocks.js section 4
    case 'click-regions': // water safety page
      return renderClickRegionsBlock(block); // blocks.js section 5
    case 'text-input': // water rescue page
      return renderTextInputBlock(block); // blocks.js section 6
    case 'letter-fill': // water rescue page
      return renderLetterFillBlock(block); // blocks.js section 6
    case 'path-graph': // bicycle safety page
      return renderPathGraphBlock(block); // blocks.js section 7
    case 'label-diagram': // tree anatomy page
      return renderLabelDiagramBlock(block); // blocks.js section 8
    case 'fact-nest': // bald eagles page
      return renderFactNestBlock(block); // blocks.js section 9
    case 'match-chain': // animal tracks page
      return renderMatchChainBlock(block); // blocks.js section 10
    case 'float-wrap': // invasive species page
      return renderFloatWrapBlock(block); // blocks.js section 11
    case 'route-maze': // right choices page
      return renderRouteMazeBlock(block); // blocks.js section 12
    case 'certificate': // certificate page
      return renderCertificateBlock(block); // blocks.js section 13
    case 'speech-bubble': // certificate page
      return renderSpeechBubbleBlock(block); // blocks.js section 13
    case 'unlock-notice': // certificate page while locked
      return renderUnlockNoticeBlock(block); // defined just below in this file
    default: // any type not listed above
      console.warn('Unknown block type:', block.type); // log it for debugging
      return null; // draw nothing
  } // end of switch
} // end of renderBlock

function renderUnlockNoticeBlock(block) { // the "Complete N more activities" counter on the locked certificate page
  const remaining = remainingToUnlock(); // activities still needed (progress.js)

  const wrapper = document.createElement('div'); // container
  wrapper.className = 'block-unlock-notice'; // styled in style.css (.block-unlock-notice)

  const count = document.createElement('div'); // big number in a circle
  count.className = 'un-count'; // styled in style.css (.un-count)
  count.textContent = remaining; // the number
  wrapper.appendChild(count); // number goes first

  const text = document.createElement('p'); // the message under the number
  text.className = 'un-text'; // styled in style.css (.un-text)
  text.textContent = block.text // take the message from the JSON
    .replace('{remaining}', remaining) // swap in the number
    .replace('{activities}', remaining === 1 ? 'activity' : 'activities'); // singular or plural
  wrapper.appendChild(text); // message goes below the number

  return wrapper; // hand the block back to renderBlock
} // end of renderUnlockNoticeBlock

/* =====================================================================
   5. SIZING AND NAVIGATION
   ===================================================================== */
function applyPageScale() { // scales every page to fit the current book size
  if (!pageFlip) return; // nothing to do before the book exists
  const rect = pageFlip.getBoundsRect(); // the book's current measurements
  const pageWidth = rect.pageWidth; // width of one page in pixels
  const pageHeight = rect.height; // height of one page in pixels
  const scale = Math.max(pageWidth / DESIGN_WIDTH, MIN_SCALE); // zoom factor, never below MIN_SCALE

  pageSheets.forEach(sheet => { // apply to every page
    sheet.style.width = (pageWidth / scale) + 'px'; // lay content out at the design width...
    sheet.style.height = (pageHeight / scale) + 'px'; // ...and the matching design height
    sheet.style.transform = 'scale(' + scale + ')'; // then zoom it to fill the real page
  }); // end of sheet loop
} // end of applyPageScale

function onSpreadShown() { // runs after every page turn (and at startup)
  const collection = pageFlip.getPageCollection(); // all pages as the library sees them
  const spread = collection.getSpread()[collection.getCurrentSpreadIndex()] || []; // indexes of the page(s) now visible

  currentPageIndex = spread.length ? spread[0] : 0; // remember the left-most visible page

  spread.forEach(index => { // check each visible page
    const page = pagesJsonData[index]; // its JSON
    if (page && page.autoTick) completeActivity(page.autoTick); // pages with "autoTick" count as done once viewed
  }); // end of spread loop

  document.getElementById('prev-btn').disabled = spread.includes(0); // no Prev on the cover
  document.getElementById('next-btn').disabled = spread.includes(pagesJsonData.length - 1); // no Next on the last page

  updateProgressUI(); // refresh buttons and dynamic pages
} // end of onSpreadShown

function goToPage(index) { // jumps to a page by its position in the JSON
  if (!pageFlip || index < 0 || index >= pagesJsonData.length) return; // ignore bad requests
  pageFlip.flip(index); // play the page-turn animation to that page
} // end of goToPage

/* =====================================================================
   6. BUTTONS AND START
   ===================================================================== */
document.getElementById('prev-btn').addEventListener('click', () => { if (pageFlip) pageFlip.flipPrev(); }); // Prev button turns back one page
document.getElementById('next-btn').addEventListener('click', () => { if (pageFlip) pageFlip.flipNext(); }); // Next button turns forward one page
document.getElementById('checklist-btn').addEventListener('click', () => goToPage(findPageIndex('checklist'))); // Checklist button jumps to the checklist page
document.getElementById('certificate-btn').addEventListener('click', () => goToPage(findPageIndex(PROGRESS_SETTINGS.certificatePageId))); // Certificate button jumps to the certificate page

loadPages(); // start everything