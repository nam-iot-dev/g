// Hualolend eJOY Chrome Extension (MV3 v5.0) — Full Ecosystem Background Service Worker

const DEFAULT_SETTINGS = {
  enabled: true,
  ytAutoEnable: true,
  lookupTrigger: 'icon', // 'icon' | 'instant'
  ytDisplayMode: 'dual', // 'dual' | 'blur-vi' | 'en'
  ytSubTheme: 'dark', // 'dark' | 'glass' | 'contrast'
  ytAutoPause: false,
  ytHoverPause: false,
  ytFontSize: 19,
  selectedWordbookId: 'wb-video',
};

const DEFAULT_WORDBOOKS = [
  { id: 'wb-video', nameVi: 'Video eJOY & YouTube' },
  { id: 'wb-camera', nameVi: 'Camera Dex Thực địa' },
  { id: 'wb-reading', nameVi: 'Đọc hiểu & Báo chí' },
];

let cachedConfig = null;
const defineMemCache = new Map();
const lineViMemCache = new Map();
const inlineViMemCache = new Map();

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
    chrome.storage.local.get(['llApiBaseUrl', 'llSyncToken', 'llSettings'], (data) => {
      resolve(data || {});
    });
  });
}

async function resolveApiBaseUrl() {
  const [cfg, stored] = await Promise.all([getConfig(), getAuthState()]);
  const custom = typeof stored.llApiBaseUrl === 'string' ? stored.llApiBaseUrl.trim() : '';
  const candidate = custom || cfg.apiBaseUrl || 'http://localhost:3000';
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.origin;
    }
  } catch {
    // Fallback below
  }
  return 'http://localhost:3000';
}

async function resolveSettings() {
  const stored = await getAuthState();
  const s = stored && typeof stored.llSettings === 'object' && stored.llSettings ? stored.llSettings : {};
  return { ...DEFAULT_SETTINGS, ...s };
}

function setBoundedMap(map, key, val, limit) {
  if (map.size >= limit) {
    const firstKey = map.keys().next().value;
    if (firstKey !== undefined) map.delete(firstKey);
  }
  map.set(key, val);
}

function flashSavedBadge() {
  try {
    chrome.action.setBadgeBackgroundColor({ color: '#059669' });
    chrome.action.setBadgeText({ text: '✓' });
    setTimeout(() => {
      chrome.action.setBadgeText({ text: '' });
    }, 1800);
  } catch {
    // Ignore badge error
  }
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
    ].slice(0, 16);
    chrome.storage.local.set({ llRecentHistory: next });
  });
}

