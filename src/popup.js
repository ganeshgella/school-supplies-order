(function () {
  "use strict";

  document.addEventListener("DOMContentLoaded", init);

  function init() {
    loadAffiliateTagIntoField();
    refreshPageItems();

    document.getElementById("rescan").addEventListener("click", onRescan);
    document.getElementById("parseBtn").addEventListener("click", onParsePasted);
    document.getElementById("saveTag").addEventListener("click", onSaveTag);
  }

  function getActiveTab() {
    return new Promise((resolve) => {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => resolve(tabs[0]));
    });
  }

  function getStoredTag() {
    return new Promise((resolve) => {
      chrome.storage.sync.get(["affiliateTag"], (res) => resolve((res && res.affiliateTag) || ""));
    });
  }

  function loadAffiliateTagIntoField() {
    getStoredTag().then((tag) => {
      document.getElementById("affiliateTag").value = tag;
    });
  }

  function renderItemList(listEl, items, emptyMessage) {
    listEl.innerHTML = "";
    if (!items || items.length === 0) {
      const li = document.createElement("li");
      li.className = "empty";
      li.textContent = emptyMessage;
      listEl.appendChild(li);
      return;
    }
    for (const item of items) {
      const li = document.createElement("li");

      const span = document.createElement("span");
      span.className = "item-text";
      span.textContent = item.text;
      span.title = item.text;

      const a = document.createElement("a");
      a.href = item.url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.textContent = "🛒 Amazon";

      li.appendChild(span);
      li.appendChild(a);
      listEl.appendChild(li);
    }
  }

  async function refreshPageItems() {
    const listEl = document.getElementById("pageItems");
    const tab = await getActiveTab();
    if (!tab || !tab.id) {
      renderItemList(listEl, [], "No active tab.");
      return;
    }
    chrome.runtime.sendMessage({ type: "GET_TAB_ITEMS", tabId: tab.id }, (items) => {
      if (chrome.runtime.lastError) {
        renderItemList(listEl, [], "Nothing detected here (page may not be scannable).");
        return;
      }
      renderItemList(listEl, items, "No supply items detected yet. Try Rescan, or paste the list below.");
    });
  }

  async function onRescan() {
    const listEl = document.getElementById("pageItems");
    listEl.innerHTML = '<li class="empty">Rescanning…</li>';
    const tab = await getActiveTab();
    if (!tab || !tab.id) return;
    chrome.runtime.sendMessage({ type: "RESCAN_TAB", tabId: tab.id }, (items) => {
      if (chrome.runtime.lastError) {
        renderItemList(listEl, [], "Nothing detected here (page may not be scannable).");
        return;
      }
      renderItemList(listEl, items, "No supply items detected on this page.");
    });
  }

  async function onParsePasted() {
    const text = document.getElementById("pasteArea").value;
    const tag = await getStoredTag();
    const lines = text.split("\n");
    const results = [];
    const seen = new Set();

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;
      const match = self.SupplyParser.matchSupplyItem(line);
      if (!match || seen.has(line)) continue;
      seen.add(line);
      const query = self.SupplyParser.buildSearchQuery(match.cleanedText, match.keyword);
      const url = self.SupplyParser.buildAmazonSearchUrl(query, tag);
      results.push({ text: line, url });
    }

    renderItemList(document.getElementById("pastedItems"), results, "No recognizable supply items found in that text.");
  }

  function onSaveTag() {
    const tag = document.getElementById("affiliateTag").value.trim();
    const status = document.getElementById("saveStatus");
    chrome.storage.sync.set({ affiliateTag: tag }, () => {
      status.textContent = "Saved.";
      setTimeout(() => {
        status.textContent = "";
      }, 1500);
    });
  }
})();
