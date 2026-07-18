/**
 * Service worker: the single source of truth for "what supply items were
 * found on tab X". Content scripts push results for normal HTML pages;
 * for PDF pages (which the content script can't read, since Chrome's PDF
 * viewer replaces the page content) this fetches the PDF itself and hands
 * it to an offscreen document that runs pdf.js to extract the text.
 */

const OFFSCREEN_PATH = "src/offscreen.html";
const tabItems = new Map(); // tabId -> items[]
let creatingOffscreen = null;

function isPdfUrl(url) {
  try {
    return new URL(url).pathname.toLowerCase().endsWith(".pdf");
  } catch (e) {
    return false;
  }
}

function setBadge(tabId, count) {
  chrome.action.setBadgeText({ tabId, text: count > 0 ? String(count) : "" });
  chrome.action.setBadgeBackgroundColor({ tabId, color: "#e47911" });
}

async function ensureOffscreenDocument() {
  const offscreenUrl = chrome.runtime.getURL(OFFSCREEN_PATH);
  const existing = await chrome.runtime.getContexts({
    contextTypes: ["OFFSCREEN_DOCUMENT"],
    documentUrls: [offscreenUrl],
  });
  if (existing.length > 0) return;

  if (creatingOffscreen) {
    await creatingOffscreen;
    return;
  }
  creatingOffscreen = chrome.offscreen.createDocument({
    url: OFFSCREEN_PATH,
    reasons: ["WORKERS"],
    justification: "Run pdf.js to extract text from school-supply-list PDFs.",
  });
  try {
    await creatingOffscreen;
  } finally {
    creatingOffscreen = null;
  }
}

async function parsePdfForTab(tabId, url) {
  await ensureOffscreenDocument();
  let items = [];
  try {
    const response = await chrome.runtime.sendMessage({ type: "PARSE_PDF", target: "offscreen", url });
    items = response && response.ok ? response.items : [];
  } catch (e) {
    items = [];
  }
  tabItems.set(tabId, items);
  setBadge(tabId, items.length);
  return items;
}

function requestFromContentScript(tabId, type) {
  return new Promise((resolve) => {
    chrome.tabs.sendMessage(tabId, { type }, (items) => {
      if (chrome.runtime.lastError || !items) {
        resolve([]);
        return;
      }
      tabItems.set(tabId, items);
      setBadge(tabId, items.length);
      resolve(items);
    });
  });
}

async function getItemsForTab(tabId, force) {
  if (!force && tabItems.has(tabId)) return tabItems.get(tabId);

  const tab = await chrome.tabs.get(tabId).catch(() => null);
  if (!tab || !tab.url) return [];

  if (isPdfUrl(tab.url)) {
    return parsePdfForTab(tabId, tab.url);
  }
  return requestFromContentScript(tabId, force ? "RESCAN" : "GET_ITEMS");
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg) return false;

  if (msg.type === "SUPPLY_ITEMS" && sender.tab && sender.tab.id != null) {
    tabItems.set(sender.tab.id, msg.items || []);
    setBadge(sender.tab.id, (msg.items || []).length);
    return false;
  }

  if (msg.type === "PDF_DETECTED" && sender.tab && sender.tab.id != null) {
    parsePdfForTab(sender.tab.id, msg.url);
    return false;
  }

  if (msg.type === "GET_TAB_ITEMS" && typeof msg.tabId === "number") {
    getItemsForTab(msg.tabId, false).then(sendResponse);
    return true; // keep the message channel open for the async response
  }

  if (msg.type === "RESCAN_TAB" && typeof msg.tabId === "number") {
    getItemsForTab(msg.tabId, true).then(sendResponse);
    return true;
  }

  return false;
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.status === "loading") {
    tabItems.delete(tabId);
    chrome.action.setBadgeText({ tabId, text: "" });
  }
});

chrome.tabs.onRemoved.addListener((tabId) => {
  tabItems.delete(tabId);
});
