/* =====================================================================
   progress.js  -  PROGRESS TRACKING AND CERTIFICATE UNLOCKING
   ---------------------------------------------------------------------
   Keeps track of which activities the reader has finished, decides when
   the certificate unlocks, and updates the buttons under the book.
   Progress lives only in memory, so a browser refresh starts over.
   Loaded BEFORE blocks.js and flipbook.js (see index.html), and its
   functions are used by both of them.
   ===================================================================== */

/* =====================================================================
   SETTINGS  (edit these to change the rules)
   ===================================================================== */
const PROGRESS_SETTINGS = { // one object that holds every rule
  required: 10, // how many activities must be finished before the certificate unlocks
  lockCertificate: true, // false = the certificate page is always open
  certificatePageId: 'certificate', // the "id" of the certificate page in data/pages.json
  unlockCode: 'ranger' // add ?password=ranger to the web address to unlock the certificate (testing shortcut)
}; // end of PROGRESS_SETTINGS

/* =====================================================================
   STATE  (what has been finished so far)
   ===================================================================== */
const progress = { // the live progress record
  completed: new Set(), // ids of finished activities
  parts: new Map() // activities made of several pictures: id -> set of finished parts
}; // end of progress

/* =====================================================================
   ACTIVITY COMPLETION
   ===================================================================== */
function isActivityComplete(id) { // has this activity been finished?
  return id !== undefined && progress.completed.has(id); // blocks without an id never count as finished
} // end of isActivityComplete

function completeActivity(id) { // marks an activity as finished
  if (id === undefined || progress.completed.has(id)) return; // ignore missing ids and repeats
  progress.completed.add(id); // remember it
  updateProgressUI(); // refresh the buttons and the checklist page
} // end of completeActivity

function isPartComplete(id, part) { // has one picture of a multi-part activity been finished?
  const done = progress.parts.get(id); // the set of finished parts for this activity
  return done !== undefined && done.has(part); // true only if the set exists and contains this part
} // end of isPartComplete

function completePart(id, part, total) { // marks one part of a multi-part activity as finished
  if (!progress.parts.has(id)) progress.parts.set(id, new Set()); // create the set the first time
  progress.parts.get(id).add(part); // remember this part
  if (progress.parts.get(id).size >= total) completeActivity(id); // all parts done -> the whole activity is done
} // end of completePart

/* =====================================================================
   CERTIFICATE UNLOCK RULES
   ===================================================================== */
function backDoorOpen() { // true when the testing shortcut is in the web address
  try { // reading the address can fail in unusual browsers
    return new URLSearchParams(window.location.search).get('password') === PROGRESS_SETTINGS.unlockCode; // does ?password=ranger match?
  } catch (error) { // if anything goes wrong
    return false; // treat the shortcut as off
  } // end of try/catch
} // end of backDoorOpen

function certificateUnlocked() { // is the certificate available right now?
  return backDoorOpen() || progress.completed.size >= PROGRESS_SETTINGS.required; // shortcut OR enough activities finished
} // end of certificateUnlocked

function remainingToUnlock() { // how many more activities are needed
  return Math.max(0, PROGRESS_SETTINGS.required - progress.completed.size); // never go below zero
} // end of remainingToUnlock

/* =====================================================================
   LOOKUP HELPERS
   ===================================================================== */
function findBlockOfType(blocks, type) { // searches a list of blocks (and blocks inside them) for a type
  for (const block of blocks || []) { // check each block
    if (block.type === type) return block; // found it
    const nested = [...(block.children || []), ...(block.columns || []).flat()]; // blocks hidden inside float-wraps or columns
    const found = findBlockOfType(nested, type); // search those too
    if (found) return found; // found inside a nested block
  } // end of loop
  return null; // not found anywhere
} // end of findBlockOfType

function totalActivities() { // the total shown on the Checklist button
  for (const page of pagesJsonData) { // look through every page (pagesJsonData comes from flipbook.js)
    const list = findBlockOfType(page.blocks, 'checklist'); // find the checklist block
    if (list) return list.items.length; // its number of items is the total
  } // end of loop
  return PROGRESS_SETTINGS.required; // fall back to the required count if there is no checklist
} // end of totalActivities

function findPageIndex(id) { // converts a page "id" from the JSON into its position in the book
  return pagesJsonData.findIndex(page => page.id === id); // -1 if no page has that id
} // end of findPageIndex

/* =====================================================================
   USER INTERFACE UPDATES
   ===================================================================== */
function showNotice(text) { // shows a short message under the book for 3.5 seconds
  const notice = document.getElementById('progress-notice'); // the message area in index.html
  if (!notice) return; // nothing to do if the page has no message area
  notice.textContent = text; // show the message
  clearTimeout(showNotice.timer); // cancel any earlier hide timer
  showNotice.timer = setTimeout(() => { notice.textContent = ''; }, 3500); // hide the message after 3.5 seconds
} // end of showNotice

function updateProgressUI() { // refreshes everything that depends on progress
  const checklistButton = document.getElementById('checklist-btn'); // the "Checklist 3 / 17" button
  if (checklistButton) { // only if it exists
    checklistButton.textContent = 'Checklist ' + progress.completed.size + ' / ' + totalActivities(); // show finished / total
  } // end if
  const certificateButton = document.getElementById('certificate-btn'); // the "Certificate" button
  if (certificateButton) { // only if it exists
    certificateButton.hidden = !(certificateUnlocked() && findPageIndex(PROGRESS_SETTINGS.certificatePageId) !== -1); // show only when unlocked and the page exists
  } // end if
  if (typeof refreshDynamicPages === 'function') refreshDynamicPages(); // redraw pages that depend on progress (defined in flipbook.js)
} // end of updateProgressUI

function createCompleteOverlay() { // builds the green "Great Job" overlay used by every activity
  const overlay = document.createElement('div'); // the overlay box
  overlay.className = 'maze-message maze-message-success'; // styled in style.css (.maze-message, .maze-message-success)
  overlay.textContent = 'Great Job, Junior Ranger!'; // the message
  return overlay; // callers add it on top of their activity
} // end of createCompleteOverlay