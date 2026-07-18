# School Supplies → Amazon Finder

A Chrome extension for parents/kids shopping from a school supply list. It
scans whatever page you're on (e.g. a district's supply-list page), finds
lines that look like individual supply items ("24 #2 pencils", "1 box
Crayola crayons", "2 glue sticks"...), and adds a small **🛒 Amazon** link
next to each one that jumps straight to an Amazon search for that item.

## How matching works

This uses **Amazon search links, not the Amazon Product Advertising API** —
so there's no Amazon Associates account or API credentials required, and it
works the moment you load the extension. For each recognized line it:

1. Matches the line against a curated dictionary of common school-supply
   terms (pencils, crayons, folders, glue sticks, binders, wipes, etc.).
2. Builds a cleaned-up search query from that line — stripping instructional
   noise ("please label with name", "optional", "per student") while keeping
   useful cues (quantity, brand, size, count).
3. Links to `https://www.amazon.com/s?k=<query>`, i.e. a normal Amazon
   search results page. The top result is usually the right product, but
   this is a search, not a guaranteed exact match — you still pick the item
   on Amazon.

If you later want exact product resolution (title/price/image) instead of a
search page, that requires an approved Amazon Associates account (3
qualifying sales within 180 days) plus Product Advertising API credentials,
which must be called from a backend, not from inside the extension. That's a
bigger lift and can be layered on later without changing the matching logic
here.

## PDF supply lists

Most districts (including LWSD) publish supply lists as **PDFs**, not HTML
pages. Chrome renders PDFs in its own built-in viewer, which replaces the
page content — a content script can't read into it. To handle this, when
you land on a `.pdf` URL the background service worker re-fetches the PDF
itself and extracts its text using a bundled copy of
[pdf.js](https://mozilla.github.io/pdf.js/) running in a hidden **offscreen
document** (`src/offscreen.html`/`.js`), then runs that text through the
same matcher. Open the toolbar popup to see the results — inline links
aren't possible on a PDF (there's no real DOM to attach them to), but the
popup's item list works the same way. If a PDF has no extractable text
(e.g. a scanned image), or in case anything about this path doesn't work on
a given site, use **Paste a list instead** in the popup as a manual
fallback: copy text out of the PDF (`Ctrl+A`/`Cmd+A`, then copy) and paste
it in.

## Install (unpacked / developer mode)

1. Open `chrome://extensions`.
2. Enable **Developer mode** (top right).
3. Click **Load unpacked** and select this repo's folder.
4. Visit a school supply list page (e.g. your district's supply-list page,
   HTML or PDF) and refresh it. HTML pages get inline links directly on the
   page; PDF pages populate the popup's list automatically. The toolbar
   badge shows how many items were found either way.

## Using it

- **Automatic**: on an HTML page, once at least 3 supply-like lines are
  found, the extension adds inline 🛒 Amazon links next to each and badges
  the count. It stays quiet on pages that don't look like a supply list. On
  a PDF page, it fetches and parses the PDF automatically in the
  background — check the popup for results.
- **Rescan**: open the popup and click **Rescan** to force a re-check —
  useful if a page loaded content after the initial scan, or to retry a PDF
  fetch.
- **Paste a list**: manual fallback for anything the automatic PDF parsing
  can't handle (e.g. a scanned/image-only PDF with no text layer). Open the
  popup, paste the list text into **Paste a list instead**, and click
  **Find on Amazon**.
- **Affiliate tag**: in the popup's Settings section, enter your Amazon
  Associates tag (e.g. `yourtag-20`) and click Save. It's stored locally via
  `chrome.storage.sync` and appended to every generated link (inline, popup,
  and PDF-derived links alike).

## Known limitations

- **Scanned/image-only PDFs** have no text layer for pdf.js to extract —
  use the paste-a-list fallback (which itself won't help either, since
  there's no text to copy; such a list would need OCR, which is out of
  scope here).
- Matching is keyword/heuristic based, not AI- or catalog-based, so unusual
  phrasing or items outside the built-in keyword list (`src/parser.js`)
  won't be detected. Add more terms to `KEYWORDS` in `src/parser.js` as
  needed.
- Multi-column PDF layouts (e.g. two grades' lists side by side) can merge
  items from the same visual row into one text line, in which case only the
  first item in that row is detected. Single-column lists (the common case)
  aren't affected.
- The content script runs on all http(s) pages (excluding amazon.*) so it
  can auto-detect supply lists anywhere, and `host_permissions` covers all
  http(s) origins so the background worker can fetch PDFs cross-origin. If
  you plan to publish this to the Chrome Web Store, consider narrowing
  `matches`/`host_permissions` in `manifest.json` to specific district
  domains, or switching to a click-to-scan (`activeTab`-only) model, both of
  which reduce the permission footprint reviewers see.
- Requires a fairly recent Chrome (109+ for the offscreen document API,
  116+ for `chrome.runtime.getContexts`) for PDF parsing specifically; the
  HTML-page and paste-a-list flows work on any Manifest V3-capable Chrome.

## Privacy

Everything runs client-side in your browser (including PDF parsing — pdf.js
runs locally, the PDF itself is fetched directly from its original host,
never sent anywhere else). No page content, item lists, or browsing data is
sent to any third party — the only network requests this extension causes
are fetching a PDF you're already viewing, and the normal page loads when
you click a generated Amazon link.

## Project structure

```
manifest.json           Manifest V3 config
icons/                   Toolbar icons (generate_icons.py regenerates them)
src/parser.js            Shared keyword matching + Amazon URL building
src/content.js           Scans HTML pages, injects inline Amazon links;
                          detects PDF pages and hands them to the background worker
src/background.js        Service worker; per-tab item cache, badge, offscreen
                          document lifecycle, routes popup requests
src/offscreen.js/.html    Hidden document that runs pdf.js to extract PDF text
src/vendor/pdfjs/         Bundled pdf.js (Apache-2.0, see LICENSE in that folder)
src/popup.html/.css/.js   Popup: detected items, paste-a-list, settings
```
