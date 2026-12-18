// LinguaLens eJOY Chrome Extension — Background Service Worker

let cachedConfig = null;

async function getConfig() {
  if (cachedConfig) return cachedConfig;
  try {
    const url = chrome.runtime.getURL('config.json');
    const res = await fetch(url);
    cachedConfig = await res.json();
  } catch {
    cachedConfig = { apiBaseUrl: 'http://localhost:3000' };
  }
  return cachedConfig;
}

async function getAuthState() {
  return new Promise((resolve) => {
    chrome.storage.local.get(['llApiBaseUrl', 'llSyncToken'], (data) => {
      resolve(data || {});
    });
  });
}

async function resolveApiBaseUrl() {
  const [cfg, stored] = await Promise.all([getConfig(), getAuthState()]);
  const custom = typeof stored.llApiBaseUrl === 'string' ? stored.llApiBaseUrl.trim() : '';
  return (custom || cfg.apiBaseUrl || 'http://localhost:3000').replace(/\/+$/, '');
}

function recordRecentLookup(entry) {
  if (!entry || typeof entry.word !== 'string' || !entry.word.trim()) return;
  chrome.storage.local.get(['llRecentHistory'], (data) => {
    const prev = Array.isArray(data?.llRecentHistory) ? data.llRecentHistory : [];
    const wordLower = entry.word.trim().toLowerCase();
    const filtered = prev.filter(
      (item) => item && typeof item.word === 'string' && item.word.toLowerCase() !== wordLower,
    );
    const next = [
      {
        word: entry.word.trim().slice(0, 60),
        phonetic: String(entry.phonetic || '').slice(0, 80),
        meaningVi: String(entry.meaningVi || '').slice(0, 140),
        saved: Boolean(entry.saved),
        ts: Date.now(),
      },
      ...filtered,
    ].slice(0, 12);
    chrome.storage.local.set({ llRecentHistory: next });
  });
}

chrome.runtime.onInstalled.addListener(() => {
  try {
    chrome.contextMenus.create({
      id: 'lingualens-define-selection',
      title: 'Tra "%s" với LinguaLens eJOY',
      contexts: ['selection'],
    });
  } catch {
    // Ignore duplicate context menu
  }
  try {
    chrome.contextMenus.create({
      id: 'lingualens-read-page',
      title: 'Đọc trang này song ngữ trên LinguaLens',
      contexts: ['page'],
    });
  } catch {
    // Ignore duplicate context menu
  }
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === 'lingualens-define-selection' && info.selectionText && tab?.id) {
    chrome.tabs.sendMessage(tab.id, {
      type: 'LL_CONTEXT_DEFINE',
      word: info.selectionText.trim(),
    });
    return;
  }

  if (info.menuItemId === 'lingualens-read-page' && tab?.url) {
    if (!/^https?:\/\//i.test(tab.url)) return;
    resolveApiBaseUrl().then((apiBaseUrl) => {
      chrome.tabs.create({
        url: `${apiBaseUrl}/?tab=video&readUrl=${encodeURIComponent(tab.url)}`,
      });
    });
  }
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || typeof message.type !== 'string') return false;

  if (message.type === 'LL_GET_CONFIG') {
    resolveApiBaseUrl().then((apiBaseUrl) => sendResponse({ ok: true, apiBaseUrl }));
    return true;
  }

  if (message.type === 'LL_DEFINE_WORD') {
    (async () => {
      try {
        const apiBaseUrl = await resolveApiBaseUrl();
        const res = await fetch(`${apiBaseUrl}/api/define`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            word: String(message.word || '').slice(0, 60),
            contextSentence: String(message.contextSentence || '').slice(0, 240),
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          sendResponse({ ok: false, error: data.message || 'Không tra được từ này.' });
          return;
        }
        recordRecentLookup({
          word: data.word || message.word,
          phonetic: data.phonetic || '',
          meaningVi: data.meaningVi || '',
          saved: false,
        });
        sendResponse({ ok: true, data });
      } catch {
        sendResponse({ ok: false, error: 'Không kết nối được máy chủ LinguaLens.' });
      }
    })();
    return true;
  }

  if (message.type === 'LL_EXPLAIN_CONTEXT') {
    (async () => {
      try {
        const apiBaseUrl = await resolveApiBaseUrl();
        const res = await fetch(`${apiBaseUrl}/api/explain-context`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: String(message.text || '').slice(0, 600) }),
        });
        const data = await res.json();
        if (!res.ok) {
          sendResponse({ ok: false, error: data.message || 'Chưa phân tích được ngữ cảnh.' });
          return;
        }
        sendResponse({ ok: true, data });
      } catch {
        sendResponse({ ok: false, error: 'Không kết nối được máy chủ LinguaLens.' });
      }
    })();
    return true;
  }

  if (message.type === 'LL_FETCH_YT_SUBS') {
    (async () => {
      try {
        const apiBaseUrl = await resolveApiBaseUrl();
        const res = await fetch(`${apiBaseUrl}/api/youtube-import`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ urlOrId: String(message.url || '').slice(0, 200) }),
        });
        const data = await res.json();
        if (!res.ok) {
          sendResponse({ ok: false, error: data.message || 'Chưa lấy được phụ đề YouTube.' });
          return;
        }
        sendResponse({
          ok: true,
          title: data.titleVi || data.title || '',
          cues: Array.isArray(data.cues) ? data.cues : [],
          hasCaptions: Boolean(data.hasCaptions),
        });
      } catch {
        sendResponse({ ok: false, error: 'Không kết nối được máy chủ LinguaLens.' });
      }
    })();
    return true;
  }

  if (message.type === 'LL_SAVE_WORD') {
    (async () => {
      try {
        const [apiBaseUrl, stored] = await Promise.all([resolveApiBaseUrl(), getAuthState()]);
        const token = typeof stored.llSyncToken === 'string' ? stored.llSyncToken.trim() : '';
        if (!token) {
          sendResponse({
            ok: false,
            needsToken: true,
            error: 'Chưa dán Mã đồng bộ. Hãy mở popup Extension để dán mã từ LinguaLens.',
          });
          return;
        }
        const res = await fetch(`${apiBaseUrl}/api/extension/save-word`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(message.payload || {}),
        });
        const data = await res.json();
        if (!res.ok) {
          sendResponse({ ok: false, error: data.message || 'Không lưu được từ.' });
          return;
        }
        if (message.payload?.word) {
          recordRecentLookup({
            word: message.payload.word,
            phonetic: message.payload.phonetic || '',
            meaningVi: message.payload.meaningVi || '',
            saved: true,
          });
        }
        sendResponse({ ok: true, data });
      } catch {
        sendResponse({ ok: false, error: 'Không kết nối được máy chủ LinguaLens.' });
      }
    })();
    return true;
  }

  return false;
});
