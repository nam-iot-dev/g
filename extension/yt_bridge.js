// Hualolend eJOY — YouTube MAIN-world Native Caption Bridge
// Runs inside the user's own YouTube session so caption tracks load in < 1s with zero bot-block.

(() => {
  if (window.__linguadexYtBridgeReady) return;
  window.__linguadexYtBridgeReady = true;

  const REQ_SOURCE = 'LINGUADEX_EXT_REQ';
  const RES_SOURCE = 'LINGUADEX_YT_BRIDGE';

  function decodeHtmlEntities(str) {
    if (!str) return '';
    return String(str)
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&#x27;/gi, "'")
      .replace(/&#(\d+);/g, (_m, n) => String.fromCharCode(Number(n)))
      .replace(/&#x([0-9a-f]+);/gi, (_m, h) => String.fromCharCode(parseInt(h, 16)))
      .replace(/\s+/g, ' ')
      .trim();
  }

  function getVideoIdFromUrl() {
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

  function getPlayerResponse() {
    const moviePlayer = document.getElementById('movie_player');
    if (moviePlayer && typeof moviePlayer.getPlayerResponse === 'function') {
      try {
        const pr = moviePlayer.getPlayerResponse();
        if (pr && pr.videoDetails) return pr;
      } catch {
        // Ignore player access error
      }
    }
    if (window.ytInitialPlayerResponse && window.ytInitialPlayerResponse.videoDetails) {
      return window.ytInitialPlayerResponse;
    }
    return null;
  }

  function pickTracks(captionTracks) {
    if (!Array.isArray(captionTracks) || captionTracks.length === 0) {
      return { primary: null, vi: null };
    }
    const isAuto = (t) => t && t.kind === 'asr';
    const langOf = (t) => String(t?.languageCode || '').toLowerCase();

    const enManual = captionTracks.find((t) => langOf(t).startsWith('en') && !isAuto(t));
    const enAuto = captionTracks.find((t) => langOf(t).startsWith('en') && isAuto(t));
    const viManual = captionTracks.find((t) => langOf(t).startsWith('vi') && !isAuto(t));
    const viAuto = captionTracks.find((t) => langOf(t).startsWith('vi') && isAuto(t));

    const primary = enManual || enAuto || captionTracks.find((t) => !langOf(t).startsWith('vi')) || captionTracks[0];
    const vi = viManual || viAuto || null;
    return { primary, vi };
  }

  function parseJson3(rawText) {
    try {
      const json = JSON.parse(rawText);
      const events = Array.isArray(json?.events) ? json.events : [];
      const cues = [];
      for (const ev of events) {
        if (!ev || !Array.isArray(ev.segs)) continue;
        const startMs = Number(ev.tStartMs || 0);
        const durMs = Number(ev.dDurationMs || 2800);
        const text = ev.segs
          .map((s) => (s && typeof s.utf8 === 'string' ? s.utf8 : ''))
          .join('')
          .replace(/\n+/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();
        if (!text || /^\[?(music|applause|laughter|♪)\]?$/i.test(text)) continue;
        cues.push({
          startSec: Math.round((startMs / 1000) * 100) / 100,
          endSec: Math.round(((startMs + Math.max(800, durMs)) / 1000) * 100) / 100,
          text,
        });
      }
      return cues;
    } catch {
      return [];
    }
  }

  function parseXmlTimedText(rawText) {
    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(rawText, 'text/xml');
      const nodes = Array.from(doc.getElementsByTagName('text'));
      if (nodes.length > 0) {
        return nodes
          .map((node) => {
            const start = parseFloat(node.getAttribute('start') || '0');
            const dur = parseFloat(node.getAttribute('dur') || '2.8');
            const text = decodeHtmlEntities(node.textContent || '');
            return {
              startSec: Math.round(start * 100) / 100,
              endSec: Math.round((start + Math.max(0.8, dur)) * 100) / 100,
              text,
            };
          })
          .filter((c) => c.text && !/^\[?(music|applause|laughter|♪)\]?$/i.test(c.text));
      }
      // srv3 <p t="" d="">
      const pNodes = Array.from(doc.getElementsByTagName('p'));
      return pNodes
        .map((node) => {
          const start = Number(node.getAttribute('t') || 0) / 1000;
          const dur = Number(node.getAttribute('d') || 2800) / 1000;
          const text = decodeHtmlEntities(node.textContent || '');
          return {
            startSec: Math.round(start * 100) / 100,
            endSec: Math.round((start + Math.max(0.8, dur)) * 100) / 100,
            text,
          };
        })
        .filter((c) => c.text && !/^\[?(music|applause|laughter|♪)\]?$/i.test(c.text));
    } catch {
      return [];
    }
  }

  async function fetchTrackCues(baseUrl, extraParams) {
    if (!baseUrl) return [];
    const buildUrl = (fmt) => {
      const u = new URL(baseUrl, window.location.origin);
      u.searchParams.set('fmt', fmt);
      if (extraParams) {
        Object.entries(extraParams).forEach(([k, v]) => {
          if (v) u.searchParams.set(k, v);
        });
      }
      return u.toString();
    };

    try {
      const res = await fetch(buildUrl('json3'), { credentials: 'include' });
      if (res.ok) {
        const text = await res.text();
        if (text && text.trim().startsWith('{')) {
          const parsed = parseJson3(text);
          if (parsed.length > 0) return parsed;
        }
        if (text && text.includes('<')) {
          const parsedXml = parseXmlTimedText(text);
          if (parsedXml.length > 0) return parsedXml;
        }
      }
    } catch {
      // Try XML fallback
    }

    try {
      const res = await fetch(buildUrl('srv3'), { credentials: 'include' });
      if (res.ok) {
        const text = await res.text();
        return parseXmlTimedText(text);
      }
    } catch {
      // Ignore
    }
    return [];
  }

  function mergeDuplicateAsrCues(rawCues) {
    if (!Array.isArray(rawCues) || rawCues.length === 0) return [];
    const cleaned = [];
    for (let i = 0; i < rawCues.length; i += 1) {
      const cur = rawCues[i];
      if (!cur || !cur.text) continue;
      const prev = cleaned[cleaned.length - 1];
      if (prev && prev.text.toLowerCase() === cur.text.toLowerCase()) {
        prev.endSec = Math.max(prev.endSec, cur.endSec);
        continue;
      }
      // Trim overlapping end times for crisp subtitle transitions
      if (prev && prev.endSec > cur.startSec && cur.startSec > prev.startSec) {
        prev.endSec = Math.round(cur.startSec * 100) / 100;
      }
      cleaned.push({ ...cur });
    }
    return cleaned;
  }

  function alignViCuesToPrimary(primaryCues, viCues) {
    if (!viCues || viCues.length === 0) {
      return primaryCues.map((c) => ({
        startSec: c.startSec,
        endSec: c.endSec,
        en: c.text,
        vi: '',
      }));
    }
    return primaryCues.map((c) => {
      const mid = (c.startSec + c.endSec) / 2;
      let best = null;
      let bestDist = Infinity;
      for (let i = 0; i < viCues.length; i += 1) {
        const v = viCues[i];
        if (mid >= v.startSec - 0.5 && mid <= v.endSec + 0.5) {
          best = v;
          break;
        }
        const dist = Math.abs((v.startSec + v.endSec) / 2 - mid);
        if (dist < bestDist) {
          bestDist = dist;
          best = v;
        }
      }
      return {
        startSec: c.startSec,
        endSec: c.endSec,
        en: c.text,
        vi: best && (bestDist <= 2.4 || (mid >= best.startSec - 0.5 && mid <= best.endSec + 0.5)) ? best.text : '',
      };
    });
  }

  async function handleFetchNativeCaptions(requestId, targetVideoId) {
    const post = (payload) => {
      window.postMessage({ source: RES_SOURCE, requestId, ...payload }, window.location.origin);
    };

    try {
      const vid = targetVideoId || getVideoIdFromUrl();
      let pr = getPlayerResponse();

      // When YouTube SPA navigates, movie_player may lag ~300ms behind the new video ID
      if ((!pr || (vid && pr.videoDetails?.videoId !== vid)) && vid) {
        for (let attempt = 0; attempt < 4; attempt += 1) {
          await new Promise((r) => setTimeout(r, 250));
          pr = getPlayerResponse();
          if (pr && pr.videoDetails?.videoId === vid) break;
        }
      }

      // If still stale after SPA switch, fetch watch HTML on the user's own session
      if ((!pr || (vid && pr.videoDetails?.videoId !== vid)) && vid) {
        try {
          const htmlRes = await fetch(`https://www.youtube.com/watch?v=${encodeURIComponent(vid)}`, {
            credentials: 'include',
          });
          if (htmlRes.ok) {
            const html = await htmlRes.text();
            const marker = 'ytInitialPlayerResponse = ';
            const idx = html.indexOf(marker);
            if (idx >= 0) {
              const start = idx + marker.length;
              let depth = 0;
              let inStr = false;
              let esc = false;
              let end = -1;
              for (let i = start; i < html.length; i += 1) {
                const ch = html[i];
                if (inStr) {
                  if (esc) esc = false;
                  else if (ch === '\\') esc = true;
                  else if (ch === '"') inStr = false;
                } else {
                  if (ch === '"') inStr = true;
                  else if (ch === '{') depth += 1;
                  else if (ch === '}') {
                    depth -= 1;
                    if (depth === 0) {
                      end = i + 1;
                      break;
                    }
                  }
                }
              }
              if (end > start) {
                const parsed = JSON.parse(html.slice(start, end));
                if (parsed && parsed.captions) pr = parsed;
              }
            }
          }
        } catch {
          // Ignore watch HTML fallback failure
        }
      }

      const captionTracks = pr?.captions?.playerCaptionsTracklistRenderer?.captionTracks || [];
      if (!captionTracks.length) {
        post({ ok: false, reason: 'NO_TRACKS', videoId: vid });
        return;
      }

      const { primary, vi } = pickTracks(captionTracks);
      if (!primary || !primary.baseUrl) {
        post({ ok: false, reason: 'NO_PRIMARY_TRACK', videoId: vid });
        return;
      }

      const primaryLang = String(primary.languageCode || 'en').toLowerCase();
      const [rawPrimary, rawVi] = await Promise.all([
        fetchTrackCues(primary.baseUrl),
        vi && vi.baseUrl
          ? fetchTrackCues(vi.baseUrl)
          : primaryLang.startsWith('vi')
            ? Promise.resolve([])
            : fetchTrackCues(primary.baseUrl, { tlang: 'vi' }),
      ]);

      const primaryCues = mergeDuplicateAsrCues(rawPrimary);
      if (primaryCues.length === 0) {
        post({ ok: false, reason: 'EMPTY_TRACK', videoId: vid });
        return;
      }

      const mergedVi = mergeDuplicateAsrCues(rawVi);
      const cues = primaryLang.startsWith('vi')
        ? primaryCues.map((c) => ({ startSec: c.startSec, endSec: c.endSec, en: c.text, vi: c.text }))
        : alignViCuesToPrimary(primaryCues, mergedVi);

      const viCount = cues.filter((c) => c.vi && c.vi.trim().length > 0).length;
      post({
        ok: true,
        videoId: pr?.videoDetails?.videoId || vid,
        title: pr?.videoDetails?.title || document.title,
        languageCode: primaryLang,
        hasViTrack: viCount > Math.max(1, cues.length * 0.4),
        cues,
      });
    } catch (err) {
      post({ ok: false, reason: 'ERROR', error: String(err?.message || err) });
    }
  }

  window.addEventListener('message', (event) => {
    if (event.source !== window) return;
    if (event.origin !== window.location.origin) return;
    const msg = event.data;
    if (!msg || msg.source !== REQ_SOURCE) return;
    if (msg.type === 'FETCH_NATIVE_CAPTIONS') {
      void handleFetchNativeCaptions(msg.requestId, msg.videoId);
    }
  });
})();
