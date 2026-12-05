/**
 * Stateless Manifest V3 background service worker.
 * Registers the "Mark missed highlight" context menu, relays SPA history navigations,
 * and updates per-tab action badges without storing browsing history.
 */

import type { RuntimeMessage } from '../shared/types.ts';
import { isSupportedWebUrl } from '../shared/url-matcher.ts';

const MENU_ID_MARK_MISSED = 'ath-mark-missed-important';
const inFlightTabSyncs = new Map<number, Promise<void>>();

/**
 * Ensures the content script is injected and highlights are synchronized for a tab.
 * Prevents users from needing to manually reload pre-existing or backgrounded tabs on switch.
 * @param tabId - Target Chrome tab ID
 * @param knownUrl - Optional pre-fetched tab URL
 */
async function ensureTabInjectedAndSynced(tabId: number, knownUrl?: string): Promise<void> {
  const existing = inFlightTabSyncs.get(tabId);
  if (existing) return existing;

  const task = (async () => {
    try {
      let url = knownUrl;
      if (!url) {
        const tab = await chrome.tabs.get(tabId);
        // Discarded tabs reload automatically when activated, which triggers manifest injection.
        if (tab.discarded || tab.status === 'unloaded') return;
        url = tab.url;
      }

      if (!url || !isSupportedWebUrl(url)) return;

      try {
        await chrome.tabs.sendMessage(tabId, { type: 'ATH_ENSURE_HIGHLIGHTED' } satisfies RuntimeMessage);
        return;
      } catch {
        // Content script is not yet injected in this tab (e.g., tab predated install/reload).
      }

      if (!chrome.scripting) return;

      await chrome.scripting.insertCSS({
        target: { tabId },
        files: ['content/highlighter.css']
      });
      await chrome.scripting.executeScript({
        target: { tabId },
        files: ['content/content-script.js']
      });
    } catch {
      // Ignore restricted URLs (e.g., Chrome Web Store) or tabs closed mid-flight.
    } finally {
      inFlightTabSyncs.delete(tabId);
    }
  })();

  inFlightTabSyncs.set(tabId, task);
  return task;
}

/**
 * Injects and syncs all currently open supported HTTP/HTTPS tabs so existing tabs
 * work immediately without requiring a manual page reload.
 */
async function syncAllOpenTabs(): Promise<void> {
  try {
    const tabs = await chrome.tabs.query({ url: ['http://*/*', 'https://*/*'] });
    await Promise.allSettled(
      tabs
        .filter((tab): tab is chrome.tabs.Tab & { id: number } => tab.id !== undefined && !tab.discarded)
        .map((tab) => ensureTabInjectedAndSynced(tab.id, tab.url))
    );
  } catch {
    // Ignore transient query errors during browser startup.
  }
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_ID_MARK_MISSED,
      title: 'GlintRead: Mark as important (teach highlighter)',
      contexts: ['selection']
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
  void chrome.tabs
    .query({ active: true, windowId })
    .then(([tab]) => {
      if (tab?.id !== undefined && !tab.discarded) {
        return ensureTabInjectedAndSynced(tab.id, tab.url);
      }
      return undefined;
    })
    .catch(() => {
      // Ignore transient window focus errors.
    });
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete' && tab.active && tab.url && isSupportedWebUrl(tab.url)) {
    void ensureTabInjectedAndSynced(tabId, tab.url);
  }
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== MENU_ID_MARK_MISSED || !tab?.id) return;
  const msg: RuntimeMessage = {
    type: 'ATH_MARK_MISSED_SELECTION',
    selectionText: info.selectionText ?? ''
  };
  chrome.tabs.sendMessage(tab.id, msg).catch(() => {
    // Ignore tabs where content script cannot run (e.g., chrome:// pages).
  });
});

chrome.webNavigation.onHistoryStateUpdated.addListener((details) => {
  if (details.frameId !== 0) return;
  const msg: RuntimeMessage = {
    type: 'ATH_SPA_NAVIGATED',
    url: details.url
  };
  chrome.tabs.sendMessage(details.tabId, msg).catch(() => {
    // Content script may not be injected on restricted URLs.
  });
});

chrome.runtime.onMessage.addListener((message: RuntimeMessage, sender) => {
  if (message.type !== 'ATH_UPDATE_BADGE' || !sender.tab?.id) return;

  const tabId = sender.tab.id;
  if (message.paused || message.excluded) {
    void chrome.action.setBadgeText({ tabId, text: 'OFF' });
    void chrome.action.setBadgeBackgroundColor({ tabId, color: '#64748b' });
    return;
  }

  const text = message.count > 0 ? String(Math.min(99, message.count)) : '';
  void chrome.action.setBadgeText({ tabId, text });
  if (message.count > 0) {
    void chrome.action.setBadgeBackgroundColor({ tabId, color: '#d97706' });
  }
});
