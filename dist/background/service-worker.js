// src/shared/url-matcher.ts
function isSupportedWebUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

// src/background/service-worker.ts
var MENU_ID_MARK_MISSED = "ath-mark-missed-important";
var inFlightTabSyncs = /* @__PURE__ */ new Map();
async function ensureTabInjectedAndSynced(tabId, knownUrl) {
  const existing = inFlightTabSyncs.get(tabId);
  if (existing) return existing;
  const task = (async () => {
    try {
      let url = knownUrl;
      if (!url) {
        const tab = await chrome.tabs.get(tabId);
        if (tab.discarded || tab.status === "unloaded") return;
        url = tab.url;
      }
      if (!url || !isSupportedWebUrl(url)) return;
      try {
        await chrome.tabs.sendMessage(tabId, { type: "ATH_ENSURE_HIGHLIGHTED" });
        return;
      } catch {
      }
      if (!chrome.scripting) return;
      await chrome.scripting.insertCSS({
        target: { tabId },
        files: ["content/highlighter.css"]
      });
      await chrome.scripting.executeScript({
        target: { tabId },
        files: ["content/content-script.js"]
      });
    } catch {
    } finally {
      inFlightTabSyncs.delete(tabId);
    }
  })();
  inFlightTabSyncs.set(tabId, task);
  return task;
}
async function syncAllOpenTabs() {
  try {
    const tabs = await chrome.tabs.query({ url: ["http://*/*", "https://*/*"] });
    await Promise.allSettled(
      tabs.filter((tab) => tab.id !== void 0 && !tab.discarded).map((tab) => ensureTabInjectedAndSynced(tab.id, tab.url))
    );
  } catch {
  }
}
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_ID_MARK_MISSED,
      title: "GlintRead: Mark as important (teach highlighter)",
      contexts: ["selection"]
    });
  });
  void syncAllOpenTabs();
});
chrome.runtime.onStartup.addListener(() => {
  void syncAllOpenTabs();
});
chrome.tabs.onActivated.addListener(({ tabId }) => {
  void ensureTabInjectedAndSynced(tabId);
});
chrome.windows.onFocusChanged.addListener((windowId) => {
  if (windowId === chrome.windows.WINDOW_ID_NONE) return;
  void chrome.tabs.query({ active: true, windowId }).then(([tab]) => {
    if (tab?.id !== void 0 && !tab.discarded) {
      return ensureTabInjectedAndSynced(tab.id, tab.url);
    }
    return void 0;
  }).catch(() => {
  });
});
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === "complete" && tab.active && tab.url && isSupportedWebUrl(tab.url)) {
    void ensureTabInjectedAndSynced(tabId, tab.url);
  }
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
