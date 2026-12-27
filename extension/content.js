// Hualolend eJOY Chrome Extension (MV3 v5.0)
// Full Ecosystem: Dual-Sub Video + Inline Bilingual Translator + AI Summary + SRT/TXT Export + Wordbook Sync

(() => {
  if (window.__linguadexEjoyInjected) return;
  window.__linguadexEjoyInjected = true;

  const BRIDGE_REQ = 'LINGUADEX_EXT_REQ';
  const BRIDGE_RES = 'LINGUADEX_YT_BRIDGE';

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

  let settings = { ...DEFAULT_SETTINGS };
  let hostEl = null;
  let shadowRoot = null;
  let bubbleBtn = null;
  let cardEl = null;
  let ytSubBarEl = null;
  let ytDrawerEl = null;
  let summaryCardEl = null;
  let toastEl = null;
  let toastTimer = null;
  let inlineTranslated = false;

  let lastSelectionText = '';
  let lastContextSentence = '';
  let currentDefined = null;
  let cardPausedVideo = false;

  // YouTube Dual-Sub state
  let ytCues = [];
  let ytOverlayActive = false;
  let ytDisplayMode = 'dual'; // 'dual' | 'blur-vi' | 'en'
  let ytAutoPause = false;
  let ytLoopCue = false;
  let ytFontSize = 19;
  let ytDrawerOpen = false;
  let ytDrawerFilter = '';
  let ytHoverPaused = false;
  let ytSyncTimer = null;
  let ytLastCueIndex = -2;
  let ytLastAutoPausedIdx = -1;
  let ytLastVideoId = '';
  let ytVideoTitle = '';
  let ytTranslating = false;
  let ytPendingReqMap = new Map();
  let ytLastUrl = window.location.href;
  let ytSubSourceLabel = '';
  let ytBarCustomPos = null; // { left, bottom }
  let ytDragging = false;
  let ytDragOffset = { x: 0, y: 0 };
  const DEFAULT_WORDBOOKS = [
    { id: 'wb-video', nameVi: 'Video eJOY & YouTube' },
    { id: 'wb-camera', nameVi: 'Camera Dex Thực địa' },
    { id: 'wb-reading', nameVi: 'Đọc hiểu & Báo chí' },
  ];
  let wordbooks = [...DEFAULT_WORDBOOKS];
  let activePlatform = 'none'; // 'youtube' | 'netflix' | 'html5' | 'none'
  let netflixObserver = null;
  let netflixLastText = '';
  let netflixLiveViCache = new Map();
  let netflixHideStyleEl = null;

  function getOwlIconUrl() {
    try {
      return chrome.runtime.getURL('icons/icon48.png');
    } catch {
      return '';
    }
  }

  function makeSvg(shapeDefs, size = 13) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', String(size));
    svg.setAttribute('height', String(size));
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2.2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    shapeDefs.forEach(([tag, attrs]) => {
      const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
      Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, String(v)));
      svg.appendChild(el);
    });
    return svg;
  }

  function loadSettings() {
    chrome.storage.local.get(['llSettings', 'llYtBarPos', 'llWordbooks'], (data) => {
      if (data && typeof data.llSettings === 'object' && data.llSettings) {
        settings = { ...DEFAULT_SETTINGS, ...data.llSettings };
        ytDisplayMode = settings.ytDisplayMode || 'dual';
        ytAutoPause = Boolean(settings.ytAutoPause);
        ytFontSize = Math.max(15, Math.min(28, Number(settings.ytFontSize) || 19));
      }
      if (data && Array.isArray(data.llWordbooks) && data.llWordbooks.length > 0) {
        wordbooks = data.llWordbooks;
      }
      if (data && data.llYtBarPos && typeof data.llYtBarPos.bottom === 'number') {
        ytBarCustomPos = data.llYtBarPos;
      }
      applyBarPosition();
      if (ytOverlayActive) {
        ytLastCueIndex = -2;
        syncYouTubeCueNow();
      }
    });
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (changes.llWordbooks && Array.isArray(changes.llWordbooks.newValue) && changes.llWordbooks.newValue.length > 0) {
      wordbooks = changes.llWordbooks.newValue;
    }
    if (!changes.llSettings) return;
    const next = changes.llSettings.newValue;
    if (next && typeof next === 'object') {
      settings = { ...DEFAULT_SETTINGS, ...next };
      ytDisplayMode = settings.ytDisplayMode || 'dual';
      ytAutoPause = Boolean(settings.ytAutoPause);
      ytFontSize = Math.max(15, Math.min(28, Number(settings.ytFontSize) || 19));
      if (!settings.enabled) {
        if (bubbleBtn) bubbleBtn.style.display = 'none';
        if (cardEl) cardEl.style.display = 'none';
        stopYouTubeDualSub();
      } else if (ytOverlayActive) {
        ytLastCueIndex = -2;
        syncYouTubeCueNow();
      }
    }
  });

  function isYouTubeWatch() {
    return (
      window.location.hostname.includes('youtube.com') &&
      (window.location.pathname.startsWith('/watch') || window.location.pathname.startsWith('/shorts/'))
    );
  }

  function isNetflixWatch() {
    return (
      window.location.hostname.includes('netflix.com') &&
      window.location.pathname.startsWith('/watch')
    );
  }

  function hasHtml5TextTracks() {
    if (isYouTubeWatch() || isNetflixWatch()) return false;
    const video = document.querySelector('video');
    if (!video || !video.textTracks || video.textTracks.length === 0) return false;
    for (let i = 0; i < video.textTracks.length; i += 1) {
      const t = video.textTracks[i];
      if (t && (t.kind === 'subtitles' || t.kind === 'captions')) return true;
    }
    return false;
  }

  function detectSupportedVideoPlatform() {
    if (isYouTubeWatch()) return 'youtube';
    if (isNetflixWatch()) return 'netflix';
    if (hasHtml5TextTracks()) return 'html5';
    return 'none';
  }

  function getYouTubeVideoId() {
    try {
      const url = new URL(window.location.href);
      const v = url.searchParams.get('v');
      if (v) return v;
      const m = /^\/shorts\/([a-zA-Z0-9_-]{6,20})/.exec(url.pathname);
      return m ? m[1] : '';
    } catch {
      return '';
    }
  }

  function persistSettingPatch(patch) {
    settings = { ...settings, ...patch };
    try {
      chrome.storage.local.set({ llSettings: settings });
    } catch {
      // Ignore storage errors
    }
  }

  function ensureHostParented() {
    if (!hostEl) return;
    const targetParent = document.fullscreenElement || document.documentElement;
    if (hostEl.parentNode !== targetParent) {
      targetParent.appendChild(hostEl);
    }
  }

  document.addEventListener('fullscreenchange', () => {
    ensureHostParented();
    const dock = document.getElementById('linguadex-ejoy-yt-dock');
    if (dock) {
      const targetParent = document.fullscreenElement || document.body;
      if (dock.parentNode !== targetParent) {
        targetParent.appendChild(dock);
      }
    }
    applyBarPosition();
  });

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${String(r).padStart(2, '0')}`;
  }

  function isTypingTarget(el) {
    if (!el) return false;
    const tag = String(el.tagName || '').toLowerCase();
    return tag === 'input' || tag === 'textarea' || tag === 'select' || Boolean(el.isContentEditable);
  }

  function applyBarPosition() {
    if (!ytSubBarEl) return;
    if (ytBarCustomPos) {
      const maxLeft = Math.max(12, window.innerWidth - 360);
      const left = Math.max(12, Math.min(maxLeft, Number(ytBarCustomPos.left) || window.innerWidth / 2));
      const bottom = Math.max(58, Math.min(window.innerHeight - 140, Number(ytBarCustomPos.bottom) || 88));
      ytSubBarEl.style.left = `${Math.round(left)}px`;
      ytSubBarEl.style.bottom = `${Math.round(bottom)}px`;
      ytSubBarEl.style.maxWidth = 'min(820px, calc(100vw - 32px))';
      ytSubBarEl.style.transform = 'none';
      return;
    }

    // Center neatly on YouTube's actual #movie_player box in non-fullscreen watch view
    const moviePlayer = isYouTubeWatch() && !document.fullscreenElement
      ? document.getElementById('movie_player')
      : null;
    if (moviePlayer) {
      const rect = moviePlayer.getBoundingClientRect();
      if (rect.width >= 320 && rect.height >= 180) {
        const centerX = rect.left + rect.width / 2;
        const bottomOffset = Math.max(66, window.innerHeight - rect.bottom + 54);
        const maxW = Math.max(300, Math.min(820, rect.width - 28));
        ytSubBarEl.style.width = `${Math.round(maxW)}px`;
        ytSubBarEl.style.left = `${Math.round(centerX)}px`;
        ytSubBarEl.style.bottom = `${Math.round(Math.min(window.innerHeight - 140, bottomOffset))}px`;
        ytSubBarEl.style.transform = 'translateX(-50%)';
        return;
      }
    }

    ytSubBarEl.style.width = 'min(820px, calc(100vw - 32px))';
    ytSubBarEl.style.left = '50%';
    ytSubBarEl.style.bottom = '76px';
    ytSubBarEl.style.transform = 'translateX(-50%)';
  }

  function ensureShadowHost() {
    if (hostEl && shadowRoot) {
      ensureHostParented();
      return;
    }
    hostEl = document.createElement('div');
    hostEl.id = 'linguadex-ejoy-shadow-host';
    hostEl.style.all = 'initial';
    hostEl.style.position = 'fixed';
    hostEl.style.zIndex = '2147483647';
    hostEl.style.top = '0';
    hostEl.style.left = '0';
    hostEl.style.width = '0';
    hostEl.style.height = '0';
    (document.fullscreenElement || document.documentElement).appendChild(hostEl);

    shadowRoot = hostEl.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = `
      * { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
      .ld-bubble {
        position: fixed;
        display: none;
        align-items: center;
        justify-content: center;
        width: 34px;
        height: 34px;
        padding: 3px;
        border-radius: 999px;
        border: 2px solid #0284C7;
        background: #FFFFFF;
        cursor: pointer;
        box-shadow: 0 8px 22px rgba(2, 132, 199, 0.34);
        transition: transform 0.14s ease, box-shadow 0.14s ease;
        user-select: none;
        z-index: 2147483647;
        overflow: hidden;
      }
      .ld-bubble img { width: 100%; height: 100%; border-radius: 999px; object-fit: cover; pointer-events: none; }
      .ld-bubble:hover { transform: scale(1.1); box-shadow: 0 10px 26px rgba(2, 132, 199, 0.44); }

      .ld-card {
        position: fixed;
        display: none;
        width: 344px;
        max-width: calc(100vw - 24px);
        background: #FFFFFF;
        color: #0F172A;
        border: 1px solid #CBD5E1;
        border-radius: 16px;
        box-shadow: 0 22px 48px rgba(15, 23, 42, 0.22);
        overflow: hidden;
        z-index: 2147483647;
      }
      .ld-card-head {
        background: linear-gradient(135deg, #F0F9FF 0%, #FFFFFF 100%);
        border-bottom: 1px solid #E2E8F0;
        color: #0F172A;
        padding: 9px 12px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      .ld-brand {
        display: flex;
        align-items: center;
        gap: 7px;
        font-size: 12.5px;
        font-weight: 800;
        color: #0369A1;
      }
      .ld-brand-owl {
        width: 22px;
        height: 22px;
        border-radius: 6px;
        object-fit: cover;
      }
      .ld-close {
        background: transparent;
        border: none;
        color: #64748B;
        font-size: 18px;
        line-height: 1;
        cursor: pointer;
        padding: 2px 6px;
        border-radius: 7px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }
      .ld-close:hover { background: #E2E8F0; color: #0F172A; }
      .ld-close.dark-ctx { color: #CBD5E1; }
      .ld-close.dark-ctx:hover { background: rgba(255,255,255,0.16); color: #FFFFFF; }
      .ld-body { padding: 12px 14px 13px; display: flex; flex-direction: column; gap: 9px; }
      .ld-word-row { display: flex; align-items: baseline; gap: 7px; flex-wrap: wrap; }
      .ld-word { font-size: 20px; font-weight: 800; color: #0F172A; line-height: 1.2; }
      .ld-ipa { font-size: 12.5px; color: #0284C7; font-weight: 700; font-family: ui-monospace, monospace; }
      .ld-pos { font-size: 10.5px; font-weight: 700; color: #475569; background: #F1F5F9; padding: 2px 7px; border-radius: 6px; }
      .ld-voice-row { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
      .ld-voice-btn {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        border: 1px solid #E2E8F0;
        background: #F8FAFC;
        color: #334155;
        border-radius: 8px;
        padding: 4px 9px;
        font-size: 11.5px;
        font-weight: 700;
        cursor: pointer;
      }
      .ld-voice-btn:hover { border-color: #0284C7; background: #F0F9FF; color: #0369A1; }
      .ld-meaning { font-size: 14.5px; font-weight: 700; color: #0F172A; line-height: 1.42; }
      .ld-syns { display: flex; flex-wrap: wrap; gap: 5px; }
      .ld-syn-chip {
        font-size: 11px;
        font-weight: 600;
        color: #0369A1;
        background: #F0F9FF;
        border: 1px solid #BAE6FD;
        border-radius: 6px;
        padding: 2px 7px;
      }
      .ld-example-box {
        background: #F8FAFC;
        border: 1px solid #E2E8F0;
        border-radius: 10px;
        padding: 8px 10px;
        font-size: 12.5px;
        line-height: 1.45;
      }
      .ld-example-en { color: #0F172A; font-weight: 600; margin-bottom: 2px; }
      .ld-example-vi { color: #64748B; }
      .ld-save-bar { display: flex; gap: 6px; align-items: center; }
      .ld-wb-select {
        flex: 1;
        min-width: 0;
        height: 34px;
        padding: 0 7px;
        border: 1px solid #CBD5E1;
        border-radius: 9px;
        background: #FFFFFF;
        color: #0F172A;
        font-size: 11.5px;
        font-weight: 600;
      }
      .ld-actions { display: flex; gap: 7px; align-items: center; }
      .ld-btn-primary {
        height: 34px;
        padding: 0 13px;
        border: none;
        border-radius: 9px;
        background: #0284C7;
        color: #FFFFFF;
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
        white-space: nowrap;
      }
      .ld-btn-primary:hover { background: #0369A1; }
      .ld-btn-primary:disabled { opacity: 0.7; cursor: default; }
      .ld-btn-primary.saved { background: #059669; }
      .ld-btn-secondary {
        height: 32px;
        width: 100%;
        padding: 0 11px;
        border: 1px solid #E2E8F0;
        border-radius: 9px;
        background: #F8FAFC;
        color: #334155;
        font-size: 11.5px;
        font-weight: 700;
        cursor: pointer;
      }
      .ld-btn-secondary:hover { border-color: #0284C7; background: #F0F9FF; color: #0369A1; }
      .ld-status { font-size: 11.5px; color: #0284C7; font-weight: 600; min-height: 14px; }
      .ld-status.error { color: #DC2626; }
      .ld-status.ok { color: #059669; }

      /* Clean eJOY-Style YouTube Dual-Sub Overlay */
      .ld-yt-subbar {
        position: fixed;
        left: 50%;
        bottom: 76px;
        transform: translateX(-50%);
        width: min(820px, calc(100vw - 32px));
        background: rgba(15, 23, 42, 0.78);
        backdrop-filter: blur(10px);
        color: #FFFFFF;
        border: 1px solid rgba(255, 255, 255, 0.14);
        border-radius: 14px;
        padding: 8px 14px 9px;
        box-shadow: 0 14px 36px rgba(2, 6, 23, 0.42);
        display: none;
        flex-direction: column;
        gap: 4px;
        z-index: 2147483640;
        transition: background 0.18s ease, border-color 0.18s ease, padding 0.18s ease;
      }
      .ld-yt-subbar:hover,
      .ld-yt-subbar.show-controls {
        background: rgba(15, 23, 42, 0.90);
        border-color: rgba(56, 189, 248, 0.36);
        padding-top: 7px;
      }
      .ld-yt-subbar.theme-glass {
        background: rgba(15, 23, 42, 0.34);
        border-color: rgba(255, 255, 255, 0.16);
        backdrop-filter: blur(6px);
        box-shadow: 0 8px 20px rgba(2, 6, 23, 0.22);
      }
      .ld-yt-subbar.theme-contrast {
        background: #020617;
        border: 2px solid #FACC15;
        backdrop-filter: none;
        box-shadow: 0 22px 48px rgba(0, 0, 0, 0.72);
      }
      .ld-yt-subbar.theme-contrast .ld-yt-word {
        color: #FFFFFF;
        text-shadow: none;
      }
      .ld-yt-subbar.theme-contrast .ld-yt-vi-line {
        color: #FDE047;
      }
      .ld-yt-subhead {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        font-size: 11px;
        color: #94A3B8;
        cursor: grab;
        user-select: none;
        max-height: 0;
        opacity: 0;
        overflow: hidden;
        pointer-events: none;
        transition: max-height 0.18s ease, opacity 0.18s ease, margin-bottom 0.18s ease;
      }
      .ld-yt-subbar:hover .ld-yt-subhead,
      .ld-yt-subbar.show-controls .ld-yt-subhead {
        max-height: 34px;
        opacity: 1;
        pointer-events: auto;
        margin-bottom: 3px;
      }
      .ld-yt-subhead:active { cursor: grabbing; }
      .ld-yt-brand {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        font-weight: 700;
        color: #E2E8F0;
        white-space: nowrap;
      }
      .ld-yt-owl {
        width: 16px;
        height: 16px;
        border-radius: 4px;
        object-fit: cover;
      }
      .ld-yt-src {
        font-size: 10px;
        color: #7DD3FC;
        font-weight: 600;
      }
      .ld-yt-controls {
        display: flex;
        align-items: center;
        gap: 3px;
        flex-wrap: nowrap;
        justify-content: flex-end;
      }
      .ld-yt-ctrl {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        height: 23px;
        min-width: 24px;
        border: 1px solid rgba(255,255,255,0.14);
        background: rgba(255,255,255,0.08);
        color: #E2E8F0;
        border-radius: 6px;
        padding: 0 6px;
        font-size: 10.5px;
        font-weight: 700;
        cursor: pointer;
        white-space: nowrap;
        transition: background 0.12s ease, border-color 0.12s ease;
      }
      .ld-yt-ctrl:hover { border-color: #38BDF8; background: rgba(2, 132, 199, 0.35); color: #FFFFFF; }
      .ld-yt-ctrl.active {
        background: #0284C7;
        border-color: #38BDF8;
        color: #FFFFFF;
      }
      .ld-yt-ctrl.warn {
        background: #D97706;
        border-color: #FBBF24;
        color: #FFFFFF;
      }
      .ld-yt-en-line {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 2px 3px;
        font-weight: 700;
        line-height: 1.35;
        text-align: center;
      }
      .ld-yt-word {
        background: transparent;
        border: none;
        color: #FFFFFF;
        font-size: inherit;
        font-weight: 700;
        padding: 1px 4px;
        border-radius: 6px;
        cursor: pointer;
        transition: background 0.1s ease, color 0.1s ease;
      }
      .ld-yt-word:hover { background: rgba(37, 99, 235, 0.55); color: #DBEAFE; }
      .ld-yt-vi-line {
        color: #FCD34D;
        text-align: center;
        line-height: 1.38;
        font-weight: 600;
        padding: 1px 6px;
        border-radius: 6px;
        transition: filter 0.15s ease;
      }
      .ld-yt-vi-line.blurred {
        filter: blur(5px);
        cursor: pointer;
      }
      .ld-yt-vi-line.blurred:hover {
        filter: none;
      }
      .ld-yt-status {
        font-size: 13px;
        color: #CBD5E1;
        text-align: center;
        padding: 4px 0;
      }
      .ld-yt-progress {
        font-size: 11px;
        color: #93C5FD;
        text-align: center;
      }

      /* Interactive eJOY Transcript Side Drawer */
      .ld-drawer {
        position: fixed;
        top: 64px;
        right: 16px;
        bottom: 76px;
        width: 348px;
        max-width: calc(100vw - 32px);
        background: rgba(15, 23, 42, 0.96);
        backdrop-filter: blur(14px);
        color: #F8FAFC;
        border: 1px solid rgba(96, 165, 250, 0.28);
        border-radius: 18px;
        box-shadow: 0 24px 54px rgba(2, 6, 23, 0.62);
        display: none;
        flex-direction: column;
        overflow: hidden;
        z-index: 2147483642;
      }
      .ld-drawer-head {
        padding: 12px 14px;
        border-bottom: 1px solid rgba(255,255,255,0.1);
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      .ld-drawer-title { font-size: 13px; font-weight: 800; color: #FFFFFF; }
      .ld-drawer-search {
        margin: 10px 12px 8px;
        height: 34px;
        border-radius: 10px;
        border: 1px solid rgba(255,255,255,0.16);
        background: rgba(255,255,255,0.07);
        color: #FFFFFF;
        padding: 0 11px;
        font-size: 12.5px;
        outline: none;
      }
      .ld-drawer-search:focus { border-color: #60A5FA; }
      .ld-drawer-list {
        flex: 1;
        overflow-y: auto;
        padding: 4px 10px 12px;
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .ld-cue-row {
        text-align: left;
        background: rgba(255,255,255,0.04);
        border: 1px solid transparent;
        border-radius: 11px;
        padding: 8px 10px;
        cursor: pointer;
        transition: background 0.12s ease, border-color 0.12s ease;
      }
      .ld-cue-row:hover { background: rgba(255,255,255,0.09); border-color: rgba(96, 165, 250, 0.35); }
      .ld-cue-row.active {
        background: rgba(37, 99, 235, 0.28);
        border-color: rgba(96, 165, 250, 0.65);
      }
      .ld-cue-time {
        font-size: 10.5px;
        font-family: ui-monospace, monospace;
        color: #60A5FA;
        font-weight: 700;
        margin-bottom: 2px;
      }
      .ld-cue-en {
        font-size: 12.5px;
        font-weight: 600;
        color: #F8FAFC;
        line-height: 1.38;
      }
      .ld-cue-vi {
        font-size: 11.5px;
        color: #FCD34D;
        line-height: 1.35;
        margin-top: 2px;
      }
      .ld-drawer-hint {
        padding: 8px 12px;
        border-top: 1px solid rgba(255,255,255,0.08);
        font-size: 10.5px;
        color: #94A3B8;
        text-align: center;
      }
      .ld-drawer-actions {
        display: inline-flex;
        align-items: center;
        gap: 5px;
      }
      .ld-mini-btn {
        border: 1px solid rgba(255,255,255,0.18);
        background: rgba(255,255,255,0.08);
        color: #E2E8F0;
        border-radius: 7px;
        padding: 3px 7px;
        font-size: 10px;
        font-weight: 800;
        cursor: pointer;
        letter-spacing: 0.02em;
      }
      .ld-mini-btn:hover {
        border-color: #60A5FA;
        background: rgba(37, 99, 235, 0.35);
        color: #FFFFFF;
      }
      .ld-summary-card {
        position: fixed;
        top: 68px;
        right: 18px;
        width: min(392px, calc(100vw - 24px));
        max-height: min(78vh, 620px);
        overflow-y: auto;
        background: #FFFFFF;
        color: #0F172A;
        border: 1px solid #CBD5E1;
        border-radius: 16px;
        box-shadow: 0 24px 60px rgba(15, 23, 42, 0.30);
        padding: 15px 16px 14px;
        display: none;
        flex-direction: column;
        gap: 10px;
        z-index: 2147483645;
      }
      .ld-summary-head {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 10px;
        border-bottom: 1px solid #E2E8F0;
        padding-bottom: 9px;
      }
      .ld-summary-kicker {
        font-size: 10px;
        font-weight: 800;
        text-transform: uppercase;
        letter-spacing: 0.08em;
        color: #0284C7;
      }
      .ld-summary-title {
        font-size: 14px;
        font-weight: 800;
        color: #0F172A;
        line-height: 1.3;
        margin-top: 2px;
      }
      .ld-summary-body {
        font-size: 12.5px;
        line-height: 1.5;
        color: #334155;
        background: #F8FAFC;
        border: 1px solid #E2E8F0;
        border-radius: 11px;
        padding: 9px 11px;
      }
      .ld-summary-bullets {
        margin: 0;
        padding-left: 16px;
        display: flex;
        flex-direction: column;
        gap: 5px;
        font-size: 12px;
        color: #1E293B;
        line-height: 1.42;
      }
      .ld-summary-sec-title {
        font-size: 11px;
        font-weight: 800;
        color: #0F172A;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        margin-top: 2px;
      }
      .ld-vocab-list {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .ld-vocab-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        border: 1px solid #E2E8F0;
        background: #F8FAFC;
        border-radius: 10px;
        padding: 7px 9px;
      }
      .ld-vocab-info { min-width: 0; flex: 1; }
      .ld-vocab-top {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: wrap;
      }
      .ld-vocab-word { font-size: 12.5px; font-weight: 800; color: #0F172A; }
      .ld-vocab-cefr {
        font-size: 9.5px;
        font-weight: 800;
        color: #0369A1;
        background: #E0F2FE;
        border-radius: 5px;
        padding: 1px 5px;
      }
      .ld-vocab-vi {
        font-size: 11.5px;
        color: #475569;
        margin-top: 1px;
        line-height: 1.3;
      }
      .ld-vocab-save {
        flex-shrink: 0;
        border: none;
        background: #0284C7;
        color: #FFFFFF;
        border-radius: 7px;
        padding: 5px 9px;
        font-size: 10.5px;
        font-weight: 700;
        cursor: pointer;
      }
      .ld-vocab-save:hover { background: #0369A1; }
      .ld-vocab-save.saved { background: #059669; }
      .ld-toast {
        position: fixed;
        top: 18px;
        left: 50%;
        transform: translateX(-50%);
        background: #0F172A;
        color: #F8FAFC;
        border: 1px solid rgba(96, 165, 250, 0.45);
        border-radius: 999px;
        padding: 8px 14px;
        font-size: 12px;
        font-weight: 700;
        box-shadow: 0 12px 30px rgba(2, 6, 23, 0.36);
        z-index: 2147483647;
        display: none;
        white-space: nowrap;
        max-width: calc(100vw - 24px);
        overflow: hidden;
        text-overflow: ellipsis;
      }
    `;
    shadowRoot.appendChild(style);

    bubbleBtn = document.createElement('button');
    bubbleBtn.type = 'button';
    bubbleBtn.className = 'ld-bubble';
    bubbleBtn.title = 'Tra từ với Hualolend';
    const owlUrl = getOwlIconUrl();
    if (owlUrl) {
      const img = document.createElement('img');
      img.src = owlUrl;
      img.alt = 'Hualolend';
      bubbleBtn.appendChild(img);
    } else {
      bubbleBtn.textContent = 'H';
    }
    bubbleBtn.addEventListener('mousedown', (e) => e.stopPropagation());
    bubbleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const rect = bubbleBtn.getBoundingClientRect();
      bubbleBtn.style.display = 'none';
      openDictionaryCard(lastSelectionText, lastContextSentence, rect.left, rect.bottom + 8, false);
    });
    shadowRoot.appendChild(bubbleBtn);

    ytSubBarEl = document.createElement('div');
    ytSubBarEl.className = 'ld-yt-subbar';
    ytSubBarEl.addEventListener('mousedown', (e) => e.stopPropagation());
    ytSubBarEl.addEventListener('mouseenter', () => {
      if (!settings.ytHoverPause) return;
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

    ytDrawerEl = document.createElement('aside');
    ytDrawerEl.className = 'ld-drawer';
    ytDrawerEl.addEventListener('mousedown', (e) => e.stopPropagation());
    shadowRoot.appendChild(ytDrawerEl);

    cardEl = document.createElement('div');
    cardEl.className = 'ld-card';
    cardEl.addEventListener('mousedown', (e) => e.stopPropagation());
    shadowRoot.appendChild(cardEl);

    summaryCardEl = document.createElement('section');
    summaryCardEl.className = 'ld-summary-card';
    summaryCardEl.addEventListener('mousedown', (e) => e.stopPropagation());
    shadowRoot.appendChild(summaryCardEl);

    toastEl = document.createElement('div');
    toastEl.className = 'ld-toast';
    shadowRoot.appendChild(toastEl);

    applyBarPosition();
  }

  function speakWord(text, accent) {
    if (!('speechSynthesis' in window) || !text) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = accent === 'UK' ? 'en-GB' : 'en-US';
    utter.rate = 0.95;
    window.speechSynthesis.speak(utter);
  }

  function positionElement(el, left, top, w, h) {
    const clampedLeft = Math.max(12, Math.min(window.innerWidth - w - 12, left));
    const clampedTop = Math.max(12, Math.min(window.innerHeight - h - 12, top));
    el.style.left = `${Math.round(clampedLeft)}px`;
    el.style.top = `${Math.round(clampedTop)}px`;
  }

  function closeDictionaryCard() {
    if (cardEl) cardEl.style.display = 'none';
    if (cardPausedVideo) {
      cardPausedVideo = false;
      const video = document.querySelector('video');
      if (video && video.paused) {
        void video.play().catch(() => undefined);
      }
    }
  }

  function renderCardState({ loading, error, data, aiContext }) {
    ensureShadowHost();
    cardEl.replaceChildren();

    const head = document.createElement('div');
    head.className = 'ld-card-head';
    const brand = document.createElement('div');
    brand.className = 'ld-brand';
    const owlUrl = getOwlIconUrl();
    if (owlUrl) {
      const owlImg = document.createElement('img');
      owlImg.src = owlUrl;
      owlImg.alt = 'Hualolend';
      owlImg.className = 'ld-brand-owl';
      brand.appendChild(owlImg);
    }
    const title = document.createElement('span');
    title.textContent = 'Hualolend';
    brand.appendChild(title);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'ld-close';
    closeBtn.textContent = '×';
    closeBtn.setAttribute('aria-label', 'Đóng');
    closeBtn.addEventListener('click', closeDictionaryCard);
    head.append(brand, closeBtn);
    cardEl.appendChild(head);

    const body = document.createElement('div');
    body.className = 'ld-body';

    if (loading) {
      const msg = document.createElement('div');
      msg.className = 'ld-status';
      msg.textContent = `Đang tra "${lastSelectionText}"...`;
      body.appendChild(msg);
      cardEl.appendChild(body);
      return;
    }

    if (error) {
      const err = document.createElement('div');
      err.className = 'ld-status error';
      err.textContent = error;
      body.appendChild(err);
      cardEl.appendChild(body);
      return;
    }

    if (!data) return;

    const wordRow = document.createElement('div');
    wordRow.className = 'ld-word-row';
    const wordEl = document.createElement('span');
    wordEl.className = 'ld-word';
    wordEl.textContent = data.word || lastSelectionText;
    wordRow.appendChild(wordEl);

    if (data.phonetic) {
      const ipaEl = document.createElement('span');
      ipaEl.className = 'ld-ipa';
      ipaEl.textContent = data.phonetic;
      wordRow.appendChild(ipaEl);
    }
    if (data.partOfSpeech) {
      const posEl = document.createElement('span');
      posEl.className = 'ld-pos';
      posEl.textContent = data.partOfSpeech;
      wordRow.appendChild(posEl);
    }
    body.appendChild(wordRow);

    const voiceRow = document.createElement('div');
    voiceRow.className = 'ld-voice-row';
    ['US', 'UK'].forEach((acc) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ld-voice-btn';
      btn.appendChild(makeSvg([
        ['polygon', { points: '11 5 6 9 2 9 2 15 6 15 11 19 11 5' }],
        ['path', { d: 'M15.54 8.46a5 5 0 0 1 0 7.07' }],
      ], 12));
      const lbl = document.createElement('span');
      lbl.textContent = acc;
      btn.appendChild(lbl);
      btn.addEventListener('click', () => speakWord(data.word || lastSelectionText, acc));
      voiceRow.appendChild(btn);
    });
    body.appendChild(voiceRow);

    const meaningEl = document.createElement('div');
    meaningEl.className = 'ld-meaning';
    meaningEl.textContent = data.meaningVi || '';
    body.appendChild(meaningEl);

    if (Array.isArray(data.synonyms) && data.synonyms.length > 0) {
      const synRow = document.createElement('div');
      synRow.className = 'ld-syns';
      data.synonyms.slice(0, 3).forEach((s) => {
        const chip = document.createElement('span');
        chip.className = 'ld-syn-chip';
        chip.textContent = String(s);
        synRow.appendChild(chip);
      });
      body.appendChild(synRow);
    }

    if (data.exampleEn || data.exampleVi) {
      const exBox = document.createElement('div');
      exBox.className = 'ld-example-box';
      if (data.exampleEn) {
        const en = document.createElement('div');
        en.className = 'ld-example-en';
        en.textContent = data.exampleEn;
        exBox.appendChild(en);
      }
      if (data.exampleVi) {
        const vi = document.createElement('div');
        vi.className = 'ld-example-vi';
        vi.textContent = data.exampleVi;
        exBox.appendChild(vi);
      }
      body.appendChild(exBox);
    }

    if (aiContext && aiContext.translationVi) {
      const ctxBox = document.createElement('div');
      ctxBox.className = 'ld-example-box';
      const ctxTitle = document.createElement('div');
      ctxTitle.className = 'ld-example-en';
      ctxTitle.textContent = 'Ngữ cảnh câu: ' + aiContext.translationVi;
      ctxBox.appendChild(ctxTitle);
      if (Array.isArray(aiContext.grammarNotes) && aiContext.grammarNotes[0]) {
        const note = document.createElement('div');
        note.className = 'ld-example-vi';
        note.textContent = aiContext.grammarNotes[0];
        ctxBox.appendChild(note);
      }
      body.appendChild(ctxBox);
    }

    const statusEl = document.createElement('div');
    statusEl.className = 'ld-status';

    const saveBar = document.createElement('div');
    saveBar.className = 'ld-save-bar';

    const wbSelect = document.createElement('select');
    wbSelect.className = 'ld-wb-select';
    wbSelect.setAttribute('aria-label', 'Chọn sổ từ');
    const wbList = Array.isArray(wordbooks) && wordbooks.length > 0 ? wordbooks : DEFAULT_WORDBOOKS;
    wbList.forEach((wb) => {
      if (!wb || !wb.id || !wb.nameVi) return;
      const opt = document.createElement('option');
      opt.value = wb.id;
      opt.textContent = wb.nameVi;
      wbSelect.appendChild(opt);
    });
    const wantedWb = settings.selectedWordbookId || 'wb-video';
    wbSelect.value = wbList.some((wb) => wb && wb.id === wantedWb) ? wantedWb : wbList[0].id;
    wbSelect.addEventListener('change', () => {
      persistSettingPatch({ selectedWordbookId: wbSelect.value });
    });

    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'ld-btn-primary';
    saveBtn.textContent = 'Lưu từ';
    saveBtn.addEventListener('click', () => {
      saveBtn.disabled = true;
      statusEl.className = 'ld-status';
      statusEl.textContent = 'Đang đồng bộ về Hualolend...';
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
            sourceUrl: buildTimestampedSourceUrl(),
            sourceTitle: ytVideoTitle || document.title,
            wordbookId: wbSelect.value || settings.selectedWordbookId || 'wb-video',
          },
        },
        (resp) => {
          if (resp && resp.ok) {
            saveBtn.textContent = '✓ Đã lưu';
            saveBtn.classList.add('saved');
            statusEl.className = 'ld-status ok';
            statusEl.textContent = 'Đã đồng bộ về Sổ từ Hualolend.';
          } else {
            saveBtn.disabled = false;
            statusEl.className = 'ld-status error';
            statusEl.textContent = (resp && resp.error) || 'Không lưu được.';
          }
        },
      );
    });

    saveBar.append(wbSelect, saveBtn);

    const ctxBtn = document.createElement('button');
    ctxBtn.type = 'button';
    ctxBtn.className = 'ld-btn-secondary';
    ctxBtn.textContent = 'Giải thích & dịch cả câu ngữ cảnh';
    ctxBtn.addEventListener('click', () => {
      const targetText = lastContextSentence || data.exampleEn || data.word;
      if (!targetText) return;
      ctxBtn.disabled = true;
      statusEl.className = 'ld-status';
      statusEl.textContent = 'Đang phân tích ngữ cảnh AI...';
      chrome.runtime.sendMessage(
        { type: 'LL_EXPLAIN_CONTEXT', text: targetText },
        (resp) => {
          ctxBtn.disabled = false;
          if (resp && resp.ok) {
            renderCardState({ loading: false, data: currentDefined, aiContext: resp.data });
          } else {
            statusEl.className = 'ld-status error';
            statusEl.textContent = (resp && resp.error) || 'Chưa phân tích được ngữ cảnh.';
          }
        },
      );
    });

    body.append(saveBar, ctxBtn, statusEl);
    cardEl.appendChild(body);
  }

  function openDictionaryCard(word, contextSentence, left, top, shouldPauseVideo) {
    lastSelectionText = word;
    lastContextSentence = contextSentence || word;
    if (shouldPauseVideo) {
      const video = document.querySelector('video');
      if (video && !video.paused) {
        video.pause();
        cardPausedVideo = true;
      }
    }
    ensureShadowHost();
    cardEl.style.display = 'block';
    positionElement(cardEl, left, top, 352, 300);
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

  // Listen for native caption response from MAIN-world yt_bridge.js
  window.addEventListener('message', (event) => {
    if (event.source !== window) return;
    if (event.origin !== window.location.origin) return;
    const msg = event.data;
    if (!msg || msg.source !== BRIDGE_RES || !msg.requestId) return;
    const resolver = ytPendingReqMap.get(msg.requestId);
    if (resolver) {
      ytPendingReqMap.delete(msg.requestId);
      resolver(msg);
    }
  });

  function requestNativeYouTubeCaptions(videoId) {
    return new Promise((resolve) => {
      const requestId = `ld-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const timer = window.setTimeout(() => {
        ytPendingReqMap.delete(requestId);
        resolve({ ok: false, reason: 'TIMEOUT' });
      }, 4800);
      ytPendingReqMap.set(requestId, (resp) => {
        window.clearTimeout(timer);
        resolve(resp);
      });
      window.postMessage(
        { source: BRIDGE_REQ, type: 'FETCH_NATIVE_CAPTIONS', requestId, videoId },
        window.location.origin,
      );
    });
  }

  function findActiveCueIndex(nowSec) {
    for (let i = 0; i < ytCues.length; i += 1) {
      const c = ytCues[i];
      if (nowSec >= Number(c.startSec || 0) - 0.08 && nowSec <= Number(c.endSec || 0) + 0.22) {
        return i;
      }
    }
    return -1;
  }

  function seekToCue(idx) {
    const video = document.querySelector('video');
    if (!video || !ytCues[idx]) return;
    video.currentTime = Math.max(0, Number(ytCues[idx].startSec || 0));
    ytLastAutoPausedIdx = -1;
    ytLastCueIndex = -2;
    syncYouTubeCueNow();
    if (video.paused) {
      void video.play().catch(() => undefined);
    }
  }

  function jumpRelativeCue(delta) {
    if (ytCues.length === 0) return;
    const video = document.querySelector('video');
    const now = video ? video.currentTime : 0;
    let curIdx = findActiveCueIndex(now);
    if (curIdx < 0) {
      // Find nearest cue ahead
      curIdx = ytCues.findIndex((c) => Number(c.startSec || 0) > now);
      if (curIdx < 0) curIdx = ytCues.length - 1;
      if (delta < 0) curIdx = Math.max(0, curIdx - 1);
      seekToCue(curIdx);
      return;
    }
    const target = Math.max(0, Math.min(ytCues.length - 1, curIdx + delta));
    seekToCue(target);
  }

  function cycleDisplayMode() {
    const order = ['dual', 'blur-vi', 'en'];
    const idx = order.indexOf(ytDisplayMode);
    ytDisplayMode = order[(idx + 1) % order.length];
    persistSettingPatch({ ytDisplayMode });
    ytLastCueIndex = -2;
    if (activePlatform === 'netflix') {
      renderYouTubeSubtitleCue(
        netflixLastText ? { en: netflixLastText, vi: netflixLiveViCache.get(netflixLastText.toLowerCase()) || '' } : null,
        null,
      );
    } else {
      syncYouTubeCueNow();
    }
  }

  function cyclePlaybackSpeed() {
    const video = document.querySelector('video');
    if (!video) return;
    const speeds = [0.75, 1, 1.25, 1.5];
    const cur = video.playbackRate || 1;
    const idx = speeds.findIndex((s) => Math.abs(s - cur) < 0.08);
    video.playbackRate = speeds[(idx + 1) % speeds.length];
    ytLastCueIndex = -2;
    syncYouTubeCueNow();
  }

  function getModeLabel() {
    if (ytDisplayMode === 'blur-vi') return 'Mờ VI';
    if (ytDisplayMode === 'en') return 'Chỉ EN';
    return 'Song ngữ';
  }

  async function translateMissingCuesWindow(startIdx) {
    if (ytTranslating || ytCues.length === 0) return;
    const begin = Math.max(0, startIdx);
    const missingIdxs = [];
    for (let i = begin; i < Math.min(ytCues.length, begin + 22); i += 1) {
      if (!ytCues[i].vi && ytCues[i].en) missingIdxs.push(i);
    }
    if (missingIdxs.length === 0) {
      // Check earlier missing lines too
      for (let i = 0; i < Math.min(ytCues.length, 40); i += 1) {
        if (!ytCues[i].vi && ytCues[i].en) {
          missingIdxs.push(i);
          if (missingIdxs.length >= 22) break;
        }
      }
    }
    if (missingIdxs.length === 0) return;

    ytTranslating = true;
    const reqVid = ytLastVideoId;
    const lines = missingIdxs.map((i) => ytCues[i].en);
    chrome.runtime.sendMessage({ type: 'LL_TRANSLATE_CUES', lines }, (resp) => {
      ytTranslating = false;
      if (ytLastVideoId !== reqVid || !ytOverlayActive) return;
      if (resp && resp.ok && Array.isArray(resp.translations)) {
        missingIdxs.forEach((cueIdx, i) => {
          const vi = String(resp.translations[i] || '').trim();
          if (vi && ytCues[cueIdx]) ytCues[cueIdx].vi = vi;
        });
        ytLastCueIndex = -2;
        syncYouTubeCueNow();
        if (ytDrawerOpen) renderTranscriptDrawer();

        // Keep backfilling next chunk smoothly
        if (ytCues.some((c) => !c.vi && c.en)) {
          window.setTimeout(() => {
            if (ytOverlayActive && ytLastVideoId === reqVid) {
              void translateMissingCuesWindow(begin + 22);
            }
          }, 450);
        }
      }
    });
  }

  function renderTranscriptDrawer() {
    ensureShadowHost();
    if (!ytDrawerOpen) {
      ytDrawerEl.style.display = 'none';
      return;
    }
    ytDrawerEl.style.display = 'flex';
    ytDrawerEl.replaceChildren();

    const head = document.createElement('div');
    head.className = 'ld-drawer-head';
    const title = document.createElement('div');
    title.className = 'ld-drawer-title';
    title.textContent = `Transcript (${ytCues.length} câu)`;
    const actWrap = document.createElement('div');
    actWrap.className = 'ld-drawer-actions';
    const srtBtn = document.createElement('button');
    srtBtn.type = 'button';
    srtBtn.className = 'ld-mini-btn';
    srtBtn.textContent = '.SRT';
    srtBtn.title = 'Tải phụ đề định dạng SRT';
    srtBtn.addEventListener('click', () => exportTranscriptFile('srt'));
    const txtBtn = document.createElement('button');
    txtBtn.type = 'button';
    txtBtn.className = 'ld-mini-btn';
    txtBtn.textContent = '.TXT';
    txtBtn.title = 'Tải transcript song ngữ dạng TXT';
    txtBtn.addEventListener('click', () => exportTranscriptFile('txt'));
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'ld-close dark-ctx';
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', () => {
      ytDrawerOpen = false;
      renderTranscriptDrawer();
      ytLastCueIndex = -2;
      syncYouTubeCueNow();
    });
    actWrap.append(srtBtn, txtBtn, closeBtn);
    head.append(title, actWrap);
    ytDrawerEl.appendChild(head);

    const search = document.createElement('input');
    search.type = 'text';
    search.className = 'ld-drawer-search';
    search.placeholder = 'Tìm từ khóa trong phụ đề...';
    search.value = ytDrawerFilter;
    search.addEventListener('input', () => {
      ytDrawerFilter = search.value;
      renderDrawerListOnly();
    });
    ytDrawerEl.appendChild(search);

    const list = document.createElement('div');
    list.className = 'ld-drawer-list';
    list.id = 'ld-drawer-list';
    ytDrawerEl.appendChild(list);

    const hint = document.createElement('div');
    hint.className = 'ld-drawer-hint';
    hint.textContent = 'Bấm câu để tua video · Phím tắt: A/S/D · R tự dừng · V đổi sub';
    ytDrawerEl.appendChild(hint);

    renderDrawerListOnly();
  }

  function renderDrawerListOnly() {
    const list = shadowRoot?.getElementById('ld-drawer-list');
    if (!list) return;
    list.replaceChildren();
    const q = ytDrawerFilter.trim().toLowerCase();
    const activeIdx = ytLastCueIndex;

    const filtered = ytCues
      .map((c, idx) => ({ c, idx }))
      .filter(({ c }) => {
        if (!q) return true;
        return (
          String(c.en || '').toLowerCase().includes(q) ||
          String(c.vi || '').toLowerCase().includes(q)
        );
      });

    if (filtered.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'ld-yt-status';
      empty.textContent = ytCues.length === 0 ? 'Chưa có phụ đề.' : 'Không tìm thấy dòng khớp.';
      list.appendChild(empty);
      return;
    }

    filtered.forEach(({ c, idx }) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `ld-cue-row${idx === activeIdx ? ' active' : ''}`;
      btn.dataset.cueIdx = String(idx);
      const t = document.createElement('div');
      t.className = 'ld-cue-time';
      t.textContent = formatTime(c.startSec);
      const en = document.createElement('div');
      en.className = 'ld-cue-en';
      en.textContent = c.en || '';
      btn.append(t, en);
      if (ytDisplayMode !== 'en' && c.vi) {
        const vi = document.createElement('div');
        vi.className = 'ld-cue-vi';
        vi.textContent = c.vi;
        btn.appendChild(vi);
      }
      btn.addEventListener('click', () => seekToCue(idx));
      list.appendChild(btn);
    });
  }

  function highlightActiveDrawerRow(activeIdx) {
    if (!ytDrawerOpen || !shadowRoot) return;
    const list = shadowRoot.getElementById('ld-drawer-list');
    if (!list) return;
    const prev = list.querySelector('.ld-cue-row.active');
    if (prev) prev.classList.remove('active');
    const cur = list.querySelector(`.ld-cue-row[data-cue-idx="${activeIdx}"]`);
    if (cur) {
      cur.classList.add('active');
      cur.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }

  function attachBarDrag(handleEl) {
    handleEl.addEventListener('mousedown', (e) => {
      if (e.target && e.target.tagName === 'BUTTON') return;
      e.preventDefault();
      e.stopPropagation();
      const rect = ytSubBarEl.getBoundingClientRect();
      ytDragging = true;
      ytDragOffset = { x: e.clientX - rect.left, y: rect.bottom - e.clientY };
    });
  }

  document.addEventListener('mousemove', (e) => {
    if (!ytDragging || !ytSubBarEl) return;
    const left = Math.max(12, Math.min(window.innerWidth - ytSubBarEl.offsetWidth - 12, e.clientX - ytDragOffset.x));
    const bottom = Math.max(58, Math.min(window.innerHeight - ytSubBarEl.offsetHeight - 12, window.innerHeight - (e.clientY + ytDragOffset.y)));
    ytBarCustomPos = { left, bottom };
    applyBarPosition();
  });

  document.addEventListener('mouseup', () => {
    if (!ytDragging) return;
    ytDragging = false;
    if (ytBarCustomPos) {
      chrome.storage.local.set({ llYtBarPos: ytBarCustomPos });
    }
  });

  function renderYouTubeSubtitleCue(cue, statusMessage) {
    ensureShadowHost();
    const theme = settings.ytSubTheme === 'glass' || settings.ytSubTheme === 'contrast'
      ? settings.ytSubTheme
      : 'dark';
    const showControls = Boolean(statusMessage) || !cue || ytDrawerOpen || ytAutoPause || ytLoopCue;
    ytSubBarEl.className = `ld-yt-subbar theme-${theme}${showControls ? ' show-controls' : ''}`;
    applyBarPosition();
    ytSubBarEl.replaceChildren();

    const video = document.querySelector('video');
    const curSpeed = video ? Number(video.playbackRate || 1) : 1;

    const head = document.createElement('div');
    head.className = 'ld-yt-subhead';
    attachBarDrag(head);

    const brand = document.createElement('div');
    brand.className = 'ld-yt-brand';
    const owlUrl = getOwlIconUrl();
    if (owlUrl) {
      const owlImg = document.createElement('img');
      owlImg.src = owlUrl;
      owlImg.alt = '';
      owlImg.className = 'ld-yt-owl';
      brand.appendChild(owlImg);
    }
    const name = document.createElement('span');
    name.textContent = 'Hualolend';
    brand.appendChild(name);
    if (ytSubSourceLabel) {
      const src = document.createElement('span');
      src.className = 'ld-yt-src';
      src.textContent = `· ${ytSubSourceLabel}`;
      brand.appendChild(src);
    }

    const ctrls = document.createElement('div');
    ctrls.className = 'ld-yt-controls';

    const makeCtrl = (content, title, cls, onClick) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `ld-yt-ctrl${cls ? ' ' + cls : ''}`;
      if (typeof content === 'string') b.textContent = content;
      else b.appendChild(content);
      b.title = title;
      b.addEventListener('click', (ev) => {
        ev.stopPropagation();
        onClick();
      });
      return b;
    };

    const prevBtn = makeCtrl(makeSvg([['polyline', { points: '15 18 9 12 15 6' }]], 12), 'Câu trước (A)', '', () => jumpRelativeCue(-1));
    const loopBtn = makeCtrl(makeSvg([['polyline', { points: '17 1 21 5 17 9' }], ['path', { d: 'M3 11V9a4 4 0 0 1 4-4h14' }], ['polyline', { points: '7 23 3 19 7 15' }], ['path', { d: 'M21 13v2a4 4 0 0 1-4 4H3' }]], 11), 'Lặp câu (L)', ytLoopCue ? 'active' : '', () => {
      ytLoopCue = !ytLoopCue;
      ytLastCueIndex = -2;
      syncYouTubeCueNow();
    });
    const nextBtn = makeCtrl(makeSvg([['polyline', { points: '9 18 15 12 9 6' }]], 12), 'Câu tiếp theo (D)', '', () => jumpRelativeCue(1));
    const pauseBtn = makeCtrl(
      makeSvg([['rect', { x: 6, y: 4, width: 4, height: 16 }], ['rect', { x: 14, y: 4, width: 4, height: 16 }]], 11),
      'Tự dừng cuối câu — Shadowing (R)',
      ytAutoPause ? 'warn' : '',
      () => {
        ytAutoPause = !ytAutoPause;
        persistSettingPatch({ ytAutoPause });
        ytLastAutoPausedIdx = -1;
        ytLastCueIndex = -2;
        syncYouTubeCueNow();
      },
    );
    const speedBtn = makeCtrl(`${curSpeed}×`, 'Đổi tốc độ phát', '', cyclePlaybackSpeed);
    const modeBtn = makeCtrl(getModeLabel(), 'Đổi chế độ phụ đề (V)', '', cycleDisplayMode);
    const fontBtn = makeCtrl('A+', 'Đổi cỡ chữ phụ đề', '', () => {
      ytFontSize = ytFontSize >= 25 ? 16 : ytFontSize + 3;
      persistSettingPatch({ ytFontSize });
      ytLastCueIndex = -2;
      syncYouTubeCueNow();
    });
    const drawerBtn = makeCtrl('Transcript', 'Mở ngăn phụ đề đồng bộ (T)', ytDrawerOpen ? 'active' : '', () => {
      ytDrawerOpen = !ytDrawerOpen;
      renderTranscriptDrawer();
      ytLastCueIndex = -2;
      syncYouTubeCueNow();
    });
    const aiSumBtn = makeCtrl('AI', 'Tóm tắt AI & trích xuất từ vựng video', '', () => {
      void openPageSummaryCard();
    });
    const closeSubBtn = makeCtrl('×', 'Ẩn phụ đề', '', stopYouTubeDualSub);

    ctrls.append(prevBtn, loopBtn, nextBtn, pauseBtn, speedBtn, modeBtn, fontBtn, drawerBtn, aiSumBtn, closeSubBtn);
    head.append(brand, ctrls);
    ytSubBarEl.appendChild(head);

    if (statusMessage) {
      const msg = document.createElement('div');
      msg.className = 'ld-yt-status';
      msg.textContent = statusMessage;
      ytSubBarEl.appendChild(msg);
      return;
    }

    if (!cue) {
      const wait = document.createElement('div');
      wait.className = 'ld-yt-status';
      wait.textContent = 'Đang phát — bấm bất kỳ từ nào khi phụ đề xuất hiện để tra nhanh...';
      ytSubBarEl.appendChild(wait);
      return;
    }

    const enWrap = document.createElement('div');
    enWrap.className = 'ld-yt-en-line';
    enWrap.style.fontSize = `${ytFontSize}px`;
    enWrap.addEventListener('mouseup', (ev) => {
      const sel = shadowRoot && typeof shadowRoot.getSelection === 'function'
        ? shadowRoot.getSelection()
        : window.getSelection();
      const raw = sel ? sel.toString().trim() : '';
      if (raw && raw.includes(' ') && raw.length <= 64 && raw.split(/\s+/).length <= 5) {
        ev.stopPropagation();
        const rect = enWrap.getBoundingClientRect();
        openDictionaryCard(raw, cue.en, rect.left + rect.width / 2 - 176, Math.max(16, rect.top - 320), true);
      }
    });
    const tokens = String(cue.en || '').split(/\s+/).filter(Boolean);
    tokens.forEach((rawToken) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ld-yt-word';
      btn.textContent = rawToken;
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const sel = window.getSelection();
        if (sel && sel.toString().trim().includes(' ')) return;
        const cleaned = rawToken.replace(/[^a-zA-Z'-]/g, '');
        if (!cleaned) return;
        const rect = btn.getBoundingClientRect();
        openDictionaryCard(cleaned, cue.en, rect.left - 80, Math.max(16, rect.top - 320), true);
      });
      enWrap.appendChild(btn);
    });
    ytSubBarEl.appendChild(enWrap);

    if (ytDisplayMode !== 'en') {
      if (cue.vi) {
        const viLine = document.createElement('div');
        viLine.className = `ld-yt-vi-line${ytDisplayMode === 'blur-vi' ? ' blurred' : ''}`;
        viLine.style.fontSize = `${Math.max(13, ytFontSize - 4)}px`;
        viLine.textContent = cue.vi;
        if (ytDisplayMode === 'blur-vi') {
          viLine.title = 'Di chuột vào để hiện nghĩa tiếng Việt';
        }
        ytSubBarEl.appendChild(viLine);
      } else if (ytTranslating) {
        const loadingVi = document.createElement('div');
        loadingVi.className = 'ld-yt-progress';
        loadingVi.textContent = 'Đang dịch phụ đề tiếng Việt...';
        ytSubBarEl.appendChild(loadingVi);
      }
    }
  }

  function syncYouTubeCueNow() {
    if (!ytOverlayActive || !ytSubBarEl) return;
    const video = document.querySelector('video');
    const now = video ? video.currentTime : 0;
    const foundIdx = findActiveCueIndex(now);

    // Handle Loop Current Sentence
    if (ytLoopCue && ytLastCueIndex >= 0 && ytCues[ytLastCueIndex] && video && !video.paused) {
      const activeCue = ytCues[ytLastCueIndex];
      if (now >= Number(activeCue.endSec || 0) + 0.05) {
        video.currentTime = Math.max(0, Number(activeCue.startSec || 0));
        return;
      }
    }

    // Handle Shadowing Auto-Pause right at the end of a sentence
    if (
      ytAutoPause &&
      ytLastCueIndex >= 0 &&
      ytLastCueIndex !== ytLastAutoPausedIdx &&
      ytCues[ytLastCueIndex] &&
      video &&
      !video.paused
    ) {
      const activeCue = ytCues[ytLastCueIndex];
      if (now >= Number(activeCue.endSec || 0) - 0.04) {
        video.pause();
        ytLastAutoPausedIdx = ytLastCueIndex;
        return;
      }
    }

    if (foundIdx === ytLastCueIndex) return;
    ytLastCueIndex = foundIdx;
    renderYouTubeSubtitleCue(foundIdx >= 0 ? ytCues[foundIdx] : null, null);
    highlightActiveDrawerRow(foundIdx);

    if (foundIdx >= 0 && !ytCues[foundIdx].vi && ytDisplayMode !== 'en' && !ytTranslating) {
      void translateMissingCuesWindow(foundIdx);
    }
  }

  function setNetflixNativeSubHidden(hidden) {
    if (hidden) {
      if (!netflixHideStyleEl) {
        netflixHideStyleEl = document.createElement('style');
        netflixHideStyleEl.id = 'linguadex-hide-netflix-subs';
        netflixHideStyleEl.textContent = '.player-timedtext { opacity: 0 !important; pointer-events: none !important; }';
        document.head.appendChild(netflixHideStyleEl);
      }
    } else if (netflixHideStyleEl) {
      netflixHideStyleEl.remove();
      netflixHideStyleEl = null;
    }
  }

  function startNetflixObserver() {
    if (netflixObserver) netflixObserver.disconnect();
    setNetflixNativeSubHidden(true);
    ytSubSourceLabel = 'Netflix · AI dịch';
    renderYouTubeSubtitleCue(null, 'Đang bắt phụ đề Netflix trực tiếp...');

    const processNetflixText = () => {
      if (!ytOverlayActive || activePlatform !== 'netflix') return;
      const container = document.querySelector('.player-timedtext-text-container');
      const raw = container ? (container.innerText || container.textContent || '').replace(/\s+/g, ' ').trim() : '';
      if (!raw || raw === netflixLastText) return;
      netflixLastText = raw;
      const key = raw.toLowerCase();
      const cachedVi = netflixLiveViCache.get(key) || '';
      renderYouTubeSubtitleCue({ en: raw, vi: cachedVi }, null);
      if (!cachedVi && ytDisplayMode !== 'en') {
        chrome.runtime.sendMessage({ type: 'LL_TRANSLATE_CUES', lines: [raw] }, (resp) => {
          if (resp && resp.ok && Array.isArray(resp.translations) && resp.translations[0]) {
            const vi = String(resp.translations[0]).trim();
            netflixLiveViCache.set(key, vi);
            if (netflixLastText === raw && ytOverlayActive) {
              renderYouTubeSubtitleCue({ en: raw, vi }, null);
            }
          }
        });
      }
    };

    netflixObserver = new MutationObserver(processNetflixText);
    netflixObserver.observe(document.body, { childList: true, subtree: true, characterData: true });
    processNetflixText();
  }

  function loadHtml5VideoTextTracks() {
    const video = document.querySelector('video');
    if (!video || !video.textTracks) return [];
    let bestTrack = null;
    for (let i = 0; i < video.textTracks.length; i += 1) {
      const t = video.textTracks[i];
      if (!t || (t.kind !== 'subtitles' && t.kind !== 'captions')) continue;
      if (String(t.language || '').toLowerCase().startsWith('en')) {
        bestTrack = t;
        break;
      }
      if (!bestTrack) bestTrack = t;
    }
    if (!bestTrack) return [];
    bestTrack.mode = 'hidden';
    const cues = [];
    const list = bestTrack.cues || [];
    for (let i = 0; i < list.length; i += 1) {
      const c = list[i];
      const text = String(c.text || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      if (!text) continue;
      cues.push({
        startSec: Math.round(Number(c.startTime || 0) * 100) / 100,
        endSec: Math.round(Number(c.endTime || 0) * 100) / 100,
        en: text,
        vi: '',
      });
    }
    return cues;
  }

  function stopYouTubeDualSub() {
    ytOverlayActive = false;
    ytLastCueIndex = -2;
    ytDrawerOpen = false;
    if (netflixObserver) {
      netflixObserver.disconnect();
      netflixObserver = null;
    }
    netflixLastText = '';
    setNetflixNativeSubHidden(false);
    if (ytSyncTimer) {
      window.clearInterval(ytSyncTimer);
      ytSyncTimer = null;
    }
    if (ytSubBarEl) ytSubBarEl.style.display = 'none';
    if (ytDrawerEl) ytDrawerEl.style.display = 'none';
    const toggleBtn = document.getElementById('linguadex-ejoy-yt-subtoggle');
    if (toggleBtn) {
      const label = toggleBtn.querySelector('.linguadex-yt-label');
      if (label) label.textContent = 'Song ngữ';
      toggleBtn.classList.remove('active');
      toggleBtn.classList.add('primary');
    }
  }

  async function startYouTubeDualSub() {
    const platform = detectSupportedVideoPlatform();
    if (platform === 'none') return;
    activePlatform = platform;
    ensureShadowHost();
    ytOverlayActive = true;
    ytSubBarEl.style.display = 'flex';
    const toggleBtn = document.getElementById('linguadex-ejoy-yt-subtoggle');
    if (toggleBtn) {
      const label = toggleBtn.querySelector('.linguadex-yt-label');
      if (label) label.textContent = 'Đang bật';
      toggleBtn.classList.remove('primary');
      toggleBtn.classList.add('active');
    }

    if (platform === 'netflix') {
      startNetflixObserver();
      return;
    }

    if (platform === 'html5') {
      const cues = loadHtml5VideoTextTracks();
      if (cues.length === 0) {
        renderYouTubeSubtitleCue(null, 'Video này chưa có track phụ đề HTML5 để hiển thị.');
        return;
      }
      ytCues = cues;
      ytLastVideoId = window.location.href;
      ytVideoTitle = document.title;
      ytSubSourceLabel = 'HTML5 · AI dịch';
      ytLastCueIndex = -2;
      syncYouTubeCueNow();
      if (ytDrawerOpen) renderTranscriptDrawer();
      if (!ytSyncTimer) ytSyncTimer = window.setInterval(syncYouTubeCueNow, 150);
      void translateMissingCuesWindow(0);
      return;
    }

    const vid = getYouTubeVideoId();
    if (vid && vid === ytLastVideoId && ytCues.length > 0) {
      ytLastCueIndex = -2;
      syncYouTubeCueNow();
      if (!ytSyncTimer) ytSyncTimer = window.setInterval(syncYouTubeCueNow, 150);
      return;
    }

    ytLastVideoId = vid;
    ytCues = [];
    ytSubSourceLabel = '';
    renderYouTubeSubtitleCue(null, 'Đang lấy phụ đề gốc YouTube (< 1 giây)...');

    // Step 1: Try YouTube native captions directly inside user's browser session (0 bot-block!)
    const nativeResp = await requestNativeYouTubeCaptions(vid);
    if (!ytOverlayActive || getYouTubeVideoId() !== vid) return;

    if (nativeResp && nativeResp.ok && Array.isArray(nativeResp.cues) && nativeResp.cues.length > 0) {
      ytCues = nativeResp.cues;
      ytVideoTitle = nativeResp.title || document.title;
      ytSubSourceLabel = nativeResp.hasViTrack ? 'Gốc YT · Tức thì' : 'Gốc YT · AI dịch';
      ytLastCueIndex = -2;
      syncYouTubeCueNow();
      if (ytDrawerOpen) renderTranscriptDrawer();
      if (!ytSyncTimer) ytSyncTimer = window.setInterval(syncYouTubeCueNow, 150);
      if (!nativeResp.hasViTrack) {
        const video = document.querySelector('video');
        const curIdx = findActiveCueIndex(video ? video.currentTime : 0);
        void translateMissingCuesWindow(Math.max(0, curIdx));
      }
      return;
    }

    // Step 2: Fallback to Hualolend server import if native bridge found no track
    renderYouTubeSubtitleCue(null, 'Đang nạp phụ đề từ máy chủ Hualolend...');
    chrome.runtime.sendMessage(
      { type: 'LL_FETCH_YT_SUBS', url: window.location.href },
      (resp) => {
        if (!ytOverlayActive || getYouTubeVideoId() !== vid) return;
        if (resp && resp.ok && Array.isArray(resp.cues) && resp.cues.length > 0) {
          ytCues = resp.cues;
          ytVideoTitle = resp.title || document.title;
          ytSubSourceLabel = 'Hualolend';
          ytLastCueIndex = -2;
          syncYouTubeCueNow();
          if (ytDrawerOpen) renderTranscriptDrawer();
          if (!ytSyncTimer) ytSyncTimer = window.setInterval(syncYouTubeCueNow, 150);
          if (ytCues.some((c) => !c.vi && c.en)) {
            void translateMissingCuesWindow(0);
          }
        } else {
          renderYouTubeSubtitleCue(
            null,
            'Video chưa có phụ đề công khai — bấm "Mở Studio" để AI nghe chép song ngữ!',
          );
        }
      },
    );
  }

  // Universal Web Highlighter (mouseup + dblclick)
  document.addEventListener('mouseup', (e) => {
    if (!settings.enabled) return;
    if (hostEl && e.target === hostEl) return;
    window.setTimeout(() => {
      const sel = window.getSelection();
      const raw = sel ? sel.toString().trim() : '';
      if (!raw || raw.length > 64 || !/[a-zA-Z]/.test(raw) || raw.split(/\s+/).length > 5) {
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
      positionElement(bubbleBtn, rect.right + 6, rect.top - 38, 34, 34);
    }, 20);
  });

  document.addEventListener('dblclick', (e) => {
    if (!settings.enabled || settings.lookupTrigger !== 'instant') return;
    if (hostEl && e.target === hostEl) return;
    if (isTypingTarget(e.target)) return;
    const sel = window.getSelection();
    const raw = sel ? sel.toString().trim() : '';
    if (!raw || raw.length > 40 || !/^[a-zA-Z'-]+$/.test(raw)) return;
    const range = sel.getRangeAt(0);
    const rect = range.getBoundingClientRect();
    const ctx = range.startContainer?.textContent?.trim() || raw;
    if (bubbleBtn) bubbleBtn.style.display = 'none';
    openDictionaryCard(raw, ctx.slice(0, 240), rect.left, rect.bottom + 8, false);
  });

  document.addEventListener('mousedown', (e) => {
    const path = typeof e.composedPath === 'function' ? e.composedPath() : [];
    if (hostEl && (e.target === hostEl || path.includes(hostEl))) return;
    if (bubbleBtn) bubbleBtn.style.display = 'none';
    if (cardEl && cardEl.style.display === 'block') {
      closeDictionaryCard();
    }
  });

  // eJOY Keyboard Shortcuts on YouTube watch pages
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (cardEl && cardEl.style.display === 'block') {
        closeDictionaryCard();
      } else if (ytDrawerOpen) {
        ytDrawerOpen = false;
        renderTranscriptDrawer();
      }
      return;
    }

    if (!ytOverlayActive || activePlatform === 'none') return;
    if (isTypingTarget(document.activeElement) || e.metaKey || e.ctrlKey || e.altKey) return;

    const k = e.key.toLowerCase();
    if (k === 'v') {
      e.preventDefault();
      cycleDisplayMode();
      return;
    }
    if (activePlatform === 'netflix') return;
    if (k === 'a' || k === '[') {
      e.preventDefault();
      jumpRelativeCue(-1);
    } else if (k === 's') {
      e.preventDefault();
      jumpRelativeCue(0);
    } else if (k === 'd' || k === ']') {
      e.preventDefault();
      jumpRelativeCue(1);
    } else if (k === 'r') {
      e.preventDefault();
      ytAutoPause = !ytAutoPause;
      persistSettingPatch({ ytAutoPause });
      ytLastAutoPausedIdx = -1;
      ytLastCueIndex = -2;
      syncYouTubeCueNow();
    } else if (k === 'l') {
      e.preventDefault();
      ytLoopCue = !ytLoopCue;
      ytLastCueIndex = -2;
      syncYouTubeCueNow();
    } else if (k === 't') {
      e.preventDefault();
      ytDrawerOpen = !ytDrawerOpen;
      renderTranscriptDrawer();
      ytLastCueIndex = -2;
      syncYouTubeCueNow();
    }
  });

  function showToast(msg) {
    ensureShadowHost();
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.style.display = 'block';
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      if (toastEl) toastEl.style.display = 'none';
    }, 3200);
  }

  function buildTimestampedSourceUrl() {
    const raw = window.location.href;
    if (!isYouTubeWatch()) return raw;
    const video = document.querySelector('video');
    if (!video || !Number.isFinite(video.currentTime) || video.currentTime < 1) return raw;
    try {
      const u = new URL(raw);
      u.searchParams.set('t', `${Math.floor(video.currentTime)}s`);
      return u.toString();
    } catch {
      return raw;
    }
  }

  function formatSrtTime(sec) {
    const safe = Math.max(0, Number(sec) || 0);
    const h = Math.floor(safe / 3600);
    const m = Math.floor((safe % 3600) / 60);
    const s = Math.floor(safe % 60);
    const ms = Math.floor((safe - Math.floor(safe)) * 1000);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
  }

  function exportTranscriptFile(fmt) {
    if (!Array.isArray(ytCues) || ytCues.length === 0) {
      showToast('Chưa có dữ liệu phụ đề để xuất file.');
      return;
    }
    const baseName = (ytVideoTitle || document.title || 'hualolend-transcript')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48) || 'hualolend-transcript';

    let content = '';
    if (fmt === 'srt') {
      content = ytCues
        .map((cue, idx) => {
          const startVal = typeof cue.startSec === 'number' ? cue.startSec : (Number(cue.start) || 0);
          const rawEnd = typeof cue.endSec === 'number' ? cue.endSec : Number(cue.end);
          const endVal = Number.isFinite(rawEnd) && rawEnd > startVal ? rawEnd : startVal + 3;
          const start = formatSrtTime(startVal);
          const end = formatSrtTime(endVal);
          const lines = [cue.en || '', cue.vi || ''].filter(Boolean).join('\n');
          return `${idx + 1}\n${start} --> ${end}\n${lines}`;
        })
        .join('\n\n');
    } else {
      content = [
        `${ytVideoTitle || document.title || 'Hualolend Transcript'}`,
        `Nguồn: ${window.location.href}`,
        '',
        ...ytCues.map((cue) => {
          const startVal = typeof cue.startSec === 'number' ? cue.startSec : (Number(cue.start) || 0);
          const stamp = `[${formatTime(startVal)}]`;
          return cue.vi ? `${stamp} ${cue.en}\n  → ${cue.vi}` : `${stamp} ${cue.en}`;
        }),
      ].join('\n');
    }

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${baseName}.${fmt}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1200);
    showToast(`Đã tải xuống transcript .${fmt.toUpperCase()}!`);
  }

  function isLikelyEnglishBlock(text) {
    const clean = String(text || '').trim();
    if (clean.length < 35 || clean.length > 700) return false;
    const latin = (clean.match(/[A-Za-z]/g) || []).length;
    const viChars = (clean.match(/[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/gi) || []).length;
    if (viChars > 3) return false;
    return latin / clean.length > 0.52;
  }

  async function toggleInlineTranslate() {
    ensureShadowHost();
    const existing = document.querySelectorAll('.hualolend-inline-vi');
    if (inlineTranslated || existing.length > 0) {
      existing.forEach((n) => n.remove());
      inlineTranslated = false;
      showToast('Đã tắt bản dịch song ngữ Inline.');
      return;
    }

    const root = document.querySelector('article, main') || document.body;
    const candidates = Array.from(root.querySelectorAll('p, li, blockquote')).filter((el) => {
      if (hostEl && hostEl.contains(el)) return false;
      if (el.closest('nav, header, footer, script, style, pre, code, form, [aria-hidden="true"]')) return false;
      if (el.querySelector('input, textarea, select')) return false;
      const rect = el.getBoundingClientRect();
      if (rect.width < 140 || rect.height < 14) return false;
      return isLikelyEnglishBlock(el.innerText);
    }).slice(0, 24);

    if (candidates.length === 0) {
      showToast('Không tìm thấy đoạn văn tiếng Anh phù hợp trên trang này.');
      return;
    }

    inlineTranslated = true;
    showToast(`Đang dịch song ngữ ${candidates.length} đoạn văn...`);

    const placeholders = candidates.map((el) => {
      const box = document.createElement('div');
      box.className = 'hualolend-inline-vi pending';
      box.textContent = 'Hualolend: Đang dịch...';
      el.insertAdjacentElement('afterend', box);
      return box;
    });

    const batchSize = 8;
    for (let i = 0; i < candidates.length; i += batchSize) {
      if (!inlineTranslated) return;
      const sliceEls = candidates.slice(i, i + batchSize);
      const sliceBoxes = placeholders.slice(i, i + batchSize);
      const texts = sliceEls.map((el) => el.innerText.trim().slice(0, 700));
      await new Promise((resolve) => {
        chrome.runtime.sendMessage(
          { type: 'LL_TRANSLATE_INLINE', paragraphs: texts },
          (resp) => {
            if (!inlineTranslated) {
              resolve();
              return;
            }
            const list = resp && resp.ok && Array.isArray(resp.translations) ? resp.translations : [];
            sliceBoxes.forEach((box, idx) => {
              const vi = String(list[idx] || '').trim();
              if (vi) {
                box.className = 'hualolend-inline-vi';
                box.textContent = vi;
              } else {
                box.remove();
              }
            });
            resolve();
          },
        );
      });
    }
    if (inlineTranslated) {
      showToast('Đã bật dịch song ngữ Inline! Bấm lại để ẩn.');
    }
  }

  function extractPageContentForSummary() {
    if (Array.isArray(ytCues) && ytCues.length > 0) {
      return ytCues
        .slice(0, 120)
        .map((c) => c.en || '')
        .filter(Boolean)
        .join(' ')
        .slice(0, 7500);
    }
    const root = document.querySelector('article, main') || document.body;
    const parts = Array.from(root.querySelectorAll('h1, h2, p, li'))
      .filter((el) => !(hostEl && hostEl.contains(el)) && !el.closest('nav, footer, script, style, pre, code'))
      .map((el) => (el.innerText || '').trim())
      .filter((t) => t.length >= 25);
    return parts.join('\n').slice(0, 7500);
  }

  async function openPageSummaryCard() {
    ensureShadowHost();
    if (!summaryCardEl) return;

    const text = extractPageContentForSummary();
    const pageTitle = ytVideoTitle || document.title || 'Trang hiện tại';

    summaryCardEl.style.display = 'flex';
    summaryCardEl.replaceChildren();

    const head = document.createElement('div');
    head.className = 'ld-summary-head';
    const titleWrap = document.createElement('div');
    const kicker = document.createElement('div');
    kicker.className = 'ld-summary-kicker';
    kicker.textContent = 'Hualolend AI Summary';
    const titleEl = document.createElement('div');
    titleEl.className = 'ld-summary-title';
    titleEl.textContent = pageTitle.slice(0, 90);
    titleWrap.append(kicker, titleEl);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'ld-close';
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', () => {
      summaryCardEl.style.display = 'none';
    });
    head.append(titleWrap, closeBtn);
    summaryCardEl.appendChild(head);

    if (text.length < 40) {
      const msg = document.createElement('div');
      msg.className = 'ld-summary-body';
      msg.textContent = 'Nội dung trang hoặc phụ đề quá ngắn để tóm tắt AI.';
      summaryCardEl.appendChild(msg);
      return;
    }

    const loading = document.createElement('div');
    loading.className = 'ld-summary-body';
    loading.textContent = 'Đang tóm tắt nội dung & trích xuất từ vựng CEFR...';
    summaryCardEl.appendChild(loading);

    chrome.runtime.sendMessage(
      { type: 'LL_SUMMARIZE_PAGE', title: pageTitle, text },
      (resp) => {
        loading.remove();
        if (!resp || !resp.ok || !resp.data) {
          const err = document.createElement('div');
          err.className = 'ld-summary-body';
          err.textContent = (resp && resp.error) || 'Không tóm tắt được nội dung lúc này.';
          summaryCardEl.appendChild(err);
          return;
        }
        const data = resp.data;
        if (data.summaryVi) {
          const body = document.createElement('div');
          body.className = 'ld-summary-body';
          body.textContent = data.summaryVi;
          summaryCardEl.appendChild(body);
        }
        const bullets = Array.isArray(data.keyPointsVi)
          ? data.keyPointsVi
          : Array.isArray(data.bulletsVi)
            ? data.bulletsVi
            : [];
        if (bullets.length > 0) {
          const secTitle = document.createElement('div');
          secTitle.className = 'ld-summary-sec-title';
          secTitle.textContent = 'Ý chính';
          const ul = document.createElement('ul');
          ul.className = 'ld-summary-bullets';
          bullets.slice(0, 5).forEach((b) => {
            const li = document.createElement('li');
            li.textContent = String(b || '');
            ul.appendChild(li);
          });
          summaryCardEl.append(secTitle, ul);
        }
        if (Array.isArray(data.keyVocab) && data.keyVocab.length > 0) {
          const secTitle = document.createElement('div');
          secTitle.className = 'ld-summary-sec-title';
          secTitle.textContent = `Từ vựng trọng tâm (${data.keyVocab.length})`;
          const list = document.createElement('div');
          list.className = 'ld-vocab-list';
          data.keyVocab.slice(0, 8).forEach((item) => {
            const row = document.createElement('div');
            row.className = 'ld-vocab-row';
            const info = document.createElement('div');
            info.className = 'ld-vocab-info';
            const top = document.createElement('div');
            top.className = 'ld-vocab-top';
            const w = document.createElement('span');
            w.className = 'ld-vocab-word';
            w.textContent = String(item.word || '');
            top.appendChild(w);
            const lvl = item.level || item.cefr;
            if (lvl) {
              const badge = document.createElement('span');
              badge.className = 'ld-vocab-cefr';
              badge.textContent = String(lvl);
              top.appendChild(badge);
            }
            const vi = document.createElement('div');
            vi.className = 'ld-vocab-vi';
            vi.textContent = String(item.meaningVi || '');
            info.append(top, vi);

            const save = document.createElement('button');
            save.type = 'button';
            save.className = 'ld-vocab-save';
            save.textContent = 'Lưu';
            save.addEventListener('click', () => {
              save.disabled = true;
              chrome.runtime.sendMessage(
                {
                  type: 'LL_SAVE_WORD',
                  payload: {
                    word: String(item.word || ''),
                    phonetic: String(item.phonetic || ''),
                    partOfSpeech: String(item.partOfSpeech || ''),
                    meaningVi: String(item.meaningVi || ''),
                    exampleEn: String(item.exampleEn || ''),
                    exampleVi: String(item.exampleVi || ''),
                    sourceUrl: buildTimestampedSourceUrl(),
                    sourceTitle: pageTitle,
                    wordbookId: settings.selectedWordbookId || 'wb-video',
                  },
                },
                (saveResp) => {
                  if (saveResp && saveResp.ok) {
                    save.textContent = '✓';
                    save.classList.add('saved');
                  } else {
                    save.disabled = false;
                    showToast((saveResp && saveResp.error) || 'Chưa dán Mã đồng bộ trong popup.');
                  }
                },
              );
            });
            row.append(info, save);
            list.appendChild(row);
          });
          summaryCardEl.append(secTitle, list);
        }
      },
    );
  }

  chrome.runtime.onMessage.addListener((msg) => {
    if (!msg || typeof msg.type !== 'string') return;
    if (msg.type === 'LL_CONTEXT_DEFINE' && msg.word) {
      openDictionaryCard(msg.word, msg.word, window.innerWidth / 2 - 176, 96, false);
    } else if (msg.type === 'LL_TRIGGER_INLINE_TRANSLATE') {
      void toggleInlineTranslate();
    } else if (msg.type === 'LL_TRIGGER_SUMMARIZE') {
      void openPageSummaryCard();
    }
  });

  function maybeInjectYouTubeLauncher() {
    const platform = detectSupportedVideoPlatform();
    if (platform === 'none') {
      stopYouTubeDualSub();
      const existing = document.getElementById('linguadex-ejoy-yt-dock');
      if (existing) existing.remove();
      return;
    }
    activePlatform = platform;
    if (!document.getElementById('linguadex-ejoy-yt-dock')) {
      const dock = document.createElement('div');
      dock.id = 'linguadex-ejoy-yt-dock';
      dock.className = 'linguadex-yt-dock';

      const subToggleBtn = document.createElement('button');
      subToggleBtn.id = 'linguadex-ejoy-yt-subtoggle';
      subToggleBtn.type = 'button';
      subToggleBtn.className = 'linguadex-yt-launcher-btn primary';
      const owlUrl = getOwlIconUrl();
      if (owlUrl) {
        const owlImg = document.createElement('img');
        owlImg.src = owlUrl;
        owlImg.alt = 'Hualolend';
        owlImg.className = 'linguadex-yt-owl';
        subToggleBtn.appendChild(owlImg);
      }
      const lbl = document.createElement('span');
      lbl.className = 'linguadex-yt-label';
      lbl.textContent = 'Song ngữ';
      subToggleBtn.appendChild(lbl);
      subToggleBtn.addEventListener('click', () => {
        if (ytOverlayActive) stopYouTubeDualSub();
        else void startYouTubeDualSub();
      });

      dock.appendChild(subToggleBtn);

      if (platform === 'youtube') {
        const studioBtn = document.createElement('button');
        studioBtn.id = 'linguadex-ejoy-yt-launcher';
        studioBtn.type = 'button';
        studioBtn.className = 'linguadex-yt-launcher-btn';
        studioBtn.textContent = 'Studio';
        studioBtn.addEventListener('click', () => {
          chrome.runtime.sendMessage({ type: 'LL_GET_CONFIG' }, (resp) => {
            const base = (resp && resp.apiBaseUrl) || 'http://localhost:3000';
            const target = `${base}/video?yt=${encodeURIComponent(window.location.href)}`;
            window.open(target, '_blank', 'noopener,noreferrer');
          });
        });
        dock.appendChild(studioBtn);
      }

      (document.fullscreenElement || document.body).appendChild(dock);
    }

    if (platform === 'youtube' && settings.enabled && settings.ytAutoEnable) {
      const vid = getYouTubeVideoId();
      if (vid && vid !== ytLastVideoId) {
        window.setTimeout(() => {
          if (isYouTubeWatch() && settings.enabled && settings.ytAutoEnable) {
            void startYouTubeDualSub();
          }
        }, 450);
      }
    }
  }

  loadSettings();
  maybeInjectYouTubeLauncher();

  window.addEventListener('yt-navigate-finish', () => {
    const newVid = getYouTubeVideoId();
    if (newVid !== ytLastVideoId) {
      stopYouTubeDualSub();
      ytLastVideoId = '';
      ytCues = [];
    }
    maybeInjectYouTubeLauncher();
  });

  // Safety URL watcher for YouTube SPA transitions
  window.setInterval(() => {
    if (window.location.href !== ytLastUrl) {
      ytLastUrl = window.location.href;
      const newVid = getYouTubeVideoId();
      if (newVid !== ytLastVideoId) {
        stopYouTubeDualSub();
        ytLastVideoId = '';
        ytCues = [];
      }
      maybeInjectYouTubeLauncher();
    }
  }, 900);
})();
