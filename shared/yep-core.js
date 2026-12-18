/* ==========================================================================
   YEP Core Runtime — Shared Participant/Number Roll Sync, Winner History,
   Verified Music Manifest, Quality Presets, Audio SFX & Visibility Loop
   ========================================================================== */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'yep_hub_v1';

  const MUSIC_TRACKS = [
    'Music/edm-gaming-music-335408.mp3',
    'Music/level-up-energetic-gaming-rock-music-251284.mp3',
    'Music/victory-awaits-in-the-gaming-universe_astronaut-265184.mp3',
    'Music/retro-game-402454.mp3',
    'Music/gaming-game-minecraft-background-music-372242.mp3',
    'Music/gaming-game-minecraft-background-music-387000.mp3',
    'Music/SquidGame.mp3',
  ];

  const QUALITY_PRESETS = {
    low: {
      id: 'low',
      label: '⚡ Nhẹ (Low)',
      maxDpr: 1.0,
      shadowMap: 512,
      shadows: false,
      particles: 0.45,
      antialias: false,
    },
    balanced: {
      id: 'balanced',
      label: '⚖️ Cân bằng',
      maxDpr: 1.5,
      shadowMap: 1024,
      shadows: true,
      particles: 0.78,
      antialias: true,
    },
    high: {
      id: 'high',
      label: '✨ Cao (High)',
      maxDpr: 2.0,
      shadowMap: 2048,
      shadows: true,
      particles: 1.0,
      antialias: true,
    },
  };

  const DEFAULT_NAME_LIST = [
    'Nguyễn Minh Anh', 'Trần Quốc Bảo', 'Lê Thị Ngọc Châu', 'Phạm Gia Huy',
    'Hoàng Khánh Linh', 'Vũ Đức Mạnh', 'Đặng Phương Nhi', 'Bùi Tuấn Kiệt',
    'Đỗ Thanh Thảo', 'Ngô Hải Đăng', 'Dương Quỳnh Như', 'Lý Trọng Nhân',
    'Phan Bảo Trâm', 'Võ Hoàng Nam', 'Tạ Kim Ngân', 'Mai Tiến Dũng',
    'Cao Mỹ Duyên', 'Trịnh Nhật Minh', 'Hồ Cẩm Tú', 'Lưu Quang Vinh',
    'Nguyễn Gia Hân', 'Trần Đình Phong', 'Lê Thảo Vy', 'Phạm Anh Khoa',
  ];

  const DEFAULT_STATE = {
    schemaVersion: 2,
    rosterMode: 'list', // default: 'list' (Danh sách người) | 'count' (Roll theo số)
    countConfig: { start: 1, total: 50, prefix: 'Số #' },
    nameList: DEFAULT_NAME_LIST.slice(),
    autoExcludeWinners: true,
    winners: [], // { name, game, prize, timestamp }
    settings: {
      quality: 'balanced',
      muted: false,
      showFps: false,
    },
  };

  function cloneDefault() {
    return JSON.parse(JSON.stringify(DEFAULT_STATE));
  }

  function loadState() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (!raw) return cloneDefault();
      const parsed = JSON.parse(raw);
      const merged = {
        ...cloneDefault(),
        ...parsed,
        countConfig: { ...DEFAULT_STATE.countConfig, ...(parsed.countConfig || {}) },
        settings: { ...DEFAULT_STATE.settings, ...(parsed.settings || {}) },
        nameList: Array.isArray(parsed.nameList) ? parsed.nameList : DEFAULT_NAME_LIST.slice(),
        winners: Array.isArray(parsed.winners) ? parsed.winners : [],
      };
      // One-time migration from v1 default ('count') to v2 default ('list') while keeping winners/settings
      if (!parsed.schemaVersion || parsed.schemaVersion < 2) {
        merged.schemaVersion = 2;
        merged.rosterMode = 'list';
        if (!merged.nameList.length) merged.nameList = DEFAULT_NAME_LIST.slice();
        saveState(merged);
      }
      return merged;
    } catch (_) {
      return cloneDefault();
    }
  }

  function saveState(next) {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch (_) {
      // Ignore storage quota / private mode issues
    }
    return next;
  }

  function updateState(mutator) {
    const st = loadState();
    mutator(st);
    return saveState(st);
  }

  function padNumber(num, maxVal) {
    const digits = Math.max(2, String(maxVal).length);
    return String(num).padStart(digits, '0');
  }

  function generateNumberList(start, total, prefix) {
    const s = Math.max(0, Math.floor(Number(start) || 1));
    const n = Math.min(1000, Math.max(2, Math.floor(Number(total) || 30)));
    const p = prefix == null ? 'Số #' : String(prefix);
    const maxVal = s + n - 1;
    const out = [];
    for (let i = 0; i < n; i++) {
      out.push(p + padNumber(s + i, maxVal));
    }
    return out;
  }

  function parseNameLines(rawText) {
    const counts = new Map();
    const out = [];
    String(rawText || '')
      .split(/\r?\n|,|;/)
      .map((s) => s.trim())
      .filter(Boolean)
      .forEach((name) => {
        const c = (counts.get(name) || 0) + 1;
        counts.set(name, c);
        out.push(c === 1 ? name : `${name} (${c})`);
      });
    return out;
  }

  function getActivePlayers(opts) {
    const options = opts || {};
    const st = loadState();
    const raw =
      st.rosterMode === 'count'
        ? generateNumberList(st.countConfig.start, st.countConfig.total, st.countConfig.prefix)
        : (st.nameList.length > 0 ? st.nameList.slice() : DEFAULT_NAME_LIST.slice());

    const shouldExclude =
      options.includeExcluded === true ? false : Boolean(st.autoExcludeWinners);

    if (!shouldExclude || st.winners.length === 0) return raw;

    const wonSet = new Set(st.winners.map((w) => w.name));
    const filtered = raw.filter((name) => !wonSet.has(name));
    return filtered.length > 0 ? filtered : raw;
  }

  function recordWinners(names, gameTitle, prizeLabel) {
    const list = (Array.isArray(names) ? names : [names])
      .map((n) => String(n || '').trim())
      .filter(Boolean);
    if (!list.length) return [];

    const now = new Date().toISOString();
    const added = [];
    updateState((st) => {
      list.forEach((name) => {
        const entry = {
          name,
          game: gameTitle || document.title || 'YEP Game',
          prize: prizeLabel || '',
          timestamp: now,
        };
        st.winners.unshift(entry);
        added.push(entry);
      });
      if (st.winners.length > 500) st.winners.length = 500;
    });

    const summary = list.length <= 2 ? list.join(', ') : `${list[0]} +${list.length - 1} người`;
    toast(`🏆 Đã lưu kết quả: ${summary}`);
    return added;
  }

  function getQuality() {
    const st = loadState();
    return QUALITY_PRESETS[st.settings.quality] || QUALITY_PRESETS.balanced;
  }

  function setQuality(id) {
    if (!QUALITY_PRESETS[id]) return getQuality();
    updateState((st) => {
      st.settings.quality = id;
    });
    const q = QUALITY_PRESETS[id];
    global.dispatchEvent(new CustomEvent('yep:qualitychange', { detail: q }));
    toast(`Đồ họa: ${q.label}`);
    return q;
  }

  function isMuted() {
    return Boolean(loadState().settings.muted);
  }

  // Track all JS-created Audio instances so HUD Mute controls EVERY game reliably
  const trackedAudios = new Set();
  if (typeof global.Audio === 'function' && !global.Audio.__yepWrapped) {
    const NativeAudio = global.Audio;
    const WrappedAudio = function (src) {
      const a = src !== undefined ? new NativeAudio(src) : new NativeAudio();
      trackedAudios.add(a);
      a.muted = isMuted();
      return a;
    };
    WrappedAudio.prototype = NativeAudio.prototype;
    WrappedAudio.__yepWrapped = true;
    global.Audio = WrappedAudio;
  }

  function setMuted(val) {
    const muted = Boolean(val);
    updateState((st) => {
      st.settings.muted = muted;
    });
    document.querySelectorAll('audio').forEach((el) => {
      el.muted = muted;
    });
    trackedAudios.forEach((el) => {
      try { el.muted = muted; } catch (_) {}
    });
    global.dispatchEvent(new CustomEvent('yep:mutechange', { detail: { muted } }));
    return muted;
  }

  // ── Toast helper ──
  function toast(msg, durationMs) {
    if (!document.body) return;
    let wrap = document.querySelector('.yep-toast-wrap');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.className = 'yep-toast-wrap';
      document.body.appendChild(wrap);
    }
    const el = document.createElement('div');
    el.className = 'yep-toast';
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => {
      el.style.transition = 'opacity 0.25s, transform 0.25s';
      el.style.opacity = '0';
      el.style.transform = 'translateY(-8px)';
      setTimeout(() => el.remove(), 260);
    }, durationMs || 2600);
  }

  // ── Synthesized WebAudio SFX (zero external asset failures) ──
  let audioCtx = null;
  function ensureAudioCtx() {
    if (isMuted()) return null;
    if (!audioCtx) {
      const AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return null;
      audioCtx = new AC();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playSfx(type) {
    const ctx = ensureAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (type === 'tick') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(920, now);
      osc.frequency.exponentialRampToValueAtTime(320, now + 0.035);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.045);
      return;
    }

    if (type === 'peg') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const freq = 520 + Math.random() * 480;
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.25, now + 0.05);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.065);
      return;
    }

    if (type === 'pop') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.12);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.15);
      return;
    }

    if (type === 'win') {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        const t = now + idx * 0.09;
        osc.frequency.setValueAtTime(f, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.16, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.58);
      });
    }
  }

  // ── BGM Helper using verified Music/ tracks ──
  function createBgmPlayer(preferredTrackIndex) {
    let audio = null;
    let idx =
      typeof preferredTrackIndex === 'number'
        ? ((preferredTrackIndex % MUSIC_TRACKS.length) + MUSIC_TRACKS.length) % MUSIC_TRACKS.length
        : Math.floor(Math.random() * MUSIC_TRACKS.length);

    function start() {
      if (!audio) {
        audio = new Audio(MUSIC_TRACKS[idx]);
        audio.loop = true;
        audio.volume = 0.65;
      }
      audio.muted = isMuted();
      if (!audio.muted) {
        audio.play().catch(() => {});
      }
    }

    function stop() {
      if (audio) {
        audio.pause();
        audio.currentTime = 0;
      }
    }

    function nextTrack() {
      idx = (idx + 1) % MUSIC_TRACKS.length;
      const wasPlaying = audio && !audio.paused;
      if (audio) {
        audio.src = MUSIC_TRACKS[idx];
        audio.muted = isMuted();
        if (wasPlaying && !audio.muted) audio.play().catch(() => {});
      }
      return MUSIC_TRACKS[idx];
    }

    global.addEventListener('yep:mutechange', (e) => {
      if (!audio) return;
      audio.muted = e.detail.muted;
      if (audio.muted) audio.pause();
    });

    document.addEventListener('visibilitychange', () => {
      if (!audio) return;
      if (document.hidden) {
        audio.pause();
      } else if (!isMuted() && audio.currentTime > 0) {
        audio.play().catch(() => {});
      }
    });

    return { start, stop, nextTrack };
  }

  // ── Visibility-aware Safe Animation Loop & FPS Tracker ──
  let fpsListeners = [];
  let fpsFrames = 0;
  let fpsLastTs = performance.now();

  function tickFpsSample() {
    fpsFrames++;
    const now = performance.now();
    if (now - fpsLastTs >= 500) {
      const fps = Math.round((fpsFrames * 1000) / (now - fpsLastTs));
      fpsFrames = 0;
      fpsLastTs = now;
      fpsListeners.forEach((fn) => fn(fps));
    }
  }

  function createSafeLoop(stepFn) {
    let rafId = 0;
    let running = false;
    let lastTs = 0;

    function frame(ts) {
      if (!running) return;
      rafId = global.requestAnimationFrame(frame);
      if (document.hidden) {
        lastTs = ts;
        return;
      }
      if (!lastTs) lastTs = ts;
      const dt = Math.min((ts - lastTs) / 1000, 0.05);
      lastTs = ts;
      tickFpsSample();
      stepFn(dt, ts / 1000);
    }

    return {
      start() {
        if (running) return;
        running = true;
        lastTs = 0;
        rafId = global.requestAnimationFrame(frame);
      },
      stop() {
        running = false;
        if (rafId) global.cancelAnimationFrame(rafId);
        rafId = 0;
      },
      isRunning() {
        return running;
      },
    };
  }

  // ── Floating Stage HUD ──
  function mountStageHud(opts) {
    const options = opts || {};
    if (document.querySelector('.yep-hud')) return;

    const st = loadState();
    const pos = options.position || 'bottom-left';
    const hud = document.createElement('div');
    hud.className = `yep-hud pos-${pos}`;

    const homeLink = document.createElement('a');
    homeLink.className = 'yep-hud-btn';
    homeLink.href = options.backHref || 'index.html';
    homeLink.innerHTML = '🏠 Hub';
    hud.appendChild(homeLink);

    const muteBtn = document.createElement('button');
    muteBtn.type = 'button';
    muteBtn.className = 'yep-hud-btn' + (st.settings.muted ? '' : ' active');
    muteBtn.textContent = st.settings.muted ? '🔇 Tắt âm' : '🔊 Âm thanh';
    muteBtn.addEventListener('click', () => {
      const nextMuted = !isMuted();
      setMuted(nextMuted);
      muteBtn.textContent = nextMuted ? '🔇 Tắt âm' : '🔊 Âm thanh';
      muteBtn.classList.toggle('active', !nextMuted);
      if (typeof options.onMuteChange === 'function') options.onMuteChange(nextMuted);
    });
    hud.appendChild(muteBtn);

    if (options.showQuality !== false) {
      const qSel = document.createElement('select');
      qSel.className = 'yep-hud-select';
      qSel.title = 'Chất lượng đồ họa';
      Object.values(QUALITY_PRESETS).forEach((q) => {
        const opt = document.createElement('option');
        opt.value = q.id;
        opt.textContent = q.label;
        if (q.id === st.settings.quality) opt.selected = true;
        qSel.appendChild(opt);
      });
      qSel.addEventListener('change', () => {
        const q = setQuality(qSel.value);
        if (typeof options.onQualityChange === 'function') options.onQualityChange(q);
      });
      hud.appendChild(qSel);
    }

    const fsBtn = document.createElement('button');
    fsBtn.type = 'button';
    fsBtn.className = 'yep-hud-btn';
    fsBtn.textContent = '⛶ Toàn màn';
    fsBtn.addEventListener('click', () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    });
    hud.appendChild(fsBtn);

    const fpsPill = document.createElement('span');
    fpsPill.className = 'yep-fps-pill';
    fpsPill.textContent = '-- FPS';
    fpsPill.style.display = st.settings.showFps ? 'inline-block' : 'none';
    hud.appendChild(fpsPill);

    const fpsBtn = document.createElement('button');
    fpsBtn.type = 'button';
    fpsBtn.className = 'yep-hud-btn' + (st.settings.showFps ? ' active' : '');
    fpsBtn.textContent = '📊';
    fpsBtn.title = 'Hiện/ẩn FPS';
    fpsBtn.addEventListener('click', () => {
      const show = fpsPill.style.display === 'none';
      fpsPill.style.display = show ? 'inline-block' : 'none';
      fpsBtn.classList.toggle('active', show);
      updateState((s) => {
        s.settings.showFps = show;
      });
    });
    hud.appendChild(fpsBtn);

    // Passive FPS monitor if game has its own rAF loop
    let passiveRaf = 0;
    let pFrames = 0;
    let pLast = performance.now();
    function passiveTick() {
      passiveRaf = global.requestAnimationFrame(passiveTick);
      if (document.hidden || fpsPill.style.display === 'none') {
        pLast = performance.now();
        pFrames = 0;
        return;
      }
      pFrames++;
      const now = performance.now();
      if (now - pLast >= 500) {
        const fps = Math.round((pFrames * 1000) / (now - pLast));
        pFrames = 0;
        pLast = now;
        fpsPill.textContent = `${fps} FPS`;
        fpsPill.classList.remove('warn', 'low');
        if (fps < 30) fpsPill.classList.add('low');
        else if (fps < 50) fpsPill.classList.add('warn');
      }
    }
    passiveRaf = global.requestAnimationFrame(passiveTick);

    document.body.appendChild(hud);
    return hud;
  }

  // ── Non-destructive Setup Textarea Binder for Existing YEP Games ──
  function bindSetupTextarea(selectorOrEl, opts) {
    const options = opts || {};
    const ta =
      typeof selectorOrEl === 'string'
        ? document.querySelector(selectorOrEl)
        : selectorOrEl;
    if (!ta || ta.dataset.yepBound === '1') return null;
    ta.dataset.yepBound = '1';

    const st = loadState();
    const bar = document.createElement('div');
    bar.className = 'yep-roster-bar';

    const headerRow = document.createElement('div');
    headerRow.className = 'yep-roster-row';
    const title = document.createElement('span');
    title.className = 'yep-roster-title';
    title.innerHTML = '🎉 YEP Roll Nhanh <span class="yep-roster-badge" data-yep-count>0 người</span>';
    headerRow.appendChild(title);

    const syncBtn = document.createElement('button');
    syncBtn.type = 'button';
    syncBtn.className = 'yep-roster-chip primary';
    syncBtn.textContent = '🔄 Lấy từ Hub';
    headerRow.appendChild(syncBtn);

    const row2 = document.createElement('div');
    row2.className = 'yep-roster-row';

    const countInput = document.createElement('input');
    countInput.type = 'number';
    countInput.min = '2';
    countInput.max = '1000';
    countInput.value = String(st.countConfig.total || 30);
    countInput.className = 'yep-roster-input';
    countInput.title = 'Tổng số người';

    const prefixInput = document.createElement('input');
    prefixInput.type = 'text';
    prefixInput.value = st.countConfig.prefix ?? 'Số #';
    prefixInput.className = 'yep-roster-input yep-roster-prefix';
    prefixInput.placeholder = 'Tiền tố';
    prefixInput.title = 'Tiền tố số báo danh';

    const genBtn = document.createElement('button');
    genBtn.type = 'button';
    genBtn.className = 'yep-roster-chip';
    genBtn.textContent = '🎲 Tạo số';

    row2.appendChild(document.createTextNode('Số người:'));
    row2.appendChild(countInput);
    row2.appendChild(prefixInput);
    row2.appendChild(genBtn);

    [30, 50, 100, 300].forEach((n) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'yep-roster-chip';
      chip.textContent = `${n}`;
      chip.addEventListener('click', () => {
        countInput.value = String(n);
        applyNumbers(n, prefixInput.value);
      });
      row2.appendChild(chip);
    });

    bar.appendChild(headerRow);
    bar.appendChild(row2);
    ta.parentNode.insertBefore(bar, ta);

    const badgeEl = bar.querySelector('[data-yep-count]');

    function updateBadge() {
      const count = parseNameLines(ta.value).length;
      if (badgeEl) badgeEl.textContent = `${count} người`;
    }

    function applyList(list) {
      ta.value = list.join('\n');
      ta.dispatchEvent(new Event('input', { bubbles: true }));
      ta.dispatchEvent(new Event('change', { bubbles: true }));
      updateBadge();
    }

    function applyNumbers(total, prefix) {
      const list = generateNumberList(1, total, prefix);
      updateState((s) => {
        s.rosterMode = 'count';
        s.countConfig = { start: 1, total: Number(total) || 30, prefix: String(prefix) };
      });
      applyList(list);
      toast(`🎲 Đã tạo ${list.length} số người chơi`);
    }

    genBtn.addEventListener('click', () => applyNumbers(countInput.value, prefixInput.value));
    syncBtn.addEventListener('click', () => {
      const active = getActivePlayers();
      applyList(active);
      toast(`🔄 Đã đồng bộ ${active.length} người từ Hub`);
    });

    ta.addEventListener('input', updateBadge);

    // Auto-populate from Hub if user configured roster OR if textarea is currently empty
    const hasSavedHub = Boolean(global.localStorage.getItem(STORAGE_KEY));
    const isEmpty = parseNameLines(ta.value).length < 2;
    if (options.autoFill !== false && (hasSavedHub || isEmpty)) {
      const active = getActivePlayers();
      if (active.length >= 2) {
        applyList(active);
      } else {
        updateBadge();
      }
    } else {
      updateBadge();
    }

    return { bar, applyList, applyNumbers, updateBadge };
  }

  // Export global API
  global.YEP = {
    STORAGE_KEY,
    MUSIC_TRACKS,
    QUALITY_PRESETS,
    loadState,
    saveState,
    updateState,
    generateNumberList,
    parseNameLines,
    getActivePlayers,
    recordWinners,
    getQuality,
    setQuality,
    isMuted,
    setMuted,
    toast,
    playSfx,
    createBgmPlayer,
    createSafeLoop,
    mountStageHud,
    bindSetupTextarea,
  };
})(window);