chrome.runtime.onInstalled.addListener(() => {
  try {
    chrome.contextMenus.removeAll(() => {
      chrome.contextMenus.create({
        id: 'linguadex-define-selection',
        title: 'Tra "%s" với Hualolend',
        contexts: ['selection'],
      });
      chrome.contextMenus.create({
        id: 'linguadex-inline-translate',
        title: 'Dịch song ngữ trang này',
        contexts: ['page'],
      });
      chrome.contextMenus.create({
        id: 'linguadex-summarize-page',
        title: 'Tóm tắt AI & trích xuất từ vựng',
        contexts: ['page'],
      });
      chrome.contextMenus.create({
        id: 'linguadex-read-page',
        title: 'Đọc trang này song ngữ trên Hualolend',
        contexts: ['page'],
      });
    });
  } catch {
    // Ignore duplicate context menu error
  }
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === 'linguadex-define-selection' && info.selectionText && tab?.id) {
    chrome.tabs.sendMessage(tab.id, {
      type: 'LL_CONTEXT_DEFINE',
      word: info.selectionText.trim(),
    });
    return;
  }

  if (info.menuItemId === 'linguadex-inline-translate' && tab?.id) {
    chrome.tabs.sendMessage(tab.id, { type: 'LL_TRIGGER_INLINE_TRANSLATE' });
    return;
  }

  if (info.menuItemId === 'linguadex-summarize-page' && tab?.id) {
    chrome.tabs.sendMessage(tab.id, { type: 'LL_TRIGGER_SUMMARIZE' });
    return;
  }

  if (info.menuItemId === 'linguadex-read-page' && tab?.url) {
    if (!/^https?:\/\//i.test(tab.url)) return;
    resolveApiBaseUrl().then((apiBaseUrl) => {
      chrome.tabs.create({
        url: `${apiBaseUrl}/video?readUrl=${encodeURIComponent(tab.url)}`,
      });
    });
  }
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || typeof message.type !== 'string') return false;

  if (message.type === 'LL_GET_CONFIG') {
    Promise.all([resolveApiBaseUrl(), resolveSettings(), getConfig()]).then(
      ([apiBaseUrl, settings, cfg]) => {
        sendResponse({
          ok: true,
          apiBaseUrl,
          defaultApiBaseUrl: cfg.apiBaseUrl || 'http://localhost:3000',
          settings,
        });
      },
    );
    return true;
  }

  if (message.type === 'LL_GET_STATS') {
    (async () => {
      try {
        const [apiBaseUrl, stored] = await Promise.all([resolveApiBaseUrl(), getAuthState()]);
        const token = typeof stored.llSyncToken === 'string' ? stored.llSyncToken.trim() : '';
        if (!token) {
          sendResponse({ ok: true, connected: false, inboxCount: 0, wordbooks: DEFAULT_WORDBOOKS });
          return;
        }
        const res = await fetch(`${apiBaseUrl}/api/extension/stats`, {
          method: 'GET',
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          sendResponse({
            ok: false,
            connected: false,
            wordbooks: DEFAULT_WORDBOOKS,
            error: data.message || 'Chưa xác minh được mã đồng bộ.',
          });
          return;
        }
        const resolvedWordbooks = Array.isArray(data.wordbooks) && data.wordbooks.length > 0 ? data.wordbooks : DEFAULT_WORDBOOKS;
        chrome.storage.local.set({ llWordbooks: resolvedWordbooks });
        sendResponse({
          ok: true,
          connected: true,
          inboxCount: Number(data.inboxCount) || 0,
          wordbooks: resolvedWordbooks,
        });
      } catch {
        sendResponse({ ok: false, connected: false, wordbooks: DEFAULT_WORDBOOKS });
      }
    })();
    return true;
  }

  if (message.type === 'LL_VERIFY_TOKEN') {
    (async () => {
      try {
        const apiBaseUrl = await resolveApiBaseUrl();
        const token = String(message.token || '').trim();
        if (!token) {
          sendResponse({ ok: false, error: 'Chưa nhập mã đồng bộ.' });
          return;
        }
        const res = await fetch(`${apiBaseUrl}/api/extension/stats`, {
          method: 'GET',
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          sendResponse({
            ok: false,
            error: data.message || 'Mã đồng bộ không hợp lệ hoặc đã hết hạn.',
          });
          return;
        }
        const resolvedWordbooks = Array.isArray(data.wordbooks) && data.wordbooks.length > 0 ? data.wordbooks : DEFAULT_WORDBOOKS;
        chrome.storage.local.set({ llWordbooks: resolvedWordbooks });
        sendResponse({
          ok: true,
          apiBaseUrl,
          inboxCount: Number(data.inboxCount) || 0,
          wordbooks: resolvedWordbooks,
        });
      } catch {
        sendResponse({ ok: false, error: 'Không kết nối được máy chủ Hualolend.' });
      }
    })();
    return true;
  }

  if (message.type === 'LL_DEFINE_WORD') {
    (async () => {
      try {
        const word = String(message.word || '').trim().slice(0, 60);
        const contextSentence = String(message.contextSentence || '').trim().slice(0, 240);
        const cacheKey = `${word.toLowerCase()}::${contextSentence.slice(0, 80).toLowerCase()}`;
        const wordOnlyKey = `${word.toLowerCase()}::`;
        const cached = defineMemCache.get(cacheKey) || defineMemCache.get(wordOnlyKey);
        if (cached) {
          recordRecentLookup({
            word: cached.word || word,
            phonetic: cached.phonetic || '',
            meaningVi: cached.meaningVi || '',
            saved: false,
          });
          sendResponse({ ok: true, data: cached, cached: true });
          return;
        }

        const apiBaseUrl = await resolveApiBaseUrl();
        const res = await fetch(`${apiBaseUrl}/api/define`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ word, contextSentence }),
        });
        const data = await res.json();
        if (!res.ok) {
          sendResponse({ ok: false, error: data.message || 'Không tra được từ này.' });
          return;
        }
        setBoundedMap(defineMemCache, cacheKey, data, 400);
        if (!contextSentence) {
          setBoundedMap(defineMemCache, wordOnlyKey, data, 400);
        }
        recordRecentLookup({
          word: data.word || word,
          phonetic: data.phonetic || '',
          meaningVi: data.meaningVi || '',
          saved: false,
        });
        sendResponse({ ok: true, data });
      } catch {
        sendResponse({ ok: false, error: 'Không kết nối được máy chủ Hualolend.' });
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
        sendResponse({ ok: false, error: 'Không kết nối được máy chủ Hualolend.' });
      }
    })();
    return true;
  }

  if (message.type === 'LL_TRANSLATE_INLINE') {
    (async () => {
      try {
        const rawParagraphs = Array.isArray(message.paragraphs)
          ? message.paragraphs.map((p) => String(p || '').trim().slice(0, 700)).slice(0, 16)
          : [];
        if (rawParagraphs.length === 0) {
          sendResponse({ ok: true, translations: [] });
          return;
        }
        const results = rawParagraphs.map((p) => inlineViMemCache.get(p.toLowerCase()) || '');
        const missing = rawParagraphs
          .map((p, idx) => ({ p, idx }))
          .filter((item) => item.p && !results[item.idx]);

        if (missing.length === 0) {
          sendResponse({ ok: true, translations: results, cached: true });
          return;
        }

        const apiBaseUrl = await resolveApiBaseUrl();
        const res = await fetch(`${apiBaseUrl}/api/translate-inline`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ paragraphs: missing.map((m) => m.p) }),
        });
        const data = await res.json();
        if (!res.ok) {
          sendResponse({ ok: false, error: data.message || 'Không dịch song ngữ được.' });
          return;
        }
        const incoming = Array.isArray(data.translations) ? data.translations : [];
        missing.forEach((item, i) => {
          const vi = String(incoming[i] || '').trim();
          if (vi) {
            results[item.idx] = vi;
            setBoundedMap(inlineViMemCache, item.p.toLowerCase(), vi, 400);
          }
        });
        sendResponse({ ok: true, translations: results });
      } catch {
        sendResponse({ ok: false, error: 'Không kết nối được máy chủ Hualolend.' });
      }
    })();
    return true;
  }

  if (message.type === 'LL_SUMMARIZE_PAGE') {
    (async () => {
      try {
        const apiBaseUrl = await resolveApiBaseUrl();
        const res = await fetch(`${apiBaseUrl}/api/summarize-page`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: String(message.title || '').slice(0, 180),
            text: String(message.text || '').slice(0, 7500),
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          sendResponse({ ok: false, error: data.message || 'Không tóm tắt được trang này.' });
          return;
        }
        sendResponse({ ok: true, data });
      } catch {
        sendResponse({ ok: false, error: 'Không kết nối được máy chủ Hualolend.' });
      }
    })();
    return true;
  }

  if (message.type === 'LL_TRANSLATE_CUES') {
    (async () => {
      try {
        const rawLines = Array.isArray(message.lines)
          ? message.lines.map((l) => String(l || '').trim().slice(0, 260)).slice(0, 40)
          : [];
        if (rawLines.length === 0) {
          sendResponse({ ok: true, translations: [] });
          return;
        }

        const results = rawLines.map((line) => lineViMemCache.get(line.toLowerCase()) || '');
        const missing = rawLines
          .map((line, idx) => ({ line, idx }))
          .filter((item) => item.line && !results[item.idx]);

        if (missing.length === 0) {
          sendResponse({ ok: true, translations: results, cached: true });
          return;
        }

        const apiBaseUrl = await resolveApiBaseUrl();
        const res = await fetch(`${apiBaseUrl}/api/translate-cues`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ lines: missing.map((m) => m.line) }),
        });
        const data = await res.json();
        if (!res.ok) {
          sendResponse({ ok: false, error: data.message || 'Không dịch được phụ đề.' });
          return;
        }
        const incoming = Array.isArray(data.translations) ? data.translations : [];
        missing.forEach((item, i) => {
          const vi = String(incoming[i] || '').trim();
          if (vi) {
            results[item.idx] = vi;
            setBoundedMap(lineViMemCache, item.line.toLowerCase(), vi, 1200);
          }
        });
        sendResponse({ ok: true, translations: results });
      } catch {
        sendResponse({ ok: false, error: 'Không kết nối được máy chủ Hualolend.' });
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
        sendResponse({ ok: false, error: 'Không kết nối được máy chủ Hualolend.' });
      }
    })();
    return true;
  }

  if (message.type === 'LL_SAVE_WORD') {
    (async () => {
      try {
        const [apiBaseUrl, stored, settings] = await Promise.all([
          resolveApiBaseUrl(),
          getAuthState(),
          resolveSettings(),
        ]);
        const token = typeof stored.llSyncToken === 'string' ? stored.llSyncToken.trim() : '';
        if (!token) {
          sendResponse({
            ok: false,
            needsToken: true,
            error: 'Chưa dán Mã đồng bộ. Hãy mở popup Extension để dán mã từ Hualolend.',
          });
          return;
        }
        const payload = {
          ...(message.payload || {}),
          wordbookId:
            (message.payload && message.payload.wordbookId) ||
            settings.selectedWordbookId ||
            'wb-video',
        };
        const res = await fetch(`${apiBaseUrl}/api/extension/save-word`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) {
          sendResponse({ ok: false, error: data.message || 'Không lưu được từ.' });
          return;
        }
        if (payload.word) {
          recordRecentLookup({
            word: payload.word,
            phonetic: payload.phonetic || '',
            meaningVi: payload.meaningVi || '',
            saved: true,
          });
        }
        flashSavedBadge();
        sendResponse({ ok: true, data });
      } catch {
        sendResponse({ ok: false, error: 'Không kết nối được máy chủ Hualolend.' });
      }
    })();
    return true;
  }

  if (message.type === 'LL_OPEN_TAB') {
    const raw = String(message.url || '');
    if (/^https?:\/\//i.test(raw)) {
      chrome.tabs.create({ url: raw });
      sendResponse({ ok: true });
    } else {
      sendResponse({ ok: false });
    }
    return false;
  }

  return false;
});
