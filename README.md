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

## Install (unpacked / developer mode)

1. Open `chrome://extensions`.
2. Enable **Developer mode** (top right).
3. Click **Load unpacked** and select this repo's folder.
4. Visit a school supply list page (e.g. your district's supply-list page)
   and refresh it. Items are linked inline; the toolbar badge shows how many
   were found. Click the toolbar icon for a compact list view with links.

## Using it

- **Automatic**: on any page, once at least 3 supply-like lines are found,
  the extension adds inline 🛒 Amazon links next to each and badges the
  count. It stays quiet on pages that don't look like a supply list.
- **Rescan**: open the popup and click **Rescan** to force a re-check (lower
  threshold) — useful if the page loaded content after the initial scan.
- **Paste a list**: many districts publish supply lists as **PDFs**, which
  the extension can't read directly. Open the popup, paste the list text
  (e.g. copied out of the PDF) into the **Paste a list instead** box, and
  click **Find on Amazon** to get the same links.
- **Affiliate tag**: in the popup's Settings section, enter your Amazon
  Associates tag (e.g. `yourtag-20`) and click Save. It's stored locally via
  `chrome.storage.sync` and appended to every generated link.

## Known limitations

- **PDF supply lists** aren't parsed automatically when opened in Chrome's
  built-in PDF viewer — use the paste-a-list fallback in the popup.
- Matching is keyword/heuristic based, not AI- or catalog-based, so unusual
  phrasing or items outside the built-in keyword list (`src/parser.js`)
  won't be detected. Add more terms to `KEYWORDS` in `src/parser.js` as
  needed.
- The content script runs on all http(s) pages (excluding amazon.*) so it
  can auto-detect supply lists anywhere; it only modifies the DOM once it
  finds several matching lines. If you plan to publish this to the Chrome
  Web Store, consider narrowing `matches` in `manifest.json` to specific
  district domains, or switching to a click-to-scan (`activeTab`-only)
  model, both of which reduce the permission footprint reviewers see.

## Privacy

Everything runs client-side in your browser. No page content, item lists,
or browsing data is sent anywhere — the only network requests this
extension causes are the normal page loads when you click a generated
Amazon link.

## Project structure

```
manifest.json        Manifest V3 config
icons/                Toolbar icons (generate_icons.py regenerates them)
src/parser.js         Shared keyword matching + Amazon URL building
src/content.js        Scans the page, injects inline Amazon links
src/background.js     Service worker; sets the toolbar badge count
src/popup.html/.css/.js  Popup: detected items, paste-a-list, settings
```
