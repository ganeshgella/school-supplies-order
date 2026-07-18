/**
 * Service worker: relays the per-tab match count from the content script
 * into the toolbar badge. No network access, no data stored beyond the
 * user's own affiliate-tag setting (handled directly via chrome.storage
 * from the popup/content script).
 */
chrome.runtime.onMessage.addListener((msg, sender) => {
  if (msg && msg.type === "SUPPLY_COUNT" && sender.tab && sender.tab.id != null) {
    const count = msg.count || 0;
    chrome.action.setBadgeText({ tabId: sender.tab.id, text: count > 0 ? String(count) : "" });
    chrome.action.setBadgeBackgroundColor({ tabId: sender.tab.id, color: "#e47911" });
  }
});
