// src/background/service-worker.ts
var MENU_ID_MARK_MISSED = "ath-mark-missed-important";
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_ID_MARK_MISSED,
      title: "GlintRead: Mark as important (teach highlighter)",
      contexts: ["selection"]
    });
  });
});
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== MENU_ID_MARK_MISSED || !tab?.id) return;
  const msg = {
    type: "ATH_MARK_MISSED_SELECTION",
    selectionText: info.selectionText ?? ""
  };
  chrome.tabs.sendMessage(tab.id, msg).catch(() => {
  });
});
chrome.webNavigation.onHistoryStateUpdated.addListener((details) => {
  if (details.frameId !== 0) return;
  const msg = {
    type: "ATH_SPA_NAVIGATED",
    url: details.url
  };
  chrome.tabs.sendMessage(details.tabId, msg).catch(() => {
  });
});
chrome.runtime.onMessage.addListener((message, sender) => {
  if (message.type !== "ATH_UPDATE_BADGE" || !sender.tab?.id) return;
  const tabId = sender.tab.id;
  if (message.paused || message.excluded) {
    void chrome.action.setBadgeText({ tabId, text: "OFF" });
    void chrome.action.setBadgeBackgroundColor({ tabId, color: "#64748b" });
    return;
  }
  const text = message.count > 0 ? String(Math.min(99, message.count)) : "";
  void chrome.action.setBadgeText({ tabId, text });
  if (message.count > 0) {
    void chrome.action.setBadgeBackgroundColor({ tabId, color: "#d97706" });
  }
});
