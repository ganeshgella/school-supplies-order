/**
 * Offscreen document: runs pdf.js to extract text from a supply-list PDF.
 * Lives in extension-page context (not a content script), so it isn't
 * subject to the host page's CSP and can freely fetch the PDF bytes and
 * spin up the pdf.js worker.
 */
import * as pdfjsLib from "./vendor/pdfjs/pdf.min.mjs";

pdfjsLib.GlobalWorkerOptions.workerSrc = chrome.runtime.getURL("src/vendor/pdfjs/pdf.worker.min.mjs");

function joinRow(rowItems) {
  rowItems.sort((a, b) => a.x - b.x);
  let out = "";
  let prevEnd = null;
  for (const it of rowItems) {
    if (prevEnd !== null && it.x - prevEnd > 1) out += " ";
    out += it.str;
    prevEnd = it.x + (it.width || 0);
  }
  return out.replace(/\s+/g, " ").trim();
}

async function extractLines(pdfDoc) {
  const lines = [];
  const MAX_PAGES = 30; // guard against runaway multi-hundred-page PDFs
  const pageCount = Math.min(pdfDoc.numPages, MAX_PAGES);
  for (let pageNum = 1; pageNum <= pageCount; pageNum++) {
    const page = await pdfDoc.getPage(pageNum);
    const content = await page.getTextContent();
    const rows = new Map();
    for (const item of content.items) {
      if (!item.str || !item.str.trim()) continue;
      const yBucket = Math.round(item.transform[5] / 2) * 2;
      if (!rows.has(yBucket)) rows.set(yBucket, []);
      rows.get(yBucket).push({ x: item.transform[4], str: item.str, width: item.width });
    }
    const sortedYs = Array.from(rows.keys()).sort((a, b) => b - a);
    for (const y of sortedYs) lines.push(joinRow(rows.get(y)));
  }
  return lines.filter(Boolean);
}

function getAffiliateTag() {
  return new Promise((resolve) => {
    chrome.storage.sync.get(["affiliateTag"], (res) => resolve((res && res.affiliateTag) || ""));
  });
}

async function parsePdf(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error("Failed to fetch PDF: " + response.status);
  const data = new Uint8Array(await response.arrayBuffer());

  const doc = await pdfjsLib.getDocument({ data, isEvalSupported: false }).promise;
  const lines = await extractLines(doc);
  const affiliateTag = await getAffiliateTag();

  const results = [];
  const seen = new Set();
  for (const line of lines) {
    const match = self.SupplyParser.matchSupplyItem(line);
    if (!match || seen.has(line)) continue;
    seen.add(line);
    const query = self.SupplyParser.buildSearchQuery(match.cleanedText, match.keyword);
    results.push({ text: line, url: self.SupplyParser.buildAmazonSearchUrl(query, affiliateTag) });
  }
  return results;
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg && msg.type === "PARSE_PDF" && msg.target === "offscreen") {
    parsePdf(msg.url)
      .then((items) => sendResponse({ ok: true, items }))
      .catch((err) => sendResponse({ ok: false, error: String(err && err.message ? err.message : err) }));
    return true; // keep the message channel open for the async response
  }
  return false;
});
