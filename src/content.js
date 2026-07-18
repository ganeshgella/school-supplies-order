/**
 * Content script: scans the page for lines that look like school-supply-list
 * items and appends an inline Amazon search link next to each one.
 *
 * Runs on every http(s) page (see manifest exclude_matches for amazon.*), but
 * only *injects* links once at least AUTO_MATCH_THRESHOLD candidate lines are
 * found, so it stays quiet on pages that aren't supply lists.
 */
(function () {
  "use strict";

  // PDFs are rendered by Chrome's built-in viewer, which replaces the page
  // content this script would otherwise scan — nothing here can read the
  // actual PDF text. Let the background service worker handle it instead
  // (it fetches the PDF and parses it with pdf.js in an offscreen document).
  if (location.pathname.toLowerCase().endsWith(".pdf")) {
    try {
      chrome.runtime.sendMessage({ type: "PDF_DETECTED", url: location.href });
    } catch (e) {
      // extension context unavailable — ignore.
    }
    return;
  }

  const AUTO_MATCH_THRESHOLD = 3;
  const CANDIDATE_SELECTOR = "li, td, p, dt, dd";
  const STYLE_ID = "ssf-style";
  const LINK_CLASS = "ssf-amazon-link";
  const PROCESSED_ATTR = "data-ssf-processed";
  const RESCAN_DEBOUNCE_MS = 1200;

  // text -> { text, url }, de-duplicated across the whole page.
  const foundItems = new Map();
  let affiliateTag = "";
  let rescanTimer = null;
  let hasInjected = false;

  function ensureStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      .${LINK_CLASS} {
        display: inline-block;
        margin-left: 6px;
        padding: 1px 6px;
        font-size: 0.78em;
        font-family: Arial, sans-serif;
        color: #ffffff !important;
        background-color: #e47911;
        border-radius: 3px;
        text-decoration: none !important;
        white-space: nowrap;
        vertical-align: middle;
      }
      .${LINK_CLASS}:hover {
        background-color: #c96610;
      }
    `;
    document.head.appendChild(style);
  }

  function loadAffiliateTag() {
    return new Promise((resolve) => {
      try {
        chrome.storage.sync.get(["affiliateTag"], (res) => {
          resolve((res && res.affiliateTag) || "");
        });
      } catch (e) {
        resolve("");
      }
    });
  }

  function collectCandidates() {
    const nodes = document.querySelectorAll(CANDIDATE_SELECTOR);
    const matches = [];
    nodes.forEach((el) => {
      if (el.hasAttribute(PROCESSED_ATTR)) return;
      // Skip elements that already contain a processed item (e.g. a <td>
      // wrapping a <p> we linked earlier) — their textContent now includes
      // the injected "🛒 Amazon" label and would otherwise re-match.
      if (el.querySelector(`[${PROCESSED_ATTR}]`)) return;
      const text = (el.textContent || "").trim();
      if (!text) return;
      const match = self.SupplyParser.matchSupplyItem(text);
      if (match) matches.push({ el, text, match });
    });
    // Drop outer candidates that merely wrap a more specific candidate
    // (e.g. a <td> containing a <p>), so each item gets exactly one link.
    return matches.filter(
      ({ el }) => !matches.some((other) => other.el !== el && el.contains(other.el))
    );
  }

  function injectLink(el, text, match) {
    const query = self.SupplyParser.buildSearchQuery(match.cleanedText, match.keyword);
    const url = self.SupplyParser.buildAmazonSearchUrl(query, affiliateTag);

    const a = document.createElement("a");
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.className = LINK_CLASS;
    a.textContent = "🛒 Amazon";
    a.title = "Search Amazon for: " + query;

    el.appendChild(document.createTextNode(" "));
    el.appendChild(a);
    el.setAttribute(PROCESSED_ATTR, "1");

    foundItems.set(text, { text, url });
  }

  function reportItems() {
    try {
      chrome.runtime.sendMessage({ type: "SUPPLY_ITEMS", items: Array.from(foundItems.values()) });
    } catch (e) {
      // extension context may be gone (page navigating away) — ignore.
    }
  }

  async function scan(force) {
    if (!self.SupplyParser) return;
    const candidates = collectCandidates();

    if (!hasInjected && !force && candidates.length < AUTO_MATCH_THRESHOLD) {
      return;
    }

    if (candidates.length === 0) return;

    if (!affiliateTag) affiliateTag = await loadAffiliateTag();

    ensureStyle();
    for (const { el, text, match } of candidates) {
      injectLink(el, text, match);
    }
    hasInjected = true;
    reportItems();
  }

  function scheduleRescan() {
    if (rescanTimer) clearTimeout(rescanTimer);
    rescanTimer = setTimeout(() => scan(false), RESCAN_DEBOUNCE_MS);
  }

  const observer = new MutationObserver((mutations) => {
    const relevant = mutations.some(
      (m) => m.addedNodes && m.addedNodes.length > 0
    );
    if (relevant) scheduleRescan();
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg && msg.type === "GET_ITEMS") {
      sendResponse(Array.from(foundItems.values()));
      return true;
    }
    if (msg && msg.type === "RESCAN") {
      loadAffiliateTag()
        .then((tag) => {
          affiliateTag = tag;
          return scan(true);
        })
        .then(() => sendResponse(Array.from(foundItems.values())));
      return true; // keep the message channel open for the async response
    }
    return false;
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => scan(false));
  } else {
    scan(false);
  }
})();
