import type { TogglePanelMessage } from '../shared/types';

const GEMINI_ORIGIN = 'https://gemini.google.com/';
const GEMINI_APP_URL = 'https://gemini.google.com/app';

function isGeminiUrl(url?: string): boolean {
  return typeof url === 'string' && url.startsWith(GEMINI_ORIGIN);
}

async function focusOrOpenGeminiTab(): Promise<void> {
  const tabs = await chrome.tabs.query({ url: 'https://gemini.google.com/*' });
  const existing = tabs.find((tab) => typeof tab.id === 'number');

  if (existing && typeof existing.id === 'number') {
    await chrome.tabs.update(existing.id, { active: true });
    if (typeof existing.windowId === 'number') {
      await chrome.windows.update(existing.windowId, { focused: true });
    }
    return;
  }

  await chrome.tabs.create({ url: GEMINI_APP_URL });
}

chrome.action.onClicked.addListener((tab) => {
  void (async () => {
    if (!tab.id || !isGeminiUrl(tab.url)) {
      await focusOrOpenGeminiTab();
      return;
    }

    const message: TogglePanelMessage = { type: 'TOGGLE_PANEL' };
    try {
      await chrome.tabs.sendMessage(tab.id, message);
    } catch {
      // Content script may not be ready (e.g. tab opened before extension install).
      // Reloading or re-focusing lets the user initialize cleanly without silent failure.
      await chrome.tabs.reload(tab.id);
    }
  })();
});
