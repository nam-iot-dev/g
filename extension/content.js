// LinguaLens eJOY Chrome Extension — Inline Web Highlighter & Live YouTube Dual-Sub Overlay

(() => {
  if (window.__lingualensEjoyInjected) return;
  window.__lingualensEjoyInjected = true;

  let hostEl = null;
  let shadowRoot = null;
  let bubbleBtn = null;
  let cardEl = null;
  let ytSubBarEl = null;
  let lastSelectionText = '';
  let lastContextSentence = '';
  let currentDefined = null;

  // Live YouTube Dual-Sub state
  let ytCues = [];
  let ytOverlayActive = false;
  let ytShowVi = true;
  let ytHoverPaused = false;
  let ytSyncTimer = null;
  let ytLastCueIndex = -2;
  let ytLastVideoId = '';

  function ensureShadowHost() {
    if (hostEl && shadowRoot) return;
    hostEl = document.createElement('div');
    hostEl.id = 'lingualens-ejoy-shadow-host';
    hostEl.style.all = 'initial';
    hostEl.style.position = 'fixed';
    hostEl.style.zIndex = '2147483647';
    hostEl.style.top = '0';
    hostEl.style.left = '0';
    hostEl.style.width = '0';
    hostEl.style.height = '0';
    document.documentElement.appendChild(hostEl);

    shadowRoot = hostEl.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = `
      * { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
      .ll-bubble {
        position: fixed;
        display: none;
        align-items: center;
        justify-content: center;
        width: 34px;
        height: 34px;
        border-radius: 10px;
        border: 1.5px solid rgba(255,255,255,0.85);
        background: #009DFD;
        color: #FFFFFF;
        font-size: 13px;
        font-weight: 800;
        cursor: pointer;
        box-shadow: 0 8px 20px rgba(0, 157, 253, 0.38);
        transition: transform 0.12s ease, background 0.12s ease;
        user-select: none;
      }
      .ll-bubble:hover { transform: scale(1.06); background: #0284C7; }
      .ll-card {
        position: fixed;
        display: none;
        width: 340px;
        max-width: calc(100vw - 24px);
        background: #FFFFFF;
        color: #0F172A;
        border: 1px solid #E2E8F0;
        border-radius: 16px;
        box-shadow: 0 20px 44px rgba(11, 34, 57, 0.22);
        overflow: hidden;
        z-index: 2147483647;
      }
      .ll-card-head {
        background: #0B2239;
        color: #FFFFFF;
        padding: 10px 14px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      .ll-brand {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: 12px;
        font-weight: 700;
        letter-spacing: 0.01em;
      }
      .ll-brand-mark {
        width: 20px;
        height: 20px;
        border-radius: 6px;
        background: #009DFD;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-size: 11px;
        font-weight: 800;
      }
      .ll-close {
        background: transparent;
        border: none;
        color: #CBD5E1;
        font-size: 16px;
        line-height: 1;
        cursor: pointer;
        padding: 2px 6px;
        border-radius: 6px;
      }
      .ll-close:hover { background: rgba(255,255,255,0.12); color: #FFFFFF; }
      .ll-body { padding: 14px; display: flex; flex-direction: column; gap: 10px; }
      .ll-word-row { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
      .ll-word { font-size: 20px; font-weight: 800; color: #0B2239; }
      .ll-ipa { font-size: 13px; color: #009DFD; font-weight: 600; font-family: ui-monospace, monospace; }
      .ll-pos { font-size: 12px; font-weight: 700; color: #475569; background: #F1F5F9; padding: 2px 8px; border-radius: 6px; }
      .ll-voice-row { display: flex; gap: 6px; }
      .ll-voice-btn {
        border: 1px solid #E2E8F0;
        background: #F8FAFC;
        color: #0F172A;
        border-radius: 8px;
        padding: 5px 10px;
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
      }
      .ll-voice-btn:hover { border-color: #009DFD; color: #009DFD; }
      .ll-meaning { font-size: 15px; font-weight: 700; color: #0F172A; line-height: 1.45; }
      .ll-example-box {
        background: #F8FAFC;
        border: 1px solid #E2E8F0;
        border-radius: 10px;
        padding: 9px 11px;
        font-size: 13px;
        line-height: 1.45;
      }
      .ll-example-en { color: #0F172A; font-weight: 600; margin-bottom: 3px; }
      .ll-example-vi { color: #64748B; }
      .ll-actions { display: flex; gap: 8px; padding-top: 2px; }
      .ll-btn-primary {
        flex: 1;
        height: 36px;
        border: none;
        border-radius: 10px;
        background: #009DFD;
        color: #FFFFFF;
        font-size: 13px;
        font-weight: 700;
        cursor: pointer;
      }
      .ll-btn-primary:hover { background: #0284C7; }
      .ll-btn-primary:disabled { opacity: 0.65; cursor: default; }
      .ll-btn-secondary {
        height: 36px;
        padding: 0 12px;
        border: 1px solid #CBD5E1;
        border-radius: 10px;
        background: #FFFFFF;
        color: #334155;
        font-size: 13px;
        font-weight: 600;
        cursor: pointer;
      }
      .ll-btn-secondary:hover { border-color: #009DFD; color: #009DFD; }
      .ll-status { font-size: 12px; color: #0284C7; font-weight: 600; min-height: 16px; }
      .ll-status.error { color: #DC2626; }

      /* Live YouTube Dual-Sub Bar */
      .ll-yt-subbar {
        position: fixed;
        left: 50%;
        bottom: 84px;
        transform: translateX(-50%);
        width: min(760px, calc(100vw - 32px));
        background: rgba(11, 34, 57, 0.94);
        backdrop-filter: blur(8px);
        color: #FFFFFF;
        border: 1px solid rgba(56, 189, 248, 0.35);
        border-radius: 16px;
        padding: 10px 14px 12px;
        box-shadow: 0 18px 42px rgba(2, 6, 23, 0.55);
        display: none;
        flex-direction: column;
        gap: 6px;
        z-index: 2147483640;
      }
      .ll-yt-subhead {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        font-size: 11px;
        color: #94A3B8;
      }
      .ll-yt-controls { display: flex; align-items: center; gap: 6px; }
      .ll-yt-ctrl {
        border: 1px solid rgba(255,255,255,0.2);
        background: rgba(255,255,255,0.08);
        color: #E2E8F0;
        border-radius: 6px;
        padding: 2px 8px;
        font-size: 11px;
        font-weight: 700;
        cursor: pointer;
      }
      .ll-yt-ctrl:hover { border-color: #38BDF8; color: #FFFFFF; }
      .ll-yt-en-line {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 4px;
        font-size: 18px;
        font-weight: 700;
        line-height: 1.4;
        text-align: center;
      }
      .ll-yt-word {
        background: transparent;
        border: none;
        color: #FFFFFF;
        font-size: 18px;
        font-weight: 700;
        padding: 1px 3px;
        border-radius: 5px;
        cursor: pointer;
        transition: background 0.12s ease, color 0.12s ease;
      }
      .ll-yt-word:hover { background: rgba(0, 157, 253, 0.35); color: #7DD3FC; }
      .ll-yt-vi-line {
        font-size: 14px;
        color: #FCD34D;
        text-align: center;
        line-height: 1.4;
      }
    `;
    shadowRoot.appendChild(style);

    bubbleBtn = document.createElement('button');
    bubbleBtn.type = 'button';
    bubbleBtn.className = 'll-bubble';
    bubbleBtn.textContent = 'Aa';
    bubbleBtn.title = 'Tra từ với LinguaLens eJOY';
    bubbleBtn.addEventListener('mousedown', (e) => e.stopPropagation());
    bubbleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const rect = bubbleBtn.getBoundingClientRect();
      bubbleBtn.style.display = 'none';
      openDictionaryCard(lastSelectionText, lastContextSentence, rect.left, rect.bottom + 8);
    });
    shadowRoot.appendChild(bubbleBtn);

    ytSubBarEl = document.createElement('div');
    ytSubBarEl.className = 'll-yt-subbar';
    ytSubBarEl.addEventListener('mousedown', (e) => e.stopPropagation());
    ytSubBarEl.addEventListener('mouseenter', () => {
      const video = document.querySelector('video');
      if (video && !video.paused) {
        video.pause();
        ytHoverPaused = true;
      }
    });
    ytSubBarEl.addEventListener('mouseleave', () => {
      const video = document.querySelector('video');
      if (ytHoverPaused && video && video.paused && (!cardEl || cardEl.style.display === 'none')) {
        void video.play().catch(() => undefined);
      }
      ytHoverPaused = false;
    });
    shadowRoot.appendChild(ytSubBarEl);

    cardEl = document.createElement('div');
    cardEl.className = 'll-card';
    cardEl.addEventListener('mousedown', (e) => e.stopPropagation());
    shadowRoot.appendChild(cardEl);
  }

  function speakWord(text, accent) {
    if (!('speechSynthesis' in window) || !text) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = accent === 'UK' ? 'en-GB' : 'en-US';
    utter.rate = 0.96;
    window.speechSynthesis.speak(utter);
  }

  function positionElement(el, left, top, w, h) {
    const clampedLeft = Math.max(12, Math.min(window.innerWidth - w - 12, left));
    const clampedTop = Math.max(12, Math.min(window.innerHeight - h - 12, top));
    el.style.left = `${Math.round(clampedLeft)}px`;
    el.style.top = `${Math.round(clampedTop)}px`;
  }

  function renderCardState({ loading, error, data, aiContext }) {
    ensureShadowHost();
    cardEl.replaceChildren();

    const head = document.createElement('div');
    head.className = 'll-card-head';
    const brand = document.createElement('div');
    brand.className = 'll-brand';
    const mark = document.createElement('span');
    mark.className = 'll-brand-mark';
    mark.textContent = 'Aa';
    const title = document.createElement('span');
    title.textContent = 'LinguaLens eJOY';
    brand.append(mark, title);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'll-close';
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', () => {
      cardEl.style.display = 'none';
    });
    head.append(brand, closeBtn);
    cardEl.appendChild(head);

    const body = document.createElement('div');
    body.className = 'll-body';

    if (loading) {
      const msg = document.createElement('div');
      msg.className = 'll-status';
      msg.textContent = `Đang tra "${lastSelectionText}"...`;
      body.appendChild(msg);
      cardEl.appendChild(body);
      return;
    }

    if (error) {
      const err = document.createElement('div');
      err.className = 'll-status error';
      err.textContent = error;
      body.appendChild(err);
      cardEl.appendChild(body);
      return;
    }

    if (!data) return;

    const wordRow = document.createElement('div');
    wordRow.className = 'll-word-row';
    const wordEl = document.createElement('span');
    wordEl.className = 'll-word';
    wordEl.textContent = data.word || lastSelectionText;
    wordRow.appendChild(wordEl);

    if (data.phonetic) {
      const ipaEl = document.createElement('span');
      ipaEl.className = 'll-ipa';
      ipaEl.textContent = data.phonetic;
      wordRow.appendChild(ipaEl);
    }
    if (data.partOfSpeech) {
      const posEl = document.createElement('span');
      posEl.className = 'll-pos';
      posEl.textContent = data.partOfSpeech;
      wordRow.appendChild(posEl);
    }
    body.appendChild(wordRow);

    const voiceRow = document.createElement('div');
    voiceRow.className = 'll-voice-row';
    ['US', 'UK'].forEach((acc) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'll-voice-btn';
      btn.textContent = `Nghe ${acc}`;
      btn.addEventListener('click', () => speakWord(data.word || lastSelectionText, acc));
      voiceRow.appendChild(btn);
    });
    body.appendChild(voiceRow);

    const meaningEl = document.createElement('div');
    meaningEl.className = 'll-meaning';
    meaningEl.textContent = data.meaningVi || '';
    body.appendChild(meaningEl);

    if (data.exampleEn || data.exampleVi) {
      const exBox = document.createElement('div');
      exBox.className = 'll-example-box';
      if (data.exampleEn) {
        const en = document.createElement('div');
        en.className = 'll-example-en';
        en.textContent = data.exampleEn;
        exBox.appendChild(en);
      }
      if (data.exampleVi) {
        const vi = document.createElement('div');
        vi.className = 'll-example-vi';
        vi.textContent = data.exampleVi;
        exBox.appendChild(vi);
      }
      body.appendChild(exBox);
    }

    if (aiContext && aiContext.translationVi) {
      const ctxBox = document.createElement('div');
      ctxBox.className = 'll-example-box';
      const ctxTitle = document.createElement('div');
      ctxTitle.className = 'll-example-en';
      ctxTitle.textContent = 'Ngữ cảnh câu: ' + aiContext.translationVi;
      ctxBox.appendChild(ctxTitle);
      if (Array.isArray(aiContext.grammarNotes) && aiContext.grammarNotes[0]) {
        const note = document.createElement('div');
        note.className = 'll-example-vi';
        note.textContent = aiContext.grammarNotes[0];
        ctxBox.appendChild(note);
      }
      body.appendChild(ctxBox);
    }

    const statusEl = document.createElement('div');
    statusEl.className = 'll-status';

    const actions = document.createElement('div');
    actions.className = 'll-actions';

    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'll-btn-primary';
    saveBtn.textContent = 'Lưu vào LinguaLens';
    saveBtn.addEventListener('click', () => {
      saveBtn.disabled = true;
      statusEl.className = 'll-status';
      statusEl.textContent = 'Đang đồng bộ về sổ từ...';
      chrome.runtime.sendMessage(
        {
          type: 'LL_SAVE_WORD',
          payload: {
            word: data.word || lastSelectionText,
            phonetic: data.phonetic || '',
            partOfSpeech: data.partOfSpeech || '',
            meaningVi: data.meaningVi || 'Từ vựng mới',
            exampleEn: data.exampleEn || lastContextSentence,
            exampleVi: data.exampleVi || '',
            sourceUrl: window.location.href,
            sourceTitle: document.title,
          },
        },
        (resp) => {
          if (resp && resp.ok) {
            saveBtn.textContent = 'Đã lưu';
            statusEl.textContent = 'Đã đồng bộ về LinguaLens.';
          } else {
            saveBtn.disabled = false;
            statusEl.className = 'll-status error';
            statusEl.textContent = (resp && resp.error) || 'Không lưu được.';
          }
        },
      );
    });

    const ctxBtn = document.createElement('button');
    ctxBtn.type = 'button';
    ctxBtn.className = 'll-btn-secondary';
    ctxBtn.textContent = 'Ngữ cảnh';
    ctxBtn.addEventListener('click', () => {
      const targetText = lastContextSentence || data.exampleEn || data.word;
      if (!targetText) return;
      ctxBtn.disabled = true;
      statusEl.className = 'll-status';
      statusEl.textContent = 'Đang phân tích ngữ cảnh AI...';
      chrome.runtime.sendMessage(
        { type: 'LL_EXPLAIN_CONTEXT', text: targetText },
        (resp) => {
          ctxBtn.disabled = false;
          if (resp && resp.ok) {
            renderCardState({ loading: false, data: currentDefined, aiContext: resp.data });
          } else {
            statusEl.className = 'll-status error';
            statusEl.textContent = (resp && resp.error) || 'Chưa phân tích được ngữ cảnh.';
          }
        },
      );
    });

    actions.append(saveBtn, ctxBtn);
    body.append(actions, statusEl);
    cardEl.appendChild(body);
  }

  function openDictionaryCard(word, contextSentence, left, top) {
    lastSelectionText = word;
    lastContextSentence = contextSentence || word;
    ensureShadowHost();
    cardEl.style.display = 'block';
    positionElement(cardEl, left, top, 340, 290);
    renderCardState({ loading: true });

    chrome.runtime.sendMessage(
      { type: 'LL_DEFINE_WORD', word, contextSentence },
      (resp) => {
        if (resp && resp.ok && resp.data) {
          currentDefined = resp.data;
          renderCardState({ loading: false, data: resp.data });
        } else {
          renderCardState({
            loading: false,
            error: (resp && resp.error) || 'Không tra được từ lúc này.',
          });
        }
      },
    );
  }

  function renderYouTubeSubtitleCue(cue, statusMessage) {
    ensureShadowHost();
    ytSubBarEl.replaceChildren();

    const head = document.createElement('div');
    head.className = 'll-yt-subhead';
    const titleSpan = document.createElement('span');
    titleSpan.textContent = 'LinguaLens eJOY Dual-Sub (Di chuột để tạm dừng · Bấm từ để tra)';

    const ctrls = document.createElement('div');
    ctrls.className = 'll-yt-controls';

    const toggleViBtn = document.createElement('button');
    toggleViBtn.type = 'button';
    toggleViBtn.className = 'll-yt-ctrl';
    toggleViBtn.textContent = ytShowVi ? 'Song ngữ' : 'Chỉ EN';
    toggleViBtn.addEventListener('click', () => {
      ytShowVi = !ytShowVi;
      ytLastCueIndex = -2;
      syncYouTubeCueNow();
    });

    const closeSubBtn = document.createElement('button');
    closeSubBtn.type = 'button';
    closeSubBtn.className = 'll-yt-ctrl';
    closeSubBtn.textContent = 'Ẩn';
    closeSubBtn.addEventListener('click', () => {
      stopYouTubeDualSub();
    });

    ctrls.append(toggleViBtn, closeSubBtn);
    head.append(titleSpan, ctrls);
    ytSubBarEl.appendChild(head);

    if (statusMessage) {
      const msg = document.createElement('div');
      msg.className = 'll-yt-vi-line';
      msg.textContent = statusMessage;
      ytSubBarEl.appendChild(msg);
      return;
    }

    if (!cue) {
      const wait = document.createElement('div');
      wait.className = 'll-yt-vi-line';
      wait.textContent = 'Đang phát video — câu phụ đề tiếp theo sẽ hiển thị tại đây...';
      ytSubBarEl.appendChild(wait);
      return;
    }

    const enWrap = document.createElement('div');
    enWrap.className = 'll-yt-en-line';
    const tokens = String(cue.en || '').split(/\s+/).filter(Boolean);
    tokens.forEach((rawToken) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'll-yt-word';
      btn.textContent = rawToken;
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const cleaned = rawToken.replace(/[^a-zA-Z'-]/g, '');
        if (!cleaned) return;
        const video = document.querySelector('video');
        if (video && !video.paused) video.pause();
        const rect = btn.getBoundingClientRect();
        openDictionaryCard(cleaned, cue.en, rect.left, Math.max(20, rect.top - 310));
      });
      enWrap.appendChild(btn);
    });
    ytSubBarEl.appendChild(enWrap);

    if (ytShowVi && cue.vi) {
      const viLine = document.createElement('div');
      viLine.className = 'll-yt-vi-line';
      viLine.textContent = cue.vi;
      ytSubBarEl.appendChild(viLine);
    }
  }

  function syncYouTubeCueNow() {
    if (!ytOverlayActive || !ytSubBarEl) return;
    const video = document.querySelector('video');
    const now = video ? video.currentTime : 0;
    let foundIdx = -1;
    for (let i = 0; i < ytCues.length; i += 1) {
      const c = ytCues[i];
      if (now >= Number(c.startSec || 0) && now <= Number(c.endSec || 0) + 0.3) {
        foundIdx = i;
        break;
      }
    }
    if (foundIdx === ytLastCueIndex) return;
    ytLastCueIndex = foundIdx;
    renderYouTubeSubtitleCue(foundIdx >= 0 ? ytCues[foundIdx] : null, null);
  }

  function stopYouTubeDualSub() {
    ytOverlayActive = false;
    ytLastCueIndex = -2;
    if (ytSyncTimer) {
      window.clearInterval(ytSyncTimer);
      ytSyncTimer = null;
    }
    if (ytSubBarEl) ytSubBarEl.style.display = 'none';
    const toggleBtn = document.getElementById('lingualens-ejoy-yt-subtoggle');
    if (toggleBtn) toggleBtn.textContent = 'Sub song ngữ eJOY';
  }

  function startYouTubeDualSub() {
    ensureShadowHost();
    ytOverlayActive = true;
    ytSubBarEl.style.display = 'flex';
    const toggleBtn = document.getElementById('lingualens-ejoy-yt-subtoggle');
    if (toggleBtn) toggleBtn.textContent = 'Đang bật Dual-Sub';

    const params = new URLSearchParams(window.location.search);
    const vid = params.get('v') || '';
    if (vid && vid === ytLastVideoId && ytCues.length > 0) {
      ytLastCueIndex = -2;
      syncYouTubeCueNow();
      if (!ytSyncTimer) ytSyncTimer = window.setInterval(syncYouTubeCueNow, 220);
      return;
    }

    ytLastVideoId = vid;
    ytCues = [];
    renderYouTubeSubtitleCue(null, 'Đang tải phụ đề song ngữ từ LinguaLens...');
    chrome.runtime.sendMessage(
      { type: 'LL_FETCH_YT_SUBS', url: window.location.href },
      (resp) => {
        if (!ytOverlayActive) return;
        if (resp && resp.ok && Array.isArray(resp.cues) && resp.cues.length > 0) {
          ytCues = resp.cues;
          ytLastCueIndex = -2;
          syncYouTubeCueNow();
          if (!ytSyncTimer) ytSyncTimer = window.setInterval(syncYouTubeCueNow, 220);
        } else {
          renderYouTubeSubtitleCue(
            null,
            (resp && resp.error) || 'Video chưa có phụ đề công khai — hãy bấm "Mở LinguaLens Studio" để AI nghe chép!',
          );
        }
      },
    );
  }

  document.addEventListener('mouseup', (e) => {
    if (hostEl && e.target === hostEl) return;
    window.setTimeout(() => {
      const sel = window.getSelection();
      const raw = sel ? sel.toString().trim() : '';
      if (!raw || raw.length > 60 || !/[a-zA-Z]/.test(raw) || raw.split(/\s+/).length > 5) {
        if (bubbleBtn) bubbleBtn.style.display = 'none';
        return;
      }
      if (!sel || sel.rangeCount === 0) return;
      const range = sel.getRangeAt(0);
      const rect = range.getBoundingClientRect();
      if (!rect || (rect.width === 0 && rect.height === 0)) return;

      lastSelectionText = raw;
      const blockText = range.startContainer?.textContent?.trim() || raw;
      lastContextSentence = blockText.slice(0, 240);

      ensureShadowHost();
      bubbleBtn.style.display = 'inline-flex';
      positionElement(bubbleBtn, rect.right + 6, rect.top - 40, 34, 34);
    }, 20);
  });

  document.addEventListener('mousedown', (e) => {
    if (hostEl && e.target === hostEl) return;
    if (bubbleBtn) bubbleBtn.style.display = 'none';
    if (cardEl) cardEl.style.display = 'none';
  });

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg && msg.type === 'LL_CONTEXT_DEFINE' && msg.word) {
      openDictionaryCard(msg.word, msg.word, window.innerWidth / 2 - 170, 96);
    }
  });

  // YouTube Watch Page Dock: Live Dual-Sub Overlay + Full Studio Launcher
  function maybeInjectYouTubeLauncher() {
    if (!window.location.hostname.includes('youtube.com')) return;
    if (!window.location.pathname.startsWith('/watch')) {
      stopYouTubeDualSub();
      return;
    }
    if (document.getElementById('lingualens-ejoy-yt-dock')) return;

    const dock = document.createElement('div');
    dock.id = 'lingualens-ejoy-yt-dock';
    dock.className = 'lingualens-yt-dock';

    const subToggleBtn = document.createElement('button');
    subToggleBtn.id = 'lingualens-ejoy-yt-subtoggle';
    subToggleBtn.type = 'button';
    subToggleBtn.className = 'lingualens-yt-launcher-btn primary';
    subToggleBtn.textContent = 'Sub song ngữ eJOY';
    subToggleBtn.addEventListener('click', () => {
      if (ytOverlayActive) stopYouTubeDualSub();
      else startYouTubeDualSub();
    });

    const studioBtn = document.createElement('button');
    studioBtn.id = 'lingualens-ejoy-yt-launcher';
    studioBtn.type = 'button';
    studioBtn.className = 'lingualens-yt-launcher-btn';
    studioBtn.textContent = 'Mở LinguaLens Studio';
    studioBtn.addEventListener('click', () => {
      chrome.runtime.sendMessage({ type: 'LL_GET_CONFIG' }, (resp) => {
        const base = (resp && resp.apiBaseUrl) || 'http://localhost:3000';
        const target = `${base}/?yt=${encodeURIComponent(window.location.href)}`;
        window.open(target, '_blank', 'noopener,noreferrer');
      });
    });

    dock.append(subToggleBtn, studioBtn);
    document.body.appendChild(dock);
  }

  maybeInjectYouTubeLauncher();
  window.addEventListener('yt-navigate-finish', () => {
    stopYouTubeDualSub();
    maybeInjectYouTubeLauncher();
  });
})();
