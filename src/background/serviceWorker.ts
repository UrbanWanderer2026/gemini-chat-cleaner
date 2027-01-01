import type { TogglePanelMessage } from '../shared/types';

const GEMINI_ORIGIN = 'https://gemini.google.com/';
const GEMINI_URL_PATTERN = `${GEMINI_ORIGIN}*`;
const GEMINI_APP_URL = `${GEMINI_ORIGIN}app`;

function isGeminiUrl(url?: string): boolean {
  return typeof url === 'string' && url.startsWith(GEMINI_ORIGIN);
}

async function focusOrOpenGeminiTab(): Promise<void> {
  try {
    const tabs = await chrome.tabs.query({ url: GEMINI_URL_PATTERN });
    const existing = tabs.find((tab) => typeof tab.id === 'number');

    if (existing && typeof existing.id === 'number') {
      await chrome.tabs.update(existing.id, { active: true });
      if (typeof existing.windowId === 'number') {
        await chrome.windows.update(existing.windowId, { focused: true });
      }
      return;
    }

    await chrome.tabs.create({ url: GEMINI_APP_URL });
  } catch {
    // Guard against transient extension/browser context errors without crashing service worker.
  }
}

chrome.action.onClicked.addListener((tab) => {
  void (async () => {
    try {
      if (!tab.id || !isGeminiUrl(tab.url)) {
        await focusOrOpenGeminiTab();
        return;
      }

      const message: TogglePanelMessage = { type: 'TOGGLE_PANEL' };
      await chrome.tabs.sendMessage(tab.id, message);
    } catch {
      // Never force-reload a Gemini tab (protects unsent drafts).
      // If content script isn't attached on a pre-existing tab, user can refresh manually.
    }
  })();
});
