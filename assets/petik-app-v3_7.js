(() => {
  'use strict';

  // v3.9: dua server Petik. YouTube punya server sendiri (WARP + PO Token); semua sosmed lain di server satunya.
  const API_SOCIAL = 'https://petik-universal-api-masx.onrender.com';
  const API_YT = 'https://petik-universal-api-i3u5.onrender.com';
  const COBALT_APIS = ['https://rue-cobalt.xenon.zone', 'https://cobaltapi.cjs.nz'];
  const PIPED_APIS = ['https://api.piped.private.coffee'];
  const STORAGE = { api: 'petik.api', history: 'petik.history', prefs: 'petik.prefs' };
  const LABELS = {
    youtube: 'YouTube', instagram: 'Instagram', facebook: 'Facebook', tiktok: 'TikTok',
    twitter: 'X', reddit: 'Reddit', vimeo: 'Vimeo', pinterest: 'Pinterest',
    soundcloud: 'SoundCloud', telegram: 'Telegram', threads: 'Threads', snapchat: 'Snapchat', dailymotion: 'Dailymotion', linkedin: 'LinkedIn', other: 'Tautan'
  };
  const SERVICE_MAP = {
    youtube: 'youtube', instagram: 'instagram', facebook: 'facebook', tiktok: 'tiktok',
    twitter: 'twitter', reddit: 'reddit', vimeo: 'vimeo', pinterest: 'pinterest',
    soundcloud: 'soundcloud', telegram: 'telegram', threads: 'threads', snapchat: 'snapchat', dailymotion: 'dailymotion', linkedin: 'linkedin'
  };
  const DEFAULT_QUALITY = [
    { id: 'max', label: 'Terbaik yang tersedia' }, { id: '1080', label: 'Maksimal 1080p' },
    { id: '720', label: 'Maksimal 720p' }, { id: '480', label: 'Maksimal 480p' },
    { id: '360', label: 'Maksimal 360p' }
  ];
  const $ = (id) => document.getElementById(id);
  const ui = {
    form: $('download-form'), url: $('source-url'), detected: $('detected-platform'), paste: $('paste-button'),
    videoTab: $('video-tab'), audioTab: $('audio-tab'), modeTabs: $('video-tab').parentElement, ambil: $('ambil-button'), status: $('status-area'),
    galleryPanel: $('gallery-panel'), galleryInfo: $('gallery-info'), galleryCount: $('gallery-count'), galleryGrid: $('gallery-grid'),
    galleryAll: $('gallery-select-all'), galleryNone: $('gallery-select-none'), galleryZip: $('gallery-zip'), galleryDownload: $('gallery-download'),
    galleryPreviewDialog: $('gallery-preview-dialog'), galleryPreviewTitle: $('gallery-preview-title'), galleryPreviewContent: $('gallery-preview-content'),
    result: $('result-card'), preview: $('media-preview'), previewPanel: $('preview-panel'), previewToggle: $('preview-toggle'), directLink: $('direct-link'), thumb: $('media-thumb'), thumbPlaceholder: $('thumbnail-placeholder'),
    platform: $('result-platform'), duration: $('result-duration'), title: $('result-title'), author: $('result-author'),
    modeSummary: $('mode-summary'), formatSummary: $('format-summary'), note: $('availability-note'),
    saveOpen: $('save-open'), saveLabel: $('save-label'), saveDialog: $('save-dialog'), saveDialogTitle: $('save-dialog-title'),
    qualityLabel: $('quality-label'), qualitySelect: $('quality-select'), qualityHelp: $('quality-help'), confirmSave: $('confirm-save'),
    manager: $('download-manager'), managerTitle: $('manager-title'), managerStatus: $('manager-status'), manualDownload: $('manual-download'),
    progress: $('progress-fill'), cancelDownload: $('cancel-download'), retryDownload: $('retry-download'), settingsDialog: $('settings-dialog'),
    customApi: $('custom-api'), settingsSave: $('settings-save'), apiHealth: $('api-health'),
    historyDialog: $('history-dialog'), historyList: $('history-list'), clearHistory: $('clear-history')
  };

  function safeStorageGet(key, fallback = '') { try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; } }
  function safeStorageSet(key, value) { try { localStorage.setItem(key, value); } catch { /* storage may be disabled */ } }
  function readHistory() {
    try { const value = JSON.parse(safeStorageGet(STORAGE.history, '[]')); return Array.isArray(value) ? value.slice(0, 12) : []; }
    catch { return []; }
  }
  function readPreferences() {
    try {
      const value = JSON.parse(safeStorageGet(STORAGE.prefs, '{}'));
      return { mode: value?.mode === 'audio' ? 'audio' : 'video', quality: String(value?.quality || 'max') };
    } catch { return { mode: 'video', quality: 'max' }; }
  }
  const initialPreferences = readPreferences();
  const state = {
    mode: initialPreferences.mode, busy: false, media: null, candidates: [], apiIndex: -1,
    downloadController: null, inspectController: null, previewOpen: false, selectedQuality: initialPreferences.quality, selectedMedia: new Set(), history: readHistory(), currentTask: 0, lastApiUsed: ''
  };
  function savePreferences() { safeStorageSet(STORAGE.prefs, JSON.stringify({ mode: state.mode, quality: state.selectedQuality })); }
  function saveHistory(item) {
    state.history = [item, ...state.history.filter((entry) => entry.url !== item.url)].slice(0, 12);
    safeStorageSet(STORAGE.history, JSON.stringify(state.history));
    renderHistory();
  }
  function normaliseUrl(value) {
    let text = String(value || '').trim().replace(/^['"]+|['"]+$/g, '');
    if (!text) return '';
    if (!/^https?:\/\//i.test(text)) text = `https://${text}`;
    try { const url = new URL(text); if (!['http:', 'https:'].includes(url.protocol) || !url.hostname) return ''; return url.toString(); }
    catch { return ''; }
  }
  function apiBase(value) {
    const url = normaliseUrl(value);
    if (!url) return '';
    try { const parsed = new URL(url); return `${parsed.origin}${parsed.pathname.replace(/\/+$/, '')}`; }
    catch { return ''; }
  }
  function platformOf(value) {
    try {
      const host = new URL(value).hostname.toLowerCase().replace(/^www\./, '');
      const domain = (name) => host === name || host.endsWith(`.${name}`);
      if (host === 'youtu.be' || domain('youtube.com') || domain('youtube-nocookie.com')) return 'youtube';
      if (host === 'instagr.am' || domain('instagram.com')) return 'instagram';
      if (['fb.watch', 'fb.com', 'fb.me'].includes(host) || domain('facebook.com')) return 'facebook';
      if (domain('tiktok.com')) return 'tiktok';
      if (host === 'x.com' || domain('twitter.com')) return 'twitter';
      if (host === 'redd.it' || domain('reddit.com')) return 'reddit';
      if (domain('vimeo.com')) return 'vimeo';
      if (host === 'pin.it' || domain('pinterest.com')) return 'pinterest';
      if (domain('soundcloud.com')) return 'soundcloud';
      if (host === 't.me' || domain('telegram.me')) return 'telegram';
      if (domain('threads.net') || domain('threads.com')) return 'threads';
      if (domain('snapchat.com')) return 'snapchat';
      if (host === 'dai.ly' || domain('dailymotion.com')) return 'dailymotion';
      if (domain('linkedin.com')) return 'linkedin';
      return 'other';
    } catch { return 'other'; }
  }
  function petikApi(platform) { return platform === 'youtube' ? API_YT : API_SOCIAL; }
  function isPetikBase(base) { return base === apiBase(API_SOCIAL) || base === apiBase(API_YT); }
  function candidates(platform) {
    const entries = [apiBase(safeStorageGet(STORAGE.api)), apiBase(petikApi(platform)), ...COBALT_APIS.map(apiBase)].filter(Boolean);
    return [...new Set(entries)];
  }
  // Render Free tidur setelah ~15 menit tanpa pemakaian. Anggap sebuah server perlu bangun
  // kalau belum pernah terbukti hidup atau sudah lebih dari 10 menit sejak terakhir.
  const apiReady = {};
  function markReady(base) { if (base) apiReady[base] = Date.now(); }
  function mayBeAsleep(base) { return !apiReady[base] || Date.now() - apiReady[base] > 10 * 60 * 1000; }
  const warmPromises = {};
  // Server YouTube hanya dibangunkan saat tautan YouTube ditempel, supaya jam Render Free tidak terbuang.
  function warmUp(platform = 'social') {
    const base = apiBase(petikApi(platform));
    if (warmPromises[base]) return warmPromises[base];
    if (!mayBeAsleep(base)) return Promise.resolve();
    warmPromises[base] = fetch(`${base}/health`, { headers: { 'Accept': 'application/json' }, signal: timeoutSignal(100000) })
      .then(async (response) => {
        const data = await parseJson(response);
        if (response.ok && data?.status === 'healthy') markReady(base);
      })
      .catch(() => { /* diam saja; Ambil tetap mencoba API berikutnya */ })
      .finally(() => { delete warmPromises[base]; });
    return warmPromises[base];
  }
  function setStatus(message, kind = '') {
    ui.status.hidden = !message;
    ui.status.className = `status-area${kind ? ` ${kind}` : ''}`;
    ui.status.textContent = message || '';
  }
  function setBusy(value, label) {
    state.busy = value;
    ui.ambil.disabled = value;
    ui.ambil.innerHTML = value ? '<span class="spin">◌</span><span>Memeriksa...</span>' : '<span class="button-icon">↓</span><span>Ambil</span>';
    if (label) setStatus(label);
  }
  function renderPlatforms() {
    const names = Object.values(LABELS).filter((name) => name !== 'Tautan');
    $('platform-list').innerHTML = names.map((name) => `<span class="platform-chip">${escapeHtml(name)}</span>`).join('');
  }
  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  }
  function updateDetection() {
    const url = normaliseUrl(ui.url.value);
    const platform = url ? platformOf(url) : 'other';
    ui.detected.textContent = url && platform !== 'other' ? `Terdeteksi: ${LABELS[platform]}` : '';
    if (platform === 'youtube') warmUp('youtube');
  }
  function timeoutSignal(ms) { return AbortSignal.timeout ? AbortSignal.timeout(ms) : undefined; }
  function requestSignal(ms, externalSignal = null) {
    const timed = timeoutSignal(ms);
    if (externalSignal && timed && AbortSignal.any) return AbortSignal.any([externalSignal, timed]);
    return externalSignal || timed;
  }
  async function parseJson(response) { try { return await response.json(); } catch { return null; } }
  async function postJson(url, data, timeout = 45000, externalSignal = null) {
    const timed = timeoutSignal(timeout);
    const signal = externalSignal && timed && AbortSignal.any
      ? AbortSignal.any([externalSignal, timed])
      : (externalSignal || timed);
    const response = await fetch(url, {
      method: 'POST', headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify(data), signal
    });
    return { response, data: await parseJson(response) };
  }
  async function noembed(url, externalSignal = null) {
    try {
      const response = await fetch(`https://noembed.com/embed?url=${encodeURIComponent(url)}`, { signal: requestSignal(9000, externalSignal) });
      if (!response.ok) return {};
      const data = await response.json();
      return data.error ? {} : { title: data.title || '', author: data.author_name || '', thumbnail: data.thumbnail_url || '' };
    } catch { return {}; }
  }
  function isInspectSuccess(data) { return Boolean(data && data.success === true && data.status === 'ready'); }
  // Render Free can restart mid-request (memory limit). Wait for /health and retry once.
  async function waitForApiRestart(base, externalSignal, maxMs = 80000) {
    const until = Date.now() + maxMs;
    while (Date.now() < until) {
      if (externalSignal?.aborted) return false;
      await new Promise((resolve) => setTimeout(resolve, 4000));
      try {
        const response = await fetch(`${base}/health`, { cache: 'no-store', signal: requestSignal(6000, externalSignal) });
        if (response.ok) return true;
      } catch (error) { if (externalSignal?.aborted) return false; }
    }
    return false;
  }
  async function inspectCandidate(base, url, platform, index, externalSignal = null, retried = false) {
    let response;
    try {
      response = await fetch(`${base}/api/inspect`, {
        method: 'POST', headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }), signal: requestSignal(isPetikBase(base) ? 100000 : 60000, externalSignal)
      });
    } catch (error) {
      if (externalSignal?.aborted) throw error;
      state.inspectNetworkFailure = true;
      if (!retried && platform === 'youtube' && base === apiBase(API_YT)) {
        setStatus('Server API sempat restart. Menunggu server siap lalu mencoba lagi...');
        if (await waitForApiRestart(base, externalSignal)) return inspectCandidate(base, url, platform, index, externalSignal, true);
      }
      return null;
    }
    const data = await parseJson(response);
    if (response.ok && isInspectSuccess(data)) {
      // Route native previews through Petik's byte-range proxy. Safari/iOS needs
      // proper 206 + Content-Range responses for inline playback and seeking.
      if (data.previewUrl) data.previewUrl = `${base}/api/preview?url=${encodeURIComponent(url)}`;
      if (isPetikBase(base)) markReady(base);
      return { kind: 'native', base, index, platform: data.service || platform, data };
    }
    // Keep a useful backend reason when the native API rejects a URL; legacy
    // Cobalt endpoints are identified only by their missing /api/inspect route.
    if (response.status !== 404 && response.status !== 405) {
      const detail = data?.error?.context?.message || data?.error?.message || data?.detail || '';
      return detail ? { kind: 'failure', message: String(detail).slice(0, 280), base, index, platform } : null;
    }
    try {
      const rootResponse = await fetch(`${base}/`, { headers: { 'Accept': 'application/json' }, signal: requestSignal(9000, externalSignal) });
      if (!rootResponse.ok) return null;
      const root = await parseJson(rootResponse);
      const services = root?.cobalt?.services;
      if (Array.isArray(services) && !services.some((service) => String(service).toLowerCase() === (SERVICE_MAP[platform] || platform))) return null;
      if (!root?.cobalt && !Array.isArray(services)) return null;
      // Ask the legacy extractor for a playable result so the older Cobalt fallback
      // can still supply an inline preview, not only a disabled placeholder card.
      try {
        const legacy = await postJson(`${base}/`, {
          url, videoQuality: 'max', downloadMode: 'auto', filenameStyle: 'pretty', alwaysProxy: false
        }, 90000, externalSignal);
        const payload = legacy.data || {};
        const picker = Array.isArray(payload.picker) ? payload.picker : [];
        const videoItem = picker.find((item) => /video/i.test(String(item.type || '')) && item.url);
        const audioItem = picker.find((item) => /audio/i.test(String(item.type || '')) && item.url);
        const directUrl = ['tunnel', 'redirect'].includes(payload.status) && payload.url ? payload.url : '';
        const audioOnly = platform === 'soundcloud' || /\.(?:mp3|m4a|aac|wav|flac|ogg|opus)(?:$|[?#])/i.test(String(payload.filename || directUrl));
        const rawPreviewUrl = videoItem?.url || (!audioOnly ? directUrl : '');
        const previewUrl = rawPreviewUrl ? new URL(rawPreviewUrl, base).toString() : '';
        const audioAvailable = Boolean(audioItem || audioOnly || payload.audio);
        const videoAvailable = Boolean(videoItem || previewUrl || (payload.status === 'local-processing' && payload.output?.filename));
        if (!legacy.response.ok || !['tunnel', 'redirect', 'picker', 'local-processing'].includes(payload.status) || (!videoAvailable && !audioAvailable)) return null;
        return {
          kind: 'legacy', base, index, platform,
          data: {
            title: payload.title || '', author: payload.author || '', thumbnail: videoItem?.thumb || payload.thumb || '',
            previewUrl, directUrls: { video: videoAvailable && !audioOnly ? previewUrl : '', audio: audioItem?.url ? new URL(audioItem.url, base).toString() : (audioOnly && directUrl ? new URL(directUrl, base).toString() : '') },
            videoOptions: videoAvailable ? DEFAULT_QUALITY : [],
            audioOptions: (audioAvailable || videoAvailable) ? [{ id: 'best', label: 'MP3 · kualitas terbaik' }] : []
          }
        };
      } catch (error) {
        if (externalSignal?.aborted) throw error;
      }
      return { kind: 'legacy', base, index, platform, data: { title: '', author: '', thumbnail: '', videoOptions: [], audioOptions: [] } };
    } catch (error) {
      if (externalSignal?.aborted) throw error;
      return null;
    }
  }
  function youtubeId(url) {
    try {
      const parsed = new URL(url);
      if (parsed.hostname.endsWith('youtu.be')) return parsed.pathname.split('/').filter(Boolean)[0] || null;
      const id = parsed.searchParams.get('v');
      if (id) return id;
      return parsed.pathname.match(/\/(?:shorts|embed|live|v)\/([\w-]{6,})/)?.[1] || null;
    } catch { return null; }
  }
  function pipedNormalize(data, mode) {
    const videos = (data.videoStreams || []).filter((item) => item.url && !item.videoOnly).map((item, i) => ({
      id: `piped-video-${i}`, kind: 'video', url: item.url, filename: `${data.title || 'petik'}.${String(item.mimeType || '').includes('webm') ? 'webm' : 'mp4'}`,
      label: item.quality || 'Video', quality: item.quality || 'Video'
    }));
    const audios = (data.audioStreams || []).filter((item) => item.url).map((item, i) => ({
      id: `piped-audio-${i}`, kind: 'audio', url: item.url, filename: `${data.title || 'petik'}.${String(item.mimeType || '').includes('webm') ? 'webm' : 'm4a'}`,
      label: item.quality || 'Audio', quality: item.quality || 'Audio'
    }));
    return { videos, audios, mode };
  }
  async function inspectPiped(url, externalSignal = null) {
    const id = youtubeId(url);
    if (!id) return null;
    for (const base of PIPED_APIS) {
      try {
        const response = await fetch(`${base}/streams/${encodeURIComponent(id)}`, { headers: { 'Accept': 'application/json' }, signal: requestSignal(12000, externalSignal) });
        if (!response.ok) continue;
        const data = await response.json();
        if (data.error) continue;
        const streams = pipedNormalize(data, 'video');
        if (!streams.videos.length && !streams.audios.length) continue;
        return { kind: 'piped', base, index: -1, platform: 'youtube', data, streams };
      } catch { /* move to the next community instance */ }
    }
    return null;
  }
  function formatDuration(seconds) {
    if (!Number.isFinite(Number(seconds)) || Number(seconds) <= 0) return '';
    const value = Math.floor(Number(seconds));
    const hours = Math.floor(value / 3600), minutes = Math.floor((value % 3600) / 60), secs = value % 60;
    return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}` : `${minutes}:${String(secs).padStart(2, '0')}`;
  }
  function currentModeOptions() {
    if (!state.media || state.media.downloadUnavailable || state.media.kind === 'unsupported') return [];
    if (state.media.kind === 'native' || state.media.kind === 'legacy') {
      return state.mode === 'audio' ? (state.media.data.audioOptions || []) : (state.media.data.videoOptions || []);
    }
    if (state.media.kind === 'piped') {
      return state.mode === 'audio'
        ? state.media.streams.audios.map((item) => ({ id: item.id, label: item.label, item }))
        : state.media.streams.videos.map((item) => ({ id: item.id, label: item.label, item }));
    }
    return [];
  }
  function galleryMediaItems() {
    const data = state.media?.data || {};
    if (Array.isArray(data.mediaItems)) return data.mediaItems;
    return Array.isArray(data.photoItems) ? data.photoItems.map((item) => ({ ...item, type: 'photo', kind: 'image' })) : [];
  }
  function renderGallery() {
    const items = galleryMediaItems();
    if (!items.length) {
      ui.galleryPanel.hidden = true;
      ui.galleryGrid.innerHTML = '';
      return;
    }
    ui.galleryPanel.hidden = false;
    const photos = items.filter((item) => (item.type || (item.kind === 'video' ? 'video' : 'photo')) === 'photo').length;
    const videos = items.length - photos;
    const selectedCount = items.filter((item) => state.selectedMedia.has(Number(item.id))).length;
    const limit = state.media.data.mediaLimit || state.media.data.galleryLimit || 20;
    ui.galleryInfo.textContent = `${items.length} media ditemukan · ${photos} foto · ${videos} video. Maksimal ${limit} media per proses.`;
    ui.galleryCount.textContent = `${selectedCount} dari ${items.length} dipilih`;
    ui.galleryGrid.innerHTML = items.map((item, index) => {
      const id = Number(item.id) || index + 1;
      const type = item.type || (item.kind === 'video' ? 'video' : 'photo');
      const isVideo = type === 'video';
      const selected = state.selectedMedia.has(id);
      const imageUrl = escapeHtml(safeDirectUrl(item.thumbnail || (!isVideo ? item.url : '') || ''));
      const directUrl = appOpenUrl(state.media);
      const directButton = directUrl ? `<a class="gallery-direct-link" href="${escapeHtml(directUrl)}" target="_blank" rel="noopener noreferrer" aria-label="Buka postingan di aplikasi" title="Buka di Aplikasi">↗</a>` : '';
      const mediaPreview = imageUrl
        ? `<img src="${imageUrl}" alt="${isVideo ? 'Thumbnail video' : 'Foto'} ${index + 1}" loading="lazy" decoding="async">`
        : `<span class="gallery-media-placeholder" aria-hidden="true">${isVideo ? '▶' : '▧'}</span>`;
      const duration = isVideo && Number.isFinite(Number(item.duration)) && Number(item.duration) > 0
        ? `<span class="gallery-duration">${Math.floor(Number(item.duration) / 60)}:${String(Math.floor(Number(item.duration) % 60)).padStart(2, '0')}</span>` : '';
      return `<div class="gallery-thumb${isVideo ? ' is-video' : ' is-photo'}${selected ? ' selected' : ''}" title="${isVideo ? 'Video' : 'Foto'} ${index + 1}">
        ${mediaPreview}
        <span class="gallery-number">${index + 1}</span>
        <span class="gallery-type">${isVideo ? 'VIDEO' : 'FOTO'}</span>
        ${duration}
        <span class="gallery-check" aria-hidden="true">${selected ? '✓' : ''}</span>
        <button class="gallery-preview-trigger" type="button" data-preview-media-index="${id}" aria-label="Pratinjau ${isVideo ? 'video' : 'foto'} ${index + 1}">${isVideo ? '▶' : '⌕'}</button>
        ${directButton}
        <input type="checkbox" data-media-index="${id}" aria-label="Pilih ${isVideo ? 'video' : 'foto'} ${index + 1}" ${selected ? 'checked' : ''}>
      </div>`;
    }).join('');
    ui.galleryDownload.textContent = `Unduh media terpilih (${selectedCount})`;
    ui.galleryDownload.disabled = selectedCount === 0 || state.busy;
    ui.galleryAll.disabled = selectedCount === items.length || state.busy;
    ui.galleryNone.disabled = selectedCount === 0 || state.busy;
    ui.galleryZip.disabled = state.busy;
  }

  function openGalleryPreview(mediaId) {
    const item = galleryMediaItems().find((candidate, index) => Number(candidate.id) === mediaId || (!candidate.id && index + 1 === mediaId));
    if (!item) return;
    const isVideo = (item.type || (item.kind === 'video' ? 'video' : 'photo')) === 'video';
    const source = safeDirectUrl(item.directUrl || item.url || item.thumbnail || '');
    if (!source) { setStatus('URL media ini tidak tersedia untuk pratinjau langsung.', 'error'); return; }
    ui.galleryPreviewTitle.textContent = `${isVideo ? 'Pratinjau video' : 'Pratinjau foto'} · ${item.label || `Media ${mediaId}`}`;
    const poster = safeDirectUrl(item.thumbnail || '');
    ui.galleryPreviewContent.innerHTML = isVideo
      ? `<video controls playsinline preload="metadata"${poster ? ` poster="${escapeHtml(poster)}"` : ''}><source src="${escapeHtml(source)}"></video>`
      : `<img src="${escapeHtml(source)}" alt="${escapeHtml(item.label || 'Foto Petik')}" loading="eager">`;
    if (!ui.galleryPreviewDialog.open) ui.galleryPreviewDialog.showModal();
  }

  function safeDirectUrl(value) {
    if (typeof value !== 'string' || !value || value.length > 8192) return '';
    try {
      const parsed = new URL(value);
      const host = parsed.hostname.toLowerCase().replace(/\.$/, '');
      if (!['http:', 'https:'].includes(parsed.protocol) || !host || parsed.username || parsed.password) return '';
      if (host === 'localhost' || /\.(local|localhost|internal|test)$/.test(host)) return '';
      if (/^(10\.|127\.|169\.254\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)/.test(host) || host === '::1') return '';
      return parsed.href;
    } catch { return ''; }
  }
  function directUrlForMedia(media, mode) {
    const data = media?.data || {};
    let candidate = data.directUrls?.[mode] || '';
    if (!candidate && mode === 'video') candidate = data.previewDirectUrl || '';
    if (!candidate && media?.kind === 'piped') {
      const streams = mode === 'audio' ? media.streams?.audios : media.streams?.videos;
      candidate = streams?.find((item) => item?.url)?.url || '';
    }
    if (!candidate && media?.kind === 'legacy') candidate = mode === 'audio' ? (data.audioDirectUrl || '') : (data.previewUrl || '');
    if (!candidate && media?.kind === 'native' && mode === 'video' && !String(data.previewUrl || '').includes('/api/preview?')) candidate = data.previewUrl || '';
    return safeDirectUrl(candidate);
  }
  // ---- v3.8: buka aplikasi platform & unduhan lewat browser ---------------------
  const PLATFORM_NAMES = { youtube: 'YouTube', instagram: 'Instagram', facebook: 'Facebook', tiktok: 'TikTok', twitter: 'X', reddit: 'Reddit', vimeo: 'Vimeo', pinterest: 'Pinterest', soundcloud: 'SoundCloud', telegram: 'Telegram', threads: 'Threads', snapchat: 'Snapchat', dailymotion: 'Dailymotion', linkedin: 'LinkedIn' };
  // Tautan postingan asli yang dirapikan agar iOS/Android membukanya di aplikasi (universal link).
  function appOpenUrl(media) {
    const raw = String(media?.url || '').trim();
    if (!/^https?:\/\//i.test(raw)) return '';
    try {
      const u = new URL(raw);
      const host = u.hostname.toLowerCase().replace(/^(www|m|mobile)\./, '');
      if (host === 'youtu.be') {
        const id = u.pathname.split('/')[1] || '';
        return /^[\w-]{11}$/.test(id) ? `https://www.youtube.com/watch?v=${id}` : raw;
      }
      if (host === 'youtube.com' || host === 'music.youtube.com') {
        const shorts = u.pathname.match(/^\/(shorts|live)\/([\w-]{11})/);
        if (shorts) return `https://www.youtube.com/${shorts[1]}/${shorts[2]}`;
        const id = u.pathname === '/watch' ? (u.searchParams.get('v') || '') : '';
        if (/^[\w-]{11}$/.test(id)) return `https://www.youtube.com/watch?v=${id}`;
        return raw;
      }
      if (host === 'facebook.com' || host === 'fb.watch') { u.hostname = host === 'fb.watch' ? 'fb.watch' : 'www.facebook.com'; return u.toString(); }
      if (host === 'instagram.com') { u.hostname = 'www.instagram.com'; return u.toString(); }
      if (host === 'x.com' || host === 'twitter.com') { u.hostname = host === 'x.com' ? 'x.com' : 'twitter.com'; return u.toString(); }
      return raw;
    } catch { return ''; }
  }
  function triggerBrowserDownload(url, filename) {
    // Server mengirim Content-Disposition: attachment, jadi browser (Chrome/Safari/lainnya)
    // menangani unduhan lewat daftar unduhannya sendiri.
    const link = document.createElement('a');
    link.href = url;
    if (filename) link.download = filename;
    link.rel = 'noopener';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    setTimeout(() => link.remove(), 1500);
  }
  function showManualDownload(url, filename, label = 'Unduh sekarang') {
    if (!ui.manualDownload) return;
    ui.manualDownload.href = url;
    if (filename) ui.manualDownload.setAttribute('download', filename); else ui.manualDownload.removeAttribute('download');
    ui.manualDownload.textContent = `${label} ↓`;
    ui.manualDownload.hidden = false;
  }
  function startProgressPolling(base, url, mode, signal) {
    let stopped = false;
    let lastStage = '';
    const tick = async () => {
      if (stopped || signal?.aborted) return;
      try {
        const response = await fetch(`${base}/api/progress?url=${encodeURIComponent(url)}&mode=${mode === 'audio' ? 'audio' : 'video'}`, { cache: 'no-store', signal: requestSignal(5000, signal) });
        if (response.ok && !stopped) {
          const data = await response.json();
          if (data?.label && data.stage !== 'idle') {
            const pct = Number.isFinite(data.percent) ? ` ${Math.round(data.percent)}%` : '';
            ui.managerStatus.textContent = `${data.label}${data.stage === 'downloading' ? pct : ''}...`;
            const stageWidth = { queued: 6, preparing: 10, downloading: 14, merging: 90, finalizing: 95, ready: 100 }[data.stage] || 10;
            const width = data.stage === 'downloading' && Number.isFinite(data.percent) ? 14 + data.percent * 0.74 : stageWidth;
            if (width >= parseFloat(ui.progress.style.width || '0')) ui.progress.style.width = `${Math.min(100, width)}%`;
            lastStage = data.stage;
          }
        }
      } catch { /* polling bersifat tambahan; abaikan galat jaringan */ }
      if (!stopped) setTimeout(tick, 1500);
    };
    setTimeout(tick, 1200);
    return () => { stopped = true; };
  }

  function resolveDirectLink(media, mode) {
    let linkMode = mode;
    let url = directUrlForMedia(media, linkMode);
    if (!url) {
      const otherMode = mode === 'audio' ? 'video' : 'audio';
      url = directUrlForMedia(media, otherMode);
      if (url) linkMode = otherMode;
    }
    return url ? { url, mode: linkMode } : null;
  }

  function renderMedia() {
    const media = state.media;
    if (!media) { ui.result.hidden = true; return; }
    const data = media.data || {};
    const options = currentModeOptions();
    ui.result.hidden = false;
    ui.platform.textContent = LABELS[media.platform] || 'Media';
    ui.duration.textContent = formatDuration(data.duration || 0);
    ui.title.textContent = data.title || 'Tautan siap diproses';
    ui.author.textContent = data.author ? `Oleh ${data.author}` : '';

    const previewUrl = media.previewFailed ? '' : (media.previewOverride || data.previewUrl || media.previewUrl || media.items?.find((item) => item.kind === 'video')?.url || '');
    if (previewUrl) {
      if (ui.preview.getAttribute('src') !== previewUrl) {
        ui.preview.pause?.();
        ui.preview.src = previewUrl;
        ui.preview.preload = 'none';
      }
      if (data.thumbnail) ui.preview.poster = data.thumbnail;
      ui.preview.hidden = !state.previewOpen;
      ui.previewPanel.hidden = !state.previewOpen;
      ui.previewToggle.hidden = false;
      ui.previewToggle.textContent = state.previewOpen ? 'Hide Preview' : 'Show Preview';
      ui.previewToggle.setAttribute('aria-expanded', String(state.previewOpen));
      const image = data.thumbnail;
      if (image) { ui.thumb.src = image; ui.thumb.hidden = false; ui.thumbPlaceholder.hidden = true; }
      else { ui.thumb.removeAttribute('src'); ui.thumb.hidden = true; ui.thumbPlaceholder.hidden = false; }
    } else {
      if (!ui.preview.hidden) ui.preview.pause?.();
      ui.preview.pause?.();
      ui.preview.removeAttribute('src');
      ui.preview.removeAttribute('poster');
      ui.preview.load?.();
      ui.preview.hidden = true;
      ui.previewPanel.hidden = true;
      ui.previewToggle.hidden = true;
      ui.previewToggle.setAttribute('aria-expanded', 'false');
      const image = data.thumbnail;
      if (image) { ui.thumb.src = image; ui.thumb.hidden = false; ui.thumbPlaceholder.hidden = true; }
      else { ui.thumb.removeAttribute('src'); ui.thumb.hidden = true; ui.thumbPlaceholder.hidden = false; }
    }
    const directLink = appOpenUrl(media) ? { url: appOpenUrl(media) } : null;
    if (directLink) {
      const platformName = PLATFORM_NAMES[media.platform] || 'aplikasi';
      ui.directLink.href = directLink.url;
      ui.directLink.hidden = false;
      ui.directLink.textContent = `Buka di Aplikasi ${platformName} ↗`;
      ui.directLink.setAttribute('aria-label', `Buka postingan di aplikasi ${platformName}`);
    } else {
      ui.directLink.removeAttribute('href');
      ui.directLink.hidden = true;
    }

    if (media.kind === 'unsupported' || media.downloadUnavailable) {
      ui.modeSummary.textContent = 'Unduhan tidak tersedia';
      ui.formatSummary.textContent = 'Preview saja';
      ui.note.textContent = `${media.error || 'Server unduhan belum mendukung media ini.'}${directLink ? ' Kamu masih bisa membuka postingannya di aplikasi.' : ''}`;
    } else if (media.kind === 'native') {
      ui.modeSummary.textContent = state.mode === 'audio' ? `${options.length} pilihan audio tersedia` : `${options.length} pilihan kualitas video tersedia`;
      ui.formatSummary.textContent = state.mode === 'audio' ? 'MP3' : 'MP4 / video';
      ui.note.textContent = options.length
        ? 'Kualitas dipilih saat kamu menekan Simpan. Daftar mengikuti format yang tersedia dari sumber.'
        : `Format ${state.mode === 'audio' ? 'audio' : 'video'} tidak tersedia dari tautan ini. ${directLink ? 'Buka postingannya lewat tombol di bawah.' : state.mode === 'audio' ? 'Coba mode Video.' : (data.audioOptions || []).length ? 'Audio tersedia; pindah ke mode Audio.' : 'Belum ada format yang bisa disimpan.'}`;
    } else if (media.kind === 'legacy') {
      ui.modeSummary.textContent = options.length ? `${options.length} pilihan ${state.mode === 'audio' ? 'audio' : 'video'} tersedia` : `Format ${state.mode === 'audio' ? 'audio' : 'video'} tidak tersedia`;
      ui.formatSummary.textContent = state.mode === 'audio' ? 'MP3 / audio' : 'Video';
      ui.note.textContent = options.length
        ? 'API cadangan kompatibel Cobalt akan memproses format saat kamu menekan Simpan.'
        : 'API cadangan mengenali tautan, tetapi tidak menyediakan media pada mode yang dipilih.';
    } else if (media.kind === 'piped') {
      ui.modeSummary.textContent = `${options.length} stream ${state.mode === 'audio' ? 'audio' : 'video'} tersedia`;
      ui.formatSummary.textContent = state.mode === 'audio' ? 'Audio' : 'Video';
      ui.note.textContent = options.length ? 'Stream berasal dari server Piped cadangan. Ketersediaan dan kualitas bergantung pada sumber.' : 'Tidak ada stream untuk mode yang dipilih.';
    }
    ui.saveLabel.textContent = state.mode === 'audio' ? 'Simpan Audio' : 'Simpan Video';
    const canSave = options.length > 0 && media.kind !== 'unsupported' && !media.downloadUnavailable;
    ui.saveOpen.hidden = !canSave;
    ui.saveOpen.disabled = !canSave;
    const hasVideoOptions = (data.videoOptions || []).length > 0 || media.kind === 'piped' && (media.streams?.videos || []).length > 0;
    const hasAudioOptions = (data.audioOptions || []).length > 0 || media.kind === 'piped' && (media.streams?.audios || []).length > 0;
    ui.modeTabs.hidden = !hasVideoOptions && !hasAudioOptions;
    ui.videoTab.hidden = !hasVideoOptions;
    ui.audioTab.hidden = !hasAudioOptions;
    ui.videoTab.classList.toggle('active', state.mode === 'video');
    ui.audioTab.classList.toggle('active', state.mode === 'audio');
    ui.videoTab.setAttribute('aria-selected', String(state.mode === 'video'));
    ui.audioTab.setAttribute('aria-selected', String(state.mode === 'audio'));
    if (media.previewNote) ui.note.textContent = `${ui.note.textContent} ${media.previewNote}`.trim();
    const galleryItems = Array.isArray(data.mediaItems) ? data.mediaItems : (data.photoItems || []);
    if (!hasVideoOptions && !hasAudioOptions && galleryItems.length) {
      const photos = galleryItems.filter((item) => (item.type || 'photo') === 'photo').length;
      const videos = galleryItems.length - photos;
      ui.modeSummary.textContent = `${photos} foto · ${videos} video tersedia`;
      ui.formatSummary.textContent = 'Foto / video';
      ui.note.textContent = 'Pilih foto dan video yang ingin disimpan. Kamu bisa mengunduh satu per satu atau menggabungkannya menjadi ZIP.';
    }
    renderGallery();
  }
  async function cobaltPreview(url, platform, signal) {
    for (const base of COBALT_APIS.map(apiBase).filter(Boolean)) {
      try {
        const rootResponse = await fetch(`${base}/`, { headers: { 'Accept': 'application/json' }, signal: requestSignal(9000, signal) });
        if (!rootResponse.ok) continue;
        const root = await parseJson(rootResponse);
        const services = root?.cobalt?.services;
        if (Array.isArray(services) && !services.some((service) => String(service).toLowerCase() === (SERVICE_MAP[platform] || platform))) continue;
        const result = await postJson(`${base}/`, { url, videoQuality: '720', downloadMode: 'auto', filenameStyle: 'pretty', alwaysProxy: false }, 60000, signal);
        const payload = result.data || {};
        const picker = Array.isArray(payload.picker) ? payload.picker : [];
        const videoItem = picker.find((item) => /video/i.test(String(item.type || '')) && item.url);
        const direct = ['tunnel', 'redirect'].includes(payload.status) && payload.url ? payload.url : '';
        const isAudio = /\.(?:mp3|m4a|aac|wav|flac|ogg|opus)(?:$|[?#])/i.test(String(payload.filename || direct));
        const raw = videoItem?.url || (!isAudio ? direct : '');
        if (raw) return new URL(raw, base).toString();
      } catch { /* coba server Cobalt berikutnya */ }
    }
    return '';
  }
  // Dipanggil hanya saat pratinjau dari API Petik tidak ada / tidak bisa diputar.
  // Urutan API untuk Ambil dan Simpan tidak berubah.
  async function tryCobaltPreview(media) {
    if (!media || media.previewFallbackTried || media.kind !== 'native' || media.platform === 'soundcloud') return;
    media.previewFallbackTried = true;
    media.previewNote = 'Pratinjau dari Petik tidak bisa diputar, mencoba pratinjau cadangan...';
    renderMedia();
    const found = await cobaltPreview(media.url, media.originalPlatform || media.platform, requestSignal(75000));
    if (state.media !== media) return;
    if (found) {
      media.previewOverride = found;
      media.data.directUrls = { ...(media.data.directUrls || {}), video: safeDirectUrl(found) };
      media.previewFailed = false;
      media.previewNote = 'Memakai pratinjau cadangan dari Cobalt.';
    } else {
      media.previewNote = 'Pratinjau video tidak tersedia. Tombol Simpan tetap bisa dicoba.';
    }
    renderMedia();
  }
  ui.preview.addEventListener('error', () => {
    const media = state.media;
    if (!media || !ui.preview.getAttribute('src')) return;
    if (media.previewOverride) {
      media.previewOverride = '';
      media.previewFailed = true;
      media.previewNote = 'Pratinjau cadangan juga tidak dapat diputar di browser ini.';
      renderMedia();
      return;
    }
    media.previewFailed = true;
    renderMedia();
    tryCobaltPreview(media);
  });
  function switchMode(mode) {
    if (!['video', 'audio'].includes(mode)) return;
    state.mode = mode;
    if (state.media?.platform === 'soundcloud' && mode === 'video') {
      state.mode = 'audio';
    }
    savePreferences();
    renderMedia();
  }
  function resetForNewRequest() {
    state.inspectController?.abort();
    state.downloadController?.abort();
    state.inspectController = null;
    state.downloadController = null;
    state.busy = false;
    state.media = null;
    state.selectedMedia = new Set();
    state.candidates = [];
    state.apiIndex = -1;
    if (ui.saveDialog.open) ui.saveDialog.close();
    if (ui.galleryPreviewDialog?.open) ui.galleryPreviewDialog.close();
    ui.result.hidden = true;
    ui.galleryPanel.hidden = true;
    ui.galleryGrid.innerHTML = '';
    ui.galleryZip.checked = false;
    ui.modeTabs.hidden = false; ui.videoTab.hidden = false; ui.audioTab.hidden = false;
    ui.saveOpen.hidden = true;
    ui.saveOpen.disabled = true;
    setStatus('');
    ui.manager.hidden = true;
    ui.managerTitle.textContent = 'Menyiapkan unduhan';
    ui.managerStatus.textContent = 'Menunggu tautan baru...';
    ui.cancelDownload.hidden = true;
    ui.retryDownload.hidden = true;
    ui.progress.style.width = '0%';
    if (ui.preview) {
      ui.preview.pause?.();
      ui.preview.removeAttribute('src');
      ui.preview.removeAttribute('poster');
      ui.preview.hidden = true;
      ui.previewPanel.hidden = true;
      ui.previewToggle.hidden = true;
      ui.previewToggle.textContent = 'Show Preview';
      ui.previewToggle.setAttribute('aria-expanded', 'false');
      ui.directLink.hidden = true;
      ui.directLink.removeAttribute('href');
      ui.preview.load?.();
    }
    ui.thumb.removeAttribute('src');
    ui.thumb.hidden = true;
    ui.thumbPlaceholder.hidden = false;
    ui.ambil.disabled = false;
    ui.ambil.innerHTML = '<span class="button-icon">↓</span><span>Ambil</span>';
  }

  async function takeLink(rawUrl = ui.url.value) {
    const taskId = ++state.currentTask;
    resetForNewRequest();
    const url = normaliseUrl(rawUrl);
    if (!url) { setStatus('Masukkan tautan http atau https yang valid.', 'error'); return; }
    const platform = platformOf(url);
    if (platform === 'other') { setStatus('Platform pada tautan ini belum dikenali Petik.', 'error'); return; }

    const controller = new AbortController();
    state.inspectController = controller;
    setBusy(true, 'Memeriksa media dan layanan API...');
    const firstBase = candidates(platform)[0];
    if (isPetikBase(firstBase) && mayBeAsleep(firstBase)) setStatus('Server Petik sedang bangun, biasanya 30–60 detik. Mohon tunggu...');
    const metaPromise = noembed(url, controller.signal);
    state.candidates = candidates(platform);
    try {
      let found = null;
      let lastInspectError = '';
      state.inspectNetworkFailure = false;
      for (let index = 0; index < state.candidates.length; index++) {
        if (taskId !== state.currentTask) return;
        const result = await inspectCandidate(state.candidates[index], url, platform, index, controller.signal);
        if (result?.kind === 'failure') { lastInspectError = result.message; continue; }
        if (result) { found = result; break; }
      }
      if (!found && platform === 'youtube') found = await inspectPiped(url, controller.signal);
      if (taskId !== state.currentTask) return;

      if (!found) {
        const meta = await metaPromise;
        if (taskId !== state.currentTask) return;
        if (platform === 'youtube') {
          const id = youtubeId(url);
          state.media = {
            kind: 'unsupported', platform, url, index: -1,
            error: 'YouTube belum didukung oleh server unduhan yang tersedia. Preview tetap ditampilkan, tetapi tombol Simpan tidak tersedia.' + (lastInspectError ? ' Alasan dari server: ' + lastInspectError : (state.inspectNetworkFailure ? ' Server API tidak merespons (kemungkinan restart karena memori). Tunggu sekitar 1 menit lalu coba lagi.' : '')),
            data: {
              title: meta.title || 'Video YouTube', author: meta.author || '',
              thumbnail: meta.thumbnail || (id ? `https://i.ytimg.com/vi/${encodeURIComponent(id)}/hqdefault.jpg` : ''),
              videoOptions: [], audioOptions: []
            }
          };
          renderMedia();
          setStatus(state.media.error, 'error');
          saveHistory({ url, title: state.media.data.title, service: LABELS[platform], at: Date.now() });
        } else {
          const lower = lastInspectError.toLowerCase();
          let helpful = lastInspectError;
          if (/private|login|sign in|403|401|not available|deleted/.test(lower)) {
            helpful = 'Konten tidak bisa diakses sebagai postingan publik tanpa login, atau platform sedang membatasi server Petik.';
          } else if (/429|rate limit|too many requests/.test(lower)) {
            helpful = 'Platform sedang membatasi permintaan. Tunggu sebentar, lalu coba lagi.';
          } else if (/unsupported|not supported/.test(lower)) {
            helpful = 'Jenis konten ini belum didukung extractor gratis yang tersedia.';
          } else if (/timeout|timed out/.test(lower)) {
            helpful = 'Platform terlalu lama merespons. Coba lagi beberapa saat.';
          }
          setStatus(helpful || 'Belum ada API yang berhasil memeriksa tautan ini. Pastikan postingan publik, lalu coba lagi.', 'error');
        }
        return;
      }

      if (found.kind === 'piped') {
        const bestPreview = [...(found.streams.videos || [])].sort((a, b) => {
          const qa = Number(String(a.quality).match(/\d+/)?.[0] || 0);
          const qb = Number(String(b.quality).match(/\d+/)?.[0] || 0);
          return qb - qa;
        })[0];
        found.data = {
          title: found.data.title || '', author: found.data.uploader || found.data.uploaderName || '',
          duration: found.data.duration || 0, thumbnail: found.data.thumbnailUrl || found.data.thumbnail || '',
          previewUrl: bestPreview?.url || ''
        };
      }
      if (found.data) {
        found.data.title = found.data.title || '';
        found.data.author = found.data.author || '';
        found.data.thumbnail = found.data.thumbnail || '';
        if (!found.data.thumbnail && platform === 'youtube') {
          const id = youtubeId(url);
          if (id) found.data.thumbnail = `https://i.ytimg.com/vi/${encodeURIComponent(id)}/hqdefault.jpg`;
        }
      }
      if (found.platform === 'soundcloud' || (found.data && !(found.data.videoOptions || []).length && (found.data.audioOptions || []).length)) {
        state.mode = 'audio';
      } else if (found.data && !(found.data.audioOptions || []).length && (found.data.videoOptions || []).length) {
        state.mode = 'video';
      }
      state.media = { ...found, url, originalPlatform: platform };
      state.selectedMedia = new Set((found.data?.mediaItems || found.data?.photoItems || []).map((item, index) => Number(item.id) || index + 1));
      state.apiIndex = found.index;
      state.lastApiUsed = found.base || 'Piped';
      renderMedia();
      if (state.media.kind === 'native' && !state.media.data.previewUrl && (state.media.data.videoOptions || []).length) tryCobaltPreview(state.media);
      const hasVideo = found.kind === 'piped' ? found.streams.videos.length > 0 : (found.data?.videoOptions || []).length > 0;
      const hasAudio = found.kind === 'piped' ? found.streams.audios.length > 0 : (found.data?.audioOptions || []).length > 0;
      const galleryItems = found.data?.mediaItems || found.data?.photoItems || [];
      const hasGalleryMedia = galleryItems.length > 0;
      if (!hasVideo && !hasAudio && !hasGalleryMedia) {
        if (platform === 'youtube') {
          state.media.kind = 'unsupported';
          state.media.error = 'YouTube belum didukung oleh server unduhan yang tersedia. Preview tetap ditampilkan, tetapi tombol Simpan tidak tersedia.';
          renderMedia();
          setStatus(state.media.error, 'error');
        } else {
          setStatus('Tautan dikenali, tetapi API tidak menemukan format video maupun audio yang bisa disimpan.', 'error');
        }
      } else if (hasGalleryMedia && !hasVideo && !hasAudio) {
        const counts = found.data.mediaCounts || { photos: galleryItems.filter((item) => item.type === 'photo').length, videos: galleryItems.filter((item) => item.type === 'video').length };
        setStatus(`Galeri berhasil ditemukan: ${counts.photos || 0} foto dan ${counts.videos || 0} video. Pilih media lalu unduh.`, 'success');
      } else {
        setStatus('Media berhasil diperiksa. Pilih format yang tersedia, lalu Simpan.', 'success');
      }
      saveHistory({ url, title: found.data?.title || LABELS[platform], service: LABELS[platform], at: Date.now() });
      metaPromise.then((meta) => {
        if (state.currentTask !== taskId || state.media?.url !== url || !state.media.data) return;
        if (!state.media.data.title && meta.title) state.media.data.title = meta.title;
        if (!state.media.data.author && meta.author) state.media.data.author = meta.author;
        if (!state.media.data.thumbnail && meta.thumbnail) state.media.data.thumbnail = meta.thumbnail;
        renderMedia();
        if (meta.title) saveHistory({ url, title: meta.title, service: LABELS[platform], at: Date.now() });
      });
    } catch (error) {
      if (taskId !== state.currentTask) return;
      if (error?.name === 'AbortError') setStatus('Pemeriksaan API melewati batas waktu. Coba lagi atau gunakan API lain di Pengaturan.', 'error');
      else setStatus(error?.message || 'Koneksi ke API gagal. Coba tautan lagi.', 'error');
    } finally {
      if (taskId === state.currentTask) {
        setBusy(false);
        state.inspectController = null;
      }
    }
  }
  function qualityOptions() {
    if (!state.media || state.media.downloadUnavailable || state.media.kind === 'unsupported') return [];
    if (state.media.kind === 'native') {
      const key = state.mode === 'audio' ? 'audioOptions' : 'videoOptions';
      return state.media.data[key] || [];
    }
    if (state.media.kind === 'piped') {
      const streams = state.mode === 'audio' ? state.media.streams.audios : state.media.streams.videos;
      return streams.map((item) => ({ id: item.id, label: item.label, item }));
    }
    if (state.media.kind === 'legacy') return currentModeOptions();
    return [];
  }
  function openSaveDialog() {
    if (!state.media) return;
    const options = qualityOptions();
    if (!options.length) { setStatus(`Tidak ada ${state.mode === 'audio' ? 'audio' : 'video'} yang tersedia dari tautan ini.`, 'error'); return; }
    ui.qualitySelect.innerHTML = options.map((item) => `<option value="${escapeHtml(item.id)}">${escapeHtml(item.label)}</option>`).join('');
    if (options.some((item) => String(item.id) === state.selectedQuality)) ui.qualitySelect.value = state.selectedQuality;
    else {
      // Bawaan 720p agar berkas lebih kecil dan cepat; pilihan lain tetap bisa dipilih.
      const heightOf = (item) => Number(String(item.id).match(/\d+/)?.[0] || String(item.label).match(/(\d{3,4})p?/)?.[1] || 0);
      const preferred = state.mode === 'video'
        ? (options.find((item) => heightOf(item) === 720) || options.filter((item) => heightOf(item) > 0 && heightOf(item) < 720).sort((a, b) => heightOf(b) - heightOf(a))[0])
        : null;
      ui.qualitySelect.value = String((preferred || options[0]).id);
    }
    ui.saveDialogTitle.textContent = state.mode === 'audio' ? 'Simpan audio' : 'Simpan video';
    ui.qualityLabel.textContent = state.mode === 'audio' ? 'Kualitas audio' : 'Kualitas video';
    ui.qualityHelp.textContent = state.media.kind === 'native'
      ? 'Pilihan ini berasal dari format yang tersedia pada sumber media.'
      : state.media.kind === 'piped'
        ? 'Pilih stream yang tersedia. Jika browser tidak dapat mengambil berkas, tautan akan dibuka langsung.'
        : 'Ini adalah batas kualitas maksimum, bukan jaminan resolusi. API akan memilih format terbaik yang tersedia.';
    ui.confirmSave.disabled = false;
    ui.saveDialog.showModal();
  }
  async function getTunnelFromBase(base, url, mode, quality, allowLegacy = true, signal = null) {
    let result;
    try {
      result = await postJson(`${base}/api/download`, { url, mode, quality }, 180000, signal);
    } catch (error) {
      if (signal?.aborted) throw error;
      return null;
    }
    if (result.response.ok && result.data?.status === 'tunnel' && result.data.url) return result.data;
    state.lastTunnelError = String(result.data?.error?.code || result.data?.error || result.data?.message || `HTTP ${result.response.status}`).slice(0, 160);
    // Only try the legacy Cobalt route when the native route is genuinely absent.
    if (!allowLegacy || ![404, 405].includes(result.response.status)) return null;
    try {
      const legacy = await postJson(`${base}/`, { url, videoQuality: quality, downloadMode: mode === 'audio' ? 'audio' : 'auto', filenameStyle: 'pretty' }, 180000, signal);
      if (legacy.response.ok && legacy.data?.url && ['tunnel', 'redirect'].includes(legacy.data.status)) return legacy.data;
    } catch (error) {
      if (signal?.aborted) throw error;
    }
    return null;
  }
  async function downloadStream(url, filename, signal) {
    const response = await fetch(url, { signal });
    if (!response.ok) throw new Error(`Server mengembalikan HTTP ${response.status}.`);
    const total = Number(response.headers.get('content-length') || 0);
    let blob;
    if (response.body?.getReader) {
      const reader = response.body.getReader();
      const chunks = []; let loaded = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value); loaded += value.byteLength;
        if (total > 0) ui.progress.style.width = `${Math.min(100, Math.round(loaded / total * 100))}%`;
      }
      blob = new Blob(chunks, { type: response.headers.get('content-type') || 'application/octet-stream' });
    } else { blob = await response.blob(); }
    const safeName = filename || 'petik-media';
    const file = new File([blob], safeName, { type: blob.type || 'application/octet-stream' });
    if (/iPad|iPhone|iPod/i.test(navigator.userAgent) && typeof navigator.share === 'function' && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: safeName });
        return 'shared';
      } catch (error) {
        if (error?.name === 'AbortError') throw error;
        // Safari can lose transient share activation while the server prepares a large file.
        // Fall back to a normal browser download instead of marking a completed file as failed.
      }
    }
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement('a'); anchor.href = objectUrl; anchor.download = safeName;
    document.body.appendChild(anchor); anchor.click(); anchor.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 15000);
    return 'saved';
  }
  function showManager(show, title = 'Menyiapkan unduhan', status = '') {
    ui.manager.hidden = !show;
    ui.cancelDownload.hidden = !show;
    if (show) { ui.retryDownload.hidden = true; if (ui.manualDownload) ui.manualDownload.hidden = true; }
    if (title) ui.managerTitle.textContent = title;
    if (status) ui.managerStatus.textContent = status;
    if (show) ui.progress.style.width = '4%';
  }
  async function downloadSelected() {
    const media = state.media;
    if (!media || state.busy || !qualityOptions().length) return;
    const taskId = state.currentTask;
    const selectedId = ui.qualitySelect.value;
    state.selectedQuality = selectedId;
    savePreferences();
    const option = qualityOptions().find((item) => String(item.id) === selectedId) || qualityOptions()[0];
    ui.saveDialog.close();
    state.busy = true;
    const controller = new AbortController(); state.downloadController = controller;
    ui.saveOpen.disabled = true;
    showManager(true, state.mode === 'audio' ? 'Mengunduh audio' : 'Mengunduh video', 'Meminta media dari server...');
    try {
      if (media.kind === 'piped') {
        const stream = option.item;
        ui.managerStatus.textContent = 'Mengirim stream dari server cadangan...';
        try {
          const outcome = await downloadStream(stream.url, stream.filename, controller.signal);
          ui.progress.style.width = '100%';
          ui.managerStatus.textContent = outcome === 'shared' ? 'Berkas dibagikan. Pilih Simpan ke File atau aplikasi tujuan.' : 'Unduhan selesai.';
        } catch (error) {
          if (error?.name === 'AbortError') throw error;
          if (error instanceof TypeError) {
            const opened = window.open(stream.url, '_blank', 'noopener,noreferrer');
            if (!opened) throw new Error('Browser memblokir tautan unduhan langsung. Izinkan pop-up lalu coba lagi.');
            ui.managerStatus.textContent = 'Tautan unduhan dibuka di tab baru. Pada iPhone, gunakan Bagikan untuk menyimpan berkas.';
          } else throw error;
        }
      } else {
        let downloaded = false;
        let start = media.index >= 0 ? media.index : 0;
        for (let index = start; index < state.candidates.length; index++) {
          if (controller.signal.aborted) throw new DOMException('Dibatalkan', 'AbortError');
          const base = state.candidates[index];
          ui.managerStatus.textContent = `Memproses melalui API ${index + 1} dari ${state.candidates.length}...`;
          const stopPolling = startProgressPolling(base, media.url, state.mode, controller.signal);
          let result;
          try { result = await getTunnelFromBase(base, media.url, state.mode, selectedId, true, controller.signal); }
          finally { stopPolling(); }
          if (!result?.url) continue;
          const targetUrl = new URL(result.url, base).toString();
          const fileName = result.filename || `${state.mode === 'audio' ? 'petik-audio.mp3' : 'petik-video.mp4'}`;
          // Unduhan ditangani browser (Chrome/Safari/lainnya) lewat daftar unduhannya sendiri.
          ui.progress.style.width = '100%';
          ui.managerStatus.textContent = 'Siap. Unduhan dikirim ke browser; periksa daftar unduhan browser atau aplikasi File. Jika tidak mulai, tekan Unduh sekarang.';
          showManualDownload(targetUrl, fileName);
          triggerBrowserDownload(targetUrl, fileName);
          downloaded = true;
          break;
        }
        if (!downloaded && media.platform === 'youtube') {
          const piped = await inspectPiped(media.url);
          if (piped) {
            const streams = state.mode === 'audio' ? piped.streams.audios : piped.streams.videos;
            const upper = Number(selectedId);
            const ranked = [...streams].sort((a, b) => {
              const qa = Number(String(a.quality).match(/\d+/)?.[0] || 0);
              const qb = Number(String(b.quality).match(/\d+/)?.[0] || 0);
              return qb - qa;
            });
            const chosen = Number.isFinite(upper) && upper > 0
              ? ranked.filter((item) => Number(String(item.quality).match(/\d+/)?.[0] || 0) <= upper).at(0)
              : ranked[0];
            if (chosen?.url) {
              ui.managerStatus.textContent = 'Mencoba stream YouTube cadangan...';
              try {
                await downloadStream(chosen.url, chosen.filename, controller.signal);
                downloaded = true;
              } catch (error) {
                if (error?.name === 'AbortError') throw error;
                if (error instanceof TypeError) { window.open(chosen.url, '_blank', 'noopener,noreferrer'); downloaded = true; }
              }
            }
          }
        }
        if (!downloaded) throw new Error('Semua API gagal memproses media. Coba ulang atau gunakan API lain di Pengaturan.');
      }
      setStatus('Permintaan unduhan selesai. Periksa folder Unduhan atau aplikasi File.', 'success');
    } catch (error) {
      if (taskId !== state.currentTask) return;
      if (media.platform === 'youtube' && error?.name !== 'AbortError') {
        media.downloadUnavailable = true;
        media.error = 'YouTube belum didukung oleh server unduhan yang tersedia. Preview tetap ditampilkan, tetapi media ini tidak dapat disimpan melalui API saat ini.' + (state.lastTunnelError ? ' Alasan dari server: ' + state.lastTunnelError : '');
        state.lastTunnelError = '';
        renderMedia();
        ui.manager.hidden = true;
        setStatus(media.error, 'error');
      } else {
        if (error?.name === 'AbortError') setStatus('Permintaan unduhan dibatalkan.', 'error');
        else setStatus(error?.message || 'Unduhan gagal. Coba lagi.', 'error');
        ui.managerStatus.textContent = error?.message || (error?.name === 'AbortError' ? 'Permintaan dibatalkan.' : 'Unduhan gagal.');
        ui.retryDownload.hidden = false;
      }
    } finally {
      if (taskId === state.currentTask) {
        state.busy = false; state.downloadController = null;
        ui.saveOpen.disabled = !qualityOptions().length;
        ui.cancelDownload.hidden = true;
        if (ui.manager.hidden) ui.retryDownload.hidden = true;
      }
    }
  }
  async function downloadGallerySelection() {
    const media = state.media;
    if (!media || state.busy || !media.base) return;
    const indices = [...state.selectedMedia].filter((value) => Number.isInteger(value) && value > 0).sort((a, b) => a - b);
    if (!indices.length) { setStatus('Pilih minimal satu media.', 'error'); return; }
    const taskId = state.currentTask;
    const controller = new AbortController();
    state.downloadController = controller;
    state.busy = true;
    renderGallery();
    if (ui.saveOpen) ui.saveOpen.disabled = true;
    showManager(true, ui.galleryZip.checked ? 'Mengemas foto dan video menjadi ZIP' : `Mengunduh ${indices.length} media`, 'Meminta media dari server...');
    try {
      ui.managerStatus.textContent = media.platform === 'threads' ? 'Mengambil foto dan video Threads dari halaman publik...' : 'Mengambil media terpilih dari sumber...' ;
      const result = await postJson(`${media.base}/api/gallery/download`, { url: media.url, indices, zip: ui.galleryZip.checked }, 180000, controller.signal);
      if (!result.response.ok) {
        const detail = result.data?.error?.context?.message || result.data?.error?.message || `Server mengembalikan HTTP ${result.response.status}.`;
        throw new Error(detail);
      }
      if (result.data?.status === 'tunnel' && result.data.url) {
        const zipUrl = new URL(result.data.url, media.base).toString();
        const zipName = result.data.filename || 'petik-foto.zip';
        ui.progress.style.width = '100%';
        ui.managerStatus.textContent = 'Arsip ZIP siap. Unduhan dikirim ke browser; jika tidak mulai, tekan Unduh sekarang.';
        showManualDownload(zipUrl, zipName, 'Unduh ZIP');
        triggerBrowserDownload(zipUrl, zipName);
        if (Number(result.data.failedCount) > 0) ui.managerStatus.textContent += ` ${result.data.failedCount} media gagal; item yang berhasil tetap disimpan.`;
      } else if (result.data?.status === 'ready' && Array.isArray(result.data.files) && result.data.files.length) {
        const files = result.data.files;
        let completed = 0;
        for (const file of files) {
          if (controller.signal.aborted) throw new DOMException('Dibatalkan', 'AbortError');
          ui.managerStatus.textContent = `Mengirim media ${completed + 1} dari ${files.length} ke browser (izinkan unduhan ganda bila diminta)...`;
          const fileUrl = new URL(file.url, media.base).toString();
          triggerBrowserDownload(fileUrl, file.filename || `petik-foto-${completed + 1}.jpg`);
          await new Promise((resolve) => setTimeout(resolve, 1000));
          completed++;
          ui.progress.style.width = `${Math.round(completed / files.length * 100)}%`;
        }
        ui.managerStatus.textContent = `${completed} media dikirim ke unduhan browser satu per satu.`;
        if (Number(result.data.failedCount) > 0) ui.managerStatus.textContent += ` ${result.data.failedCount} media gagal; item yang berhasil tetap disimpan.`;
      } else {
        throw new Error('Server tidak mengembalikan berkas media.');
      }
      if (taskId === state.currentTask) setStatus(Number(result.data?.failedCount) > 0
        ? `Sebagian media berhasil diunduh; ${result.data.failedCount} item gagal. File yang berhasil tetap tersedia.`
        : 'Unduhan media selesai. Periksa folder Unduhan atau aplikasi File.', Number(result.data?.failedCount) > 0 ? 'error' : 'success');
    } catch (error) {
      if (taskId !== state.currentTask) return;
      setStatus(error?.name === 'AbortError' ? 'Unduhan media dibatalkan.' : (error?.message || 'Unduhan media gagal.'), 'error');
      ui.managerStatus.textContent = error?.message || 'Unduhan media gagal.';
      ui.retryDownload.hidden = true;
    } finally {
      if (taskId === state.currentTask) {
        state.busy = false; state.downloadController = null;
        renderGallery();
        ui.saveOpen.disabled = !qualityOptions().length;
        ui.cancelDownload.hidden = true;
      }
    }
  }

  function renderHistory() {
    if (!state.history.length) {
      ui.historyList.innerHTML = '<li class="dialog-help">Belum ada tautan di riwayat perangkat ini.</li>';
    } else {
      ui.historyList.innerHTML = state.history.map((item, index) => `<li><button class="history-item" type="button" data-history-index="${index}"><strong>${escapeHtml(item.title || item.service || 'Media')}</strong><span>${escapeHtml(item.service || '')} · ${escapeHtml(item.url)}</span></button></li>`).join('');
    }
  }
  function showDialog(dialog) { if (!dialog.open) dialog.showModal(); }

  ui.form.addEventListener('submit', (event) => { event.preventDefault(); takeLink(); });
  ui.url.addEventListener('input', updateDetection);
  ui.paste.addEventListener('click', async () => {
    try { const text = await navigator.clipboard.readText(); if (text) { ui.url.value = text.trim(); updateDetection(); } }
    catch { ui.url.focus(); setStatus('Clipboard tidak dapat dibaca. Tempel tautan langsung pada kolom.', 'error'); }
  });
  ui.videoTab.addEventListener('click', () => switchMode('video'));
  ui.audioTab.addEventListener('click', () => switchMode('audio'));
  ui.saveOpen.addEventListener('click', openSaveDialog);
  ui.previewToggle.addEventListener('click', () => {
    const media = state.media;
    if (!media || !media.previewOverride && !media.data?.previewUrl && !media.previewUrl && !media.items?.some((item) => item.kind === 'video')) return;
    state.previewOpen = !state.previewOpen;
    if (state.previewOpen) {
      ui.previewPanel.hidden = false;
      ui.preview.hidden = false;
      ui.preview.preload = 'metadata';
      ui.preview.load?.();
      ui.previewToggle.textContent = 'Hide Preview';
      ui.previewToggle.setAttribute('aria-expanded', 'true');
    } else {
      ui.preview.pause?.();
      ui.previewPanel.hidden = true;
      ui.preview.hidden = true;
      ui.previewToggle.textContent = 'Show Preview';
      ui.previewToggle.setAttribute('aria-expanded', 'false');
    }
  });
  ui.confirmSave.addEventListener('click', downloadSelected);
  ui.cancelDownload.addEventListener('click', () => state.downloadController?.abort());
  ui.retryDownload.addEventListener('click', () => { ui.retryDownload.hidden = true; openSaveDialog(); });
  ui.galleryGrid.addEventListener('click', (event) => {
    const trigger = event.target.closest('[data-preview-media-index]');
    if (!trigger) return;
    event.preventDefault();
    event.stopPropagation();
    openGalleryPreview(Number(trigger.dataset.previewMediaIndex));
  });
  $('gallery-preview-close').addEventListener('click', () => ui.galleryPreviewDialog.close());
  ui.galleryPreviewDialog.addEventListener('close', () => { ui.galleryPreviewContent.replaceChildren(); });
  ui.galleryGrid.addEventListener('change', (event) => {
    const checkbox = event.target.closest('[data-media-index]');
    if (!checkbox) return;
    const index = Number(checkbox.dataset.mediaIndex);
    if (checkbox.checked) state.selectedMedia.add(index); else state.selectedMedia.delete(index);
    renderGallery();
  });
  ui.galleryAll.addEventListener('click', () => {
    state.selectedMedia = new Set(galleryMediaItems().map((item, index) => Number(item.id) || index + 1));
    renderGallery();
  });
  ui.galleryNone.addEventListener('click', () => { state.selectedMedia.clear(); renderGallery(); });
  ui.galleryDownload.addEventListener('click', downloadGallerySelection);
  async function checkOneApi(label, base) {
    try {
      const response = await fetch(`${base}/health`, { headers: { 'Accept': 'application/json' }, signal: timeoutSignal(15000) });
      const data = await parseJson(response);
      if (response.ok && data?.status === 'healthy') {
        markReady(base);
        return `${label}: aktif · versi ${data.version || 'tidak diketahui'}${data.role ? ` · peran ${data.role}` : ''}`;
      }
      return `${label}: merespons tetapi tidak sehat (HTTP ${response.status}).`;
    } catch {
      return `${label}: belum merespons. Render Free mungkin sedang bangun atau koneksi sedang gagal.`;
    }
  }
  async function refreshApiHealth() {
    ui.apiHealth.textContent = 'Memeriksa server Petik...';
    const lines = await Promise.all([
      checkOneApi('Server sosmed', apiBase(API_SOCIAL)),
      checkOneApi('Server YouTube', apiBase(API_YT))
    ]);
    ui.apiHealth.textContent = lines.join('\n');
    if (state.lastApiUsed) ui.apiHealth.textContent += `\nAPI terakhir berhasil: ${state.lastApiUsed}`;
  }
  $('settings-open').addEventListener('click', () => {
    ui.customApi.value = safeStorageGet(STORAGE.api);
    showDialog(ui.settingsDialog);
    refreshApiHealth();
  });
  ui.settingsSave.addEventListener('click', () => {
    const value = ui.customApi.value.trim();
    if (value && !apiBase(value)) { ui.apiHealth.textContent = 'Alamat API harus berupa URL http atau https yang valid.'; return; }
    if (value) safeStorageSet(STORAGE.api, apiBase(value)); else { try { localStorage.removeItem(STORAGE.api); } catch { /* no-op */ } }
    ui.apiHealth.textContent = value ? 'API khusus disimpan. Akan dicoba sebelum API Petik.' : 'API khusus dikosongkan. API Petik akan dicoba pertama.';
    ui.settingsDialog.close();
  });
  $('history-open').addEventListener('click', () => { renderHistory(); showDialog(ui.historyDialog); });
  ui.historyList.addEventListener('click', (event) => {
    const button = event.target.closest('[data-history-index]'); if (!button) return;
    const item = state.history[Number(button.dataset.historyIndex)]; if (!item) return;
    ui.url.value = item.url; updateDetection(); ui.historyDialog.close(); takeLink(item.url);
  });
  ui.clearHistory.addEventListener('click', () => { state.history = []; try { localStorage.removeItem(STORAGE.history); } catch { /* no-op */ } renderHistory(); });
  document.querySelectorAll('[data-close]').forEach((button) => button.addEventListener('click', () => $(button.dataset.close)?.close()));
  ui.settingsDialog.addEventListener('close', () => { ui.apiHealth.textContent = 'Urutan: API pilihan → API Petik → Cobalt.'; });

  renderPlatforms(); renderHistory(); updateDetection();
  ui.cancelDownload.hidden = true;
  ui.retryDownload.hidden = true;
  // Surface the current backend URL in settings without probing it on every page load.
  ui.apiHealth.textContent = `Server sosmed: ${API_SOCIAL}\nServer YouTube: ${API_YT}`;
  // Bangunkan server Render di latar belakang selagi pengguna menempel tautan.
  warmUp('social');
})();
