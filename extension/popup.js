const DEFAULT_SETTINGS = {
  enabled: true,
  ytAutoEnable: true,
  lookupTrigger: 'icon',
  ytDisplayMode: 'dual',
  ytSubTheme: 'dark',
  ytAutoPause: false,
  ytHoverPause: false,
  ytFontSize: 19,
  selectedWordbookId: 'wb-video',
};

document.addEventListener('DOMContentLoaded', () => {
  // Tabs
  const tabBtns = Array.from(document.querySelectorAll('.tab-btn'));
  const tabPanels = {
    lookup: document.getElementById('panel-lookup'),
    settings: document.getElementById('panel-settings'),
    sync: document.getElementById('panel-sync'),
  };

  function switchTab(name) {
    if (!tabPanels[name]) return;
    tabBtns.forEach((btn) => {
      const active = btn.dataset.tab === name;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    Object.entries(tabPanels).forEach(([key, panel]) => {
      if (panel) panel.classList.toggle('active', key === name);
    });
  }

  tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // Elements — Lookup
  const syncBadge = document.getElementById('sync-badge');
  const syncBadgeText = document.getElementById('sync-badge-text');
  const form = document.getElementById('lookup-form');
  const wordInput = document.getElementById('word-input');
  const btnInlineTranslate = document.getElementById('btn-inline-translate');
  const btnSummarizePage = document.getElementById('btn-summarize-page');
  const statusMsg = document.getElementById('status-msg');
  const resultBox = document.getElementById('result-box');
  const resWord = document.getElementById('res-word');
  const resPos = document.getElementById('res-pos');
  const resIpa = document.getElementById('res-ipa');
  const resMeaning = document.getElementById('res-meaning');
  const resExampleBox = document.getElementById('res-example-box');
  const resExEn = document.getElementById('res-ex-en');
  const resExVi = document.getElementById('res-ex-vi');
  const btnUs = document.getElementById('btn-us');
  const btnUk = document.getElementById('btn-uk');
  const quickWordbook = document.getElementById('quick-wordbook');
  const btnSave = document.getElementById('btn-save');
  const historyPanel = document.getElementById('history-panel');
  const historyList = document.getElementById('history-list');
  const btnClearHistory = document.getElementById('btn-clear-history');
  const emptyTip = document.getElementById('empty-tip');

  // Elements — Footer clean route links
  const openReadPageBtn = document.getElementById('open-read-page');
  const openVideoBtn = document.getElementById('open-video');
  const openDeckBtn = document.getElementById('open-deck');
  const openReviewBtn = document.getElementById('open-review');
  const openCaptureBtn = document.getElementById('open-capture');

  // Elements — Settings
  const optEnabled = document.getElementById('opt-enabled');
  const optTrigger = document.getElementById('opt-trigger');
  const optWordbook = document.getElementById('opt-wordbook');
  const optYtAuto = document.getElementById('opt-yt-auto');
  const optAutoPause = document.getElementById('opt-autopause');
  const optHoverPause = document.getElementById('opt-hoverpause');
  const optSubMode = document.getElementById('opt-sub-mode');
  const optSubTheme = document.getElementById('opt-sub-theme');
  const btnFontDec = document.getElementById('btn-font-dec');
  const btnFontInc = document.getElementById('btn-font-inc');
  const optFontVal = document.getElementById('opt-font-val');
  const settingsToast = document.getElementById('settings-toast');

  // Elements — Sync
  const syncHeroCard = document.getElementById('sync-hero-card');
  const syncHeroTitle = document.getElementById('sync-hero-title');
  const syncHeroSub = document.getElementById('sync-hero-sub');
  const tokenInput = document.getElementById('token-input');
  const btnToggleToken = document.getElementById('btn-toggle-token');
  const btnSaveToken = document.getElementById('btn-save-token');
  const btnOpenStudio = document.getElementById('btn-open-studio');
  const syncStatus = document.getElementById('sync-status');
  const serverUrlInput = document.getElementById('server-url-input');
  const btnSaveUrl = document.getElementById('btn-save-url');

  let currentResult = null;
  let apiBaseUrl = 'http://localhost:3000';
  let currentSettings = { ...DEFAULT_SETTINGS };
  let toastTimer = null;

  syncBadge.addEventListener('click', () => switchTab('sync'));

  function setStatus(el, text, tone = '') {
    if (!el) return;
    if (!text) {
      el.textContent = '';
      el.className = 'status-msg hidden';
      return;
    }
    el.textContent = text;
    el.className = tone ? `status-msg ${tone}` : 'status-msg';
  }

  function flashSettingsSaved() {
    settingsToast.classList.remove('hidden');
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      settingsToast.classList.add('hidden');
    }, 1500);
  }

  function setConnectionUI(connected, inboxCount = 0, wordbookCount = 0) {
    if (connected) {
      syncBadge.classList.add('connected');
      syncBadgeText.textContent = inboxCount > 0 ? `${inboxCount} từ chờ` : 'Đã đồng bộ';
      syncHeroCard.classList.add('connected');
      syncHeroTitle.textContent = 'Đã kết nối Hualolend';
      const wbText = wordbookCount > 0 ? ` · ${wordbookCount} sổ từ` : '';
      syncHeroSub.textContent = `Từ mới lưu sẽ tự đồng bộ FSRS${wbText}.`;
    } else {
      syncBadge.classList.remove('connected');
      syncBadgeText.textContent = 'Chưa kết nối';
      syncHeroCard.classList.remove('connected');
      syncHeroTitle.textContent = 'Chưa kết nối Hualolend';
      syncHeroSub.textContent = 'Kết nối để lưu từ mới thẳng vào Sổ từ & ôn tập FSRS.';
    }
  }

  function speak(text, accent) {
    if (!('speechSynthesis' in window) || !text) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = accent === 'UK' ? 'en-GB' : 'en-US';
    utter.rate = 0.95;
    window.speechSynthesis.speak(utter);
  }

  function saveSettingsPatch(patch) {
    currentSettings = { ...currentSettings, ...patch };
    chrome.storage.local.set({ llSettings: currentSettings });
    flashSettingsSaved();
  }

  function populateSelect(selectEl, list, selectedId) {
    if (!selectEl || !Array.isArray(list) || list.length === 0) return;
    selectEl.replaceChildren();
    list.forEach((wb) => {
      if (!wb || !wb.id || !wb.nameVi) return;
      const opt = document.createElement('option');
      opt.value = wb.id;
      opt.textContent = wb.nameVi;
      selectEl.appendChild(opt);
    });
    const exists = list.some((wb) => wb && wb.id === selectedId);
    selectEl.value = exists ? selectedId : list[0].id;
  }

  function populateWordbooks(list) {
    if (!Array.isArray(list) || list.length === 0) return;
    const prev = currentSettings.selectedWordbookId || optWordbook.value || 'wb-video';
    populateSelect(optWordbook, list, prev);
    populateSelect(quickWordbook, list, optWordbook.value);
    currentSettings.selectedWordbookId = optWordbook.value;
    chrome.storage.local.set({ llWordbooks: list });
  }

  function hydrateSettingsUI(s) {
    currentSettings = { ...DEFAULT_SETTINGS, ...(s || {}) };
    optEnabled.checked = Boolean(currentSettings.enabled);
    optTrigger.value = currentSettings.lookupTrigger || 'icon';
    optYtAuto.checked = Boolean(currentSettings.ytAutoEnable);
    optAutoPause.checked = Boolean(currentSettings.ytAutoPause);
    optHoverPause.checked = Boolean(currentSettings.ytHoverPause);
    optSubMode.value = currentSettings.ytDisplayMode || 'dual';
    optSubTheme.value = currentSettings.ytSubTheme || 'dark';
    const fs = Math.max(15, Math.min(28, Number(currentSettings.ytFontSize) || 19));
    currentSettings.ytFontSize = fs;
    optFontVal.textContent = `${fs}px`;
    if (currentSettings.selectedWordbookId) {
      optWordbook.value = currentSettings.selectedWordbookId;
      quickWordbook.value = currentSettings.selectedWordbookId;
    }
  }

  // Settings listeners
  optEnabled.addEventListener('change', () => saveSettingsPatch({ enabled: optEnabled.checked }));
  optTrigger.addEventListener('change', () => saveSettingsPatch({ lookupTrigger: optTrigger.value }));
  optWordbook.addEventListener('change', () => {
    quickWordbook.value = optWordbook.value;
    saveSettingsPatch({ selectedWordbookId: optWordbook.value });
  });
  quickWordbook.addEventListener('change', () => {
    optWordbook.value = quickWordbook.value;
    saveSettingsPatch({ selectedWordbookId: quickWordbook.value });
  });
  optYtAuto.addEventListener('change', () => saveSettingsPatch({ ytAutoEnable: optYtAuto.checked }));
  optAutoPause.addEventListener('change', () => saveSettingsPatch({ ytAutoPause: optAutoPause.checked }));
  optHoverPause.addEventListener('change', () => saveSettingsPatch({ ytHoverPause: optHoverPause.checked }));
  optSubMode.addEventListener('change', () => saveSettingsPatch({ ytDisplayMode: optSubMode.value }));
  optSubTheme.addEventListener('change', () => saveSettingsPatch({ ytSubTheme: optSubTheme.value }));

  btnFontDec.addEventListener('click', () => {
    const next = Math.max(15, (Number(currentSettings.ytFontSize) || 19) - 2);
    optFontVal.textContent = `${next}px`;
    saveSettingsPatch({ ytFontSize: next });
  });
  btnFontInc.addEventListener('click', () => {
    const next = Math.min(28, (Number(currentSettings.ytFontSize) || 19) + 2);
    optFontVal.textContent = `${next}px`;
    saveSettingsPatch({ ytFontSize: next });
  });

  function refreshStats() {
    chrome.runtime.sendMessage({ type: 'LL_GET_STATS' }, (resp) => {
      if (resp && Array.isArray(resp.wordbooks)) {
        populateWordbooks(resp.wordbooks);
      }
      if (resp && resp.connected) {
        setConnectionUI(true, resp.inboxCount || 0, Array.isArray(resp.wordbooks) ? resp.wordbooks.length : 0);
      }
    });
  }

  function updateEmptyTip(hasHistory) {
    const hasResult = !resultBox.classList.contains('hidden');
    emptyTip.classList.toggle('hidden', hasHistory || hasResult);
  }

  function renderHistory(items) {
    historyList.replaceChildren();
    const list = Array.isArray(items) ? items : [];
    const hasResult = !resultBox.classList.contains('hidden');
    if (list.length === 0 || hasResult) {
      historyPanel.classList.add('hidden');
      updateEmptyTip(list.length > 0);
      return;
    }
    historyPanel.classList.remove('hidden');
    updateEmptyTip(true);

    list.slice(0, 4).forEach((item) => {
      const row = document.createElement('div');
      row.className = 'history-row';

      const wordBtn = document.createElement('button');
      wordBtn.type = 'button';
      wordBtn.className = 'history-word-btn';

      const wEl = document.createElement('span');
      wEl.className = 'history-word';
      wEl.textContent = `${item.saved ? '✓ ' : ''}${item.word}`;
      if (item.phonetic) {
        const ipa = document.createElement('span');
        ipa.className = 'history-word-ipa';
        ipa.textContent = ` ${item.phonetic}`;
        wEl.appendChild(ipa);
      }

      const mEl = document.createElement('span');
      mEl.className = 'history-meaning';
      mEl.textContent = item.meaningVi || '';
      wordBtn.append(wEl, mEl);
      wordBtn.addEventListener('click', () => runLookup(item.word));

      const voiceBtn = document.createElement('button');
      voiceBtn.type = 'button';
      voiceBtn.className = 'voice-btn';
      voiceBtn.textContent = 'US';
      voiceBtn.addEventListener('click', () => speak(item.word, 'US'));

      row.append(wordBtn, voiceBtn);
      historyList.appendChild(row);
    });
  }

  function loadHistory() {
    chrome.storage.local.get(['llRecentHistory'], (data) => {
      renderHistory(Array.isArray(data?.llRecentHistory) ? data.llRecentHistory : []);
    });
  }

  function runLookup(rawWord) {
    const word = String(rawWord || '').trim();
    if (!word) return;
    switchTab('lookup');
    wordInput.value = word;
    setStatus(statusMsg, `Đang tra "${word}"...`);
    resultBox.classList.add('hidden');
    updateEmptyTip(false);

    chrome.runtime.sendMessage({ type: 'LL_DEFINE_WORD', word, contextSentence: '' }, (resp) => {
      if (!resp || !resp.ok || !resp.data) {
        setStatus(statusMsg, (resp && resp.error) || 'Không tra được từ.', 'error');
        loadHistory();
        return;
      }
      currentResult = resp.data;
      resWord.textContent = currentResult.word || word;
      resIpa.textContent = currentResult.phonetic || '';
      if (currentResult.partOfSpeech) {
        resPos.textContent = currentResult.partOfSpeech;
        resPos.classList.remove('hidden');
      } else {
        resPos.classList.add('hidden');
      }
      resMeaning.textContent = currentResult.meaningVi || '';
      const hasEx = Boolean(currentResult.exampleEn || currentResult.exampleVi);
      resExEn.textContent = currentResult.exampleEn || '';
      resExVi.textContent = currentResult.exampleVi || '';
      resExampleBox.classList.toggle('hidden', !hasEx);

      btnSave.textContent = 'Lưu từ';
      btnSave.classList.remove('saved');
      btnSave.disabled = false;
      resultBox.classList.remove('hidden');
      emptyTip.classList.add('hidden');
      setStatus(statusMsg, '');
      loadHistory();
    });
  }

  // Initial hydrate
  chrome.runtime.sendMessage({ type: 'LL_GET_CONFIG' }, (resp) => {
    if (resp && resp.apiBaseUrl) {
      apiBaseUrl = resp.apiBaseUrl;
      serverUrlInput.value = apiBaseUrl;
    }
    if (resp && resp.settings) {
      hydrateSettingsUI(resp.settings);
    }
    refreshStats();
  });

  chrome.storage.local.get(['llSyncToken', 'llRecentHistory', 'llSettings', 'llWordbooks'], (data) => {
    if (Array.isArray(data.llWordbooks) && data.llWordbooks.length > 0) {
      populateWordbooks(data.llWordbooks);
    }
    if (data.llSettings) hydrateSettingsUI(data.llSettings);
    const token = typeof data.llSyncToken === 'string' ? data.llSyncToken.trim() : '';
    if (token) {
      tokenInput.value = token;
      setConnectionUI(true, 0, Array.isArray(data.llWordbooks) ? data.llWordbooks.length : 0);
    }
    renderHistory(Array.isArray(data.llRecentHistory) ? data.llRecentHistory : []);
  });

  // Lookup events
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    runLookup(wordInput.value);
  });
  btnUs.addEventListener('click', () => currentResult && speak(currentResult.word, 'US'));
  btnUk.addEventListener('click', () => currentResult && speak(currentResult.word, 'UK'));

  btnSave.addEventListener('click', () => {
    if (!currentResult) return;
    btnSave.disabled = true;
    btnSave.textContent = 'Đang lưu...';
    chrome.runtime.sendMessage(
      {
        type: 'LL_SAVE_WORD',
        payload: {
          word: currentResult.word,
          phonetic: currentResult.phonetic || '',
          partOfSpeech: currentResult.partOfSpeech || '',
          meaningVi: currentResult.meaningVi || 'Từ vựng mới',
          exampleEn: currentResult.exampleEn || '',
          exampleVi: currentResult.exampleVi || '',
          sourceUrl: apiBaseUrl,
          sourceTitle: 'Hualolend Popup Lookup',
          wordbookId: quickWordbook.value || currentSettings.selectedWordbookId || 'wb-video',
        },
      },
      (resp) => {
        if (resp && resp.ok) {
          btnSave.textContent = '✓ Đã lưu';
          btnSave.classList.add('saved');
          setStatus(statusMsg, 'Đã lưu vào Sổ từ Hualolend.', 'ok');
          loadHistory();
          refreshStats();
        } else {
          btnSave.disabled = false;
          btnSave.textContent = 'Lưu từ';
          if (resp && resp.needsToken) {
            setStatus(syncStatus, 'Hãy dán Mã đồng bộ trước khi lưu từ.', 'error');
            switchTab('sync');
          } else {
            setStatus(statusMsg, (resp && resp.error) || 'Không lưu được từ.', 'error');
          }
        }
      },
    );
  });

  btnClearHistory.addEventListener('click', () => {
    chrome.storage.local.set({ llRecentHistory: [] }, () => renderHistory([]));
  });

  // Page actions
  btnInlineTranslate.addEventListener('click', () => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tabId = tabs?.[0]?.id;
      if (!tabId) return;
      chrome.tabs.sendMessage(tabId, { type: 'LL_TRIGGER_INLINE_TRANSLATE' }, () => {
        if (chrome.runtime.lastError) {
          setStatus(statusMsg, 'Hãy mở một trang web http/https rồi thử lại.', 'error');
          return;
        }
        window.close();
      });
    });
  });

  btnSummarizePage.addEventListener('click', () => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tabId = tabs?.[0]?.id;
      if (!tabId) return;
      chrome.tabs.sendMessage(tabId, { type: 'LL_TRIGGER_SUMMARIZE' }, () => {
        if (chrome.runtime.lastError) {
          setStatus(statusMsg, 'Hãy mở một trang web http/https rồi thử lại.', 'error');
          return;
        }
        window.close();
      });
    });
  });

  // Sync events
  btnToggleToken.addEventListener('click', () => {
    tokenInput.type = tokenInput.type === 'password' ? 'text' : 'password';
  });

  btnOpenStudio.addEventListener('click', () => {
    chrome.tabs.create({ url: `${apiBaseUrl}/extension` });
  });

  btnSaveToken.addEventListener('click', () => {
    const token = tokenInput.value.trim();
    if (!token) {
      chrome.storage.local.set({ llSyncToken: '' }, () => {
        setConnectionUI(false);
        setStatus(syncStatus, 'Đã ngắt kết nối mã đồng bộ.');
      });
      return;
    }
    setStatus(syncStatus, 'Đang kiểm tra mã đồng bộ...');
    btnSaveToken.disabled = true;
    chrome.runtime.sendMessage({ type: 'LL_VERIFY_TOKEN', token }, (resp) => {
      btnSaveToken.disabled = false;
      if (resp && resp.ok) {
        chrome.storage.local.set({ llSyncToken: token }, () => {
          const wbs = Array.isArray(resp.wordbooks) ? resp.wordbooks : [];
          if (wbs.length > 0) populateWordbooks(wbs);
          setConnectionUI(true, resp.inboxCount || 0, wbs.length);
          setStatus(syncStatus, `Kết nối thành công! (${resp.inboxCount || 0} từ chờ lưu)`, 'ok');
        });
      } else {
        chrome.storage.local.set({ llSyncToken: token }, () => {
          setConnectionUI(false);
          syncBadgeText.textContent = 'Cần kiểm tra';
          setStatus(syncStatus, (resp && resp.error) || 'Mã đồng bộ chưa đúng hoặc máy chủ bận.', 'error');
        });
      }
    });
  });

  btnSaveUrl.addEventListener('click', () => {
    const raw = serverUrlInput.value.trim();
    if (!raw) {
      chrome.storage.local.remove('llApiBaseUrl', () => {
        setStatus(syncStatus, 'Đã đặt lại địa chỉ máy chủ mặc định.', 'ok');
      });
      return;
    }
    try {
      const parsed = new URL(raw);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        throw new Error('bad');
      }
      apiBaseUrl = parsed.origin;
      serverUrlInput.value = parsed.origin;
      chrome.storage.local.set({ llApiBaseUrl: parsed.origin }, () => {
        setStatus(syncStatus, `Đã lưu máy chủ: ${parsed.origin}`, 'ok');
        refreshStats();
      });
    } catch {
      setStatus(syncStatus, 'URL cần bắt đầu bằng https:// hoặc http://.', 'error');
    }
  });

  // Footer clean route launchers
  openReadPageBtn.addEventListener('click', () => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const currentUrl = tabs?.[0]?.url || '';
      if (!/^https?:\/\//i.test(currentUrl)) {
        setStatus(statusMsg, 'Chỉ hỗ trợ đọc bài viết từ trang web http/https.', 'error');
        return;
      }
      chrome.tabs.create({
        url: `${apiBaseUrl}/video?readUrl=${encodeURIComponent(currentUrl)}`,
      });
    });
  });
  openVideoBtn.addEventListener('click', () => chrome.tabs.create({ url: `${apiBaseUrl}/video` }));
  openDeckBtn.addEventListener('click', () => chrome.tabs.create({ url: `${apiBaseUrl}/wordbooks` }));
  openReviewBtn.addEventListener('click', () => chrome.tabs.create({ url: `${apiBaseUrl}/review` }));
  openCaptureBtn.addEventListener('click', () => chrome.tabs.create({ url: `${apiBaseUrl}/camera` }));
});
