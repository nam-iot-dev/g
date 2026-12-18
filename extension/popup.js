document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('lookup-form');
  const wordInput = document.getElementById('word-input');
  const resultBox = document.getElementById('result-box');
  const resWord = document.getElementById('res-word');
  const resIpa = document.getElementById('res-ipa');
  const resPos = document.getElementById('res-pos');
  const resMeaning = document.getElementById('res-meaning');
  const resExEn = document.getElementById('res-ex-en');
  const resExVi = document.getElementById('res-ex-vi');
  const btnUs = document.getElementById('btn-us');
  const btnUk = document.getElementById('btn-uk');
  const btnSave = document.getElementById('btn-save');
  const tokenInput = document.getElementById('token-input');
  const btnSaveToken = document.getElementById('btn-save-token');
  const syncBadge = document.getElementById('sync-badge');
  const statusMsg = document.getElementById('status-msg');
  const historyPanel = document.getElementById('history-panel');
  const historyList = document.getElementById('history-list');
  const btnClearHistory = document.getElementById('btn-clear-history');
  const openReadPageBtn = document.getElementById('open-read-page');
  const openVideoBtn = document.getElementById('open-video');
  const openDeckBtn = document.getElementById('open-deck');

  let currentResult = null;
  let apiBaseUrl = 'http://localhost:3000';

  function setStatus(text, isError = false) {
    statusMsg.textContent = text || '';
    statusMsg.className = isError ? 'status-msg error' : 'status-msg';
  }

  function speak(text, accent) {
    if (!('speechSynthesis' in window) || !text) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = accent === 'UK' ? 'en-GB' : 'en-US';
    utter.rate = 0.96;
    window.speechSynthesis.speak(utter);
  }

  function runLookup(rawWord) {
    const word = String(rawWord || '').trim();
    if (!word) return;
    wordInput.value = word;
    setStatus(`Đang tra "${word}"...`);
    resultBox.classList.add('hidden');

    chrome.runtime.sendMessage({ type: 'LL_DEFINE_WORD', word, contextSentence: '' }, (resp) => {
      if (!resp || !resp.ok || !resp.data) {
        setStatus((resp && resp.error) || 'Không tra được từ.', true);
        return;
      }
      currentResult = resp.data;
      resWord.textContent = currentResult.word || word;
      resIpa.textContent = currentResult.phonetic || '';
      resPos.textContent = currentResult.partOfSpeech || '';
      resMeaning.textContent = currentResult.meaningVi || '';
      resExEn.textContent = currentResult.exampleEn || '';
      resExVi.textContent = currentResult.exampleVi || '';
      btnSave.textContent = 'Lưu vào Sổ từ LinguaLens';
      btnSave.disabled = false;
      resultBox.classList.remove('hidden');
      setStatus('');
      loadHistory();
    });
  }

  function renderHistory(items) {
    historyList.replaceChildren();
    if (!Array.isArray(items) || items.length === 0) {
      historyPanel.classList.add('hidden');
      return;
    }
    historyPanel.classList.remove('hidden');
    items.slice(0, 5).forEach((item) => {
      const row = document.createElement('div');
      row.className = 'history-row';

      const wordBtn = document.createElement('button');
      wordBtn.type = 'button';
      wordBtn.className = 'history-word-btn';
      const wEl = document.createElement('span');
      wEl.className = 'history-word';
      wEl.textContent = `${item.word}${item.phonetic ? ' ' + item.phonetic : ''}`;
      const mEl = document.createElement('span');
      mEl.className = 'history-meaning';
      mEl.textContent = item.meaningVi || '';
      wordBtn.append(wEl, mEl);
      wordBtn.addEventListener('click', () => runLookup(item.word));

      const voiceBtn = document.createElement('button');
      voiceBtn.type = 'button';
      voiceBtn.className = 'btn-voice';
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

  chrome.runtime.sendMessage({ type: 'LL_GET_CONFIG' }, (resp) => {
    if (resp && resp.apiBaseUrl) {
      apiBaseUrl = resp.apiBaseUrl;
    }
  });

  chrome.storage.local.get(['llSyncToken', 'llRecentHistory'], (data) => {
    const token = typeof data.llSyncToken === 'string' ? data.llSyncToken.trim() : '';
    if (token) {
      tokenInput.value = token;
      syncBadge.textContent = 'Đã đồng bộ';
      syncBadge.classList.add('connected');
    }
    renderHistory(Array.isArray(data.llRecentHistory) ? data.llRecentHistory : []);
  });

  btnClearHistory.addEventListener('click', () => {
    chrome.storage.local.set({ llRecentHistory: [] }, () => renderHistory([]));
  });

  btnSaveToken.addEventListener('click', () => {
    const token = tokenInput.value.trim();
    chrome.storage.local.set({ llSyncToken: token }, () => {
      if (token) {
        syncBadge.textContent = 'Đã đồng bộ';
        syncBadge.classList.add('connected');
        setStatus('Đã lưu mã đồng bộ. Từ mới sẽ tự gửi về LinguaLens.');
      } else {
        syncBadge.textContent = 'Chưa kết nối';
        syncBadge.classList.remove('connected');
        setStatus('Đã xóa mã đồng bộ.');
      }
    });
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    runLookup(wordInput.value);
  });

  btnUs.addEventListener('click', () => currentResult && speak(currentResult.word, 'US'));
  btnUk.addEventListener('click', () => currentResult && speak(currentResult.word, 'UK'));

  btnSave.addEventListener('click', () => {
    if (!currentResult) return;
    btnSave.disabled = true;
    setStatus('Đang gửi từ vào sổ...');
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
          sourceTitle: 'LinguaLens Popup Lookup',
        },
      },
      (resp) => {
        if (resp && resp.ok) {
          btnSave.textContent = 'Đã lưu';
          setStatus('Đã lưu vào Sổ từ LinguaLens.');
          loadHistory();
        } else {
          btnSave.disabled = false;
          setStatus((resp && resp.error) || 'Không lưu được từ.', true);
        }
      },
    );
  });

  openReadPageBtn.addEventListener('click', () => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const currentUrl = tabs?.[0]?.url || '';
      if (!/^https?:\/\//i.test(currentUrl)) {
        setStatus('Chỉ hỗ trợ đọc bài viết từ trang web http/https.', true);
        return;
      }
      chrome.tabs.create({
        url: `${apiBaseUrl}/?tab=video&readUrl=${encodeURIComponent(currentUrl)}`,
      });
    });
  });

  openVideoBtn.addEventListener('click', () => {
    chrome.tabs.create({ url: `${apiBaseUrl}/?tab=video` });
  });

  openDeckBtn.addEventListener('click', () => {
    chrome.tabs.create({ url: `${apiBaseUrl}/?tab=deck` });
  });
});
