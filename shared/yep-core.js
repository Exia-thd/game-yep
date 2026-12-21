/* ==========================================================================
   YEP Core Runtime — Shared Participant/Number Roll Sync, Winner History,
   Verified Music Manifest, Quality Presets, Audio SFX & Visibility Loop
   ========================================================================== */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'yep_hub_v1';
  const WIN_NAME_PREFIX = 'YEP_STATE_V2:';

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
    listCleared: false,
    excludedNames: [], // explicitly excluded numbers/names (especially for 'count' mode)
    autoExcludeWinners: true,
    winners: [], // { name, game, prize, timestamp, excluded }
    settings: {
      quality: 'balanced',
      muted: false,
      showFps: false,
    },
    gameTimes: {},
    _savedAt: 0,
  };

  function cloneDefault() {
    return JSON.parse(JSON.stringify(DEFAULT_STATE));
  }

  function readWindowNameState() {
    try {
      if (typeof global.name === 'string' && global.name.startsWith(WIN_NAME_PREFIX)) {
        return JSON.parse(global.name.slice(WIN_NAME_PREFIX.length));
      }
    } catch (_) {}
    return null;
  }

  function loadState() {
    try {
      let lsParsed = null;
      try {
        const raw = global.localStorage.getItem(STORAGE_KEY);
        if (raw) lsParsed = JSON.parse(raw);
      } catch (_) {}

      const wnParsed = readWindowNameState();
      const isFileProto = global.location && global.location.protocol === 'file:';
      let parsed = lsParsed;
      if (isFileProto) {
        if (wnParsed && (!lsParsed || (wnParsed._savedAt || 0) >= (lsParsed._savedAt || 0))) {
          parsed = wnParsed;
        }
      } else if (!parsed && wnParsed) {
        parsed = wnParsed;
      }

      if (!parsed) return cloneDefault();

      const merged = {
        ...cloneDefault(),
        ...parsed,
        countConfig: { ...DEFAULT_STATE.countConfig, ...(parsed.countConfig || {}) },
        settings: { ...DEFAULT_STATE.settings, ...(parsed.settings || {}) },
        gameTimes: parsed.gameTimes && typeof parsed.gameTimes === 'object' ? { ...parsed.gameTimes } : {},
        nameList: Array.isArray(parsed.nameList) ? parsed.nameList : DEFAULT_NAME_LIST.slice(),
        listCleared: Boolean(parsed.listCleared),
        excludedNames: Array.isArray(parsed.excludedNames) ? parsed.excludedNames : [],
        winners: Array.isArray(parsed.winners) ? parsed.winners : [],
      };
      // One-time migration from v1 default ('count') to v2 default ('list') while keeping winners/settings
      if (!parsed.schemaVersion || parsed.schemaVersion < 2) {
        merged.schemaVersion = 2;
        merged.rosterMode = 'list';
        if (!merged.nameList.length && !merged.listCleared) merged.nameList = DEFAULT_NAME_LIST.slice();
        saveState(merged);
      }
      return merged;
    } catch (_) {
      return cloneDefault();
    }
  }

  function saveState(next) {
    try {
      if (next && typeof next === 'object') next._savedAt = Date.now();
      const json = JSON.stringify(next);
      try {
        global.localStorage.setItem(STORAGE_KEY, json);
      } catch (_) {
        // Ignore storage quota / private mode issues
      }
      if (json.length < 250000) {
        try { global.name = WIN_NAME_PREFIX + json; } catch (_) {}
      }
    } catch (_) {}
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
    if (st.rosterMode === 'count') {
      const raw = generateNumberList(st.countConfig.start, st.countConfig.total, st.countConfig.prefix);
      if (options.includeExcluded === true) return raw;
      const excludedSet = new Set(Array.isArray(st.excludedNames) ? st.excludedNames : []);
      if (excludedSet.size === 0) return raw;
      const filtered = raw.filter((name) => !excludedSet.has(name));
      return filtered.length > 0 ? filtered : raw;
    }

    // List mode: st.nameList is the single source of truth!
    // Confirmed removals already delete directly from st.nameList, and Undo restores directly to st.nameList.
    // Never ghost-filter freshly pasted names using old st.winners history!
    if (st.nameList.length > 0) return st.nameList.slice();
    if (st.listCleared) return [];
    return DEFAULT_NAME_LIST.slice();
  }

  function recordWinners(names, gameTitle, prizeLabel, opts) {
    const options = opts || {};
    const list = (Array.isArray(names) ? names : [names])
      .map((n) => String(n || '').trim())
      .filter(Boolean);
    if (!list.length) return [];

    const excludedFlag = options.excluded !== undefined ? Boolean(options.excluded) : true;
    const now = new Date().toISOString();
    const added = [];
    updateState((st) => {
      list.forEach((name) => {
        const entry = {
          name,
          game: gameTitle || document.title || 'YEP Game',
          prize: prizeLabel || '',
          timestamp: now,
          excluded: excludedFlag,
        };
        st.winners.unshift(entry);
        added.push(entry);
      });
      if (st.winners.length > 500) st.winners.length = 500;
    });

    if (!options.silent) {
      const summary = list.length <= 2 ? list.join(', ') : `${list[0]} +${list.length - 1} người`;
      toast(`🏆 Đã lưu kết quả: ${summary}`);
    }
    return added;
  }

  function commitRoundResult(opts) {
    const o = opts || {};
    const allNames = (Array.isArray(o.names) ? o.names : [o.names])
      .map((n) => String(n || '').trim())
      .filter(Boolean);
    const removeList = (Array.isArray(o.removeNames) ? o.removeNames : [])
      .map((n) => String(n || '').trim())
      .filter(Boolean);
    const removeSet = new Set(removeList);
    const now = new Date().toISOString();
    let actuallyRemoved = 0;

    updateState((st) => {
      if (removeSet.size > 0) {
        if (st.rosterMode === 'list') {
          const before = st.nameList.length;
          st.nameList = st.nameList.filter((n) => !removeSet.has(n));
          actuallyRemoved = before - st.nameList.length;
          if (st.nameList.length === 0) st.listCleared = true;
        }
        if (!Array.isArray(st.excludedNames)) st.excludedNames = [];
        const exSet = new Set(st.excludedNames);
        removeSet.forEach((n) => {
          if (st.rosterMode === 'count' && !exSet.has(n)) {
            exSet.add(n);
            actuallyRemoved++;
          }
        });
        st.excludedNames = Array.from(exSet);
      }

      if (o.saveHistory !== false) {
        allNames.forEach((name) => {
          st.winners.unshift({
            name,
            game: o.game || document.title || 'YEP Game',
            prize: o.prize || '',
            timestamp: now,
            excluded: removeSet.has(name),
          });
        });
        if (st.winners.length > 500) st.winners.length = 500;
      }
    });

    const activePlayers = getActivePlayers();
    const detail = {
      names: allNames,
      removedNames: Array.from(removeSet),
      removedCount: removeSet.size,
      actuallyRemoved,
      remainingCount: activePlayers.length,
      activePlayers,
    };
    global.dispatchEvent(new CustomEvent('yep:rosterchange', { detail }));
    return detail;
  }

  function restorePlayer(name, winnerIndex) {
    const clean = String(name || '').trim();
    updateState((st) => {
      let targetName = clean;
      if (typeof winnerIndex === 'number' && winnerIndex >= 0 && winnerIndex < st.winners.length) {
        const entry = st.winners[winnerIndex];
        if (!targetName && entry) targetName = entry.name;
        st.winners.splice(winnerIndex, 1);
      }
      if (targetName) {
        if (Array.isArray(st.excludedNames)) {
          st.excludedNames = st.excludedNames.filter((n) => n !== targetName);
        }
        if (st.rosterMode === 'list' && !st.nameList.includes(targetName)) {
          st.nameList.push(targetName);
          st.listCleared = false;
        }
      }
    });
    const activePlayers = getActivePlayers();
    global.dispatchEvent(new CustomEvent('yep:rosterchange', { detail: { activePlayers } }));
    return activePlayers;
  }

  function clearWinners(opts) {
    const restoreExcluded = Boolean(opts && opts.restoreExcluded);
    updateState((st) => {
      if (restoreExcluded) {
        const toRestore = [];
        st.winners.forEach((w) => {
          if (w && w.name && w.excluded !== false) toRestore.push(w.name);
        });
        if (Array.isArray(st.excludedNames)) {
          st.excludedNames.forEach((n) => toRestore.push(n));
          st.excludedNames = [];
        }
        if (st.rosterMode === 'list') {
          const existing = new Set(st.nameList);
          toRestore.forEach((n) => {
            if (!existing.has(n)) {
              existing.add(n);
              st.nameList.push(n);
            }
          });
        }
      }
      st.winners = [];
    });
    const activePlayers = getActivePlayers();
    global.dispatchEvent(new CustomEvent('yep:rosterchange', { detail: { activePlayers } }));
    return activePlayers;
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

  // ── Safety Guard State (Pending Result / Active Round / Hub Return) ──
  let _pendingResult = false;
  let _roundActive = false;
  let _bypassUnload = false;
  let _activeResultModal = null;

  function setPendingResult(val) {
    _pendingResult = Boolean(val);
  }

  function setRoundActive(val) {
    _roundActive = Boolean(val);
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // ── Unified Minimalist Dark Obsidian Confirmation Modal (Promise-based) ──
  function confirmDialog(opts) {
    const o = opts || {};
    return new Promise((resolve) => {
      if (!document.body) {
        resolve(global.confirm(o.message || o.title || 'Xác nhận?'));
        return;
      }

      const overlay = document.createElement('div');
      overlay.className = 'yep-overlay yep-confirm-layer';
      overlay.setAttribute('role', 'dialog');
      overlay.setAttribute('aria-modal', 'true');

      const items = Array.isArray(o.items) ? o.items : [];
      const itemsHtml = items.length
        ? `<div style="font-size:12.5px;font-weight:800;color:#cbd5e1;">${escapeHtml(o.itemsLabel || `Danh sách áp dụng (${items.length} người):`)}</div>
           <div class="yep-confirm-items">${items
             .map((n, idx) => `<div class="yep-confirm-item">${idx + 1}. ${escapeHtml(n)}</div>`)
             .join('')}</div>`
        : '';

      const warningHtml = o.warning
        ? `<div class="yep-callout ${o.danger ? 'danger' : 'warn'}">${escapeHtml(o.warning)}</div>`
        : '';

      const extraHtml = o.extraBtn
        ? `<button type="button" class="yep-btn ${o.extraBtn.kind || ''}" data-yep-extra>${escapeHtml(o.extraBtn.text)}</button>`
        : '';

      overlay.innerHTML = `
        <div class="yep-modal yep-confirm-modal">
          <div class="yep-modal-head">
            <div>
              <h3 class="yep-modal-title">${escapeHtml(o.title || 'Xác nhận thao tác')}</h3>
              ${o.subtitle ? `<p class="yep-modal-sub">${escapeHtml(o.subtitle)}</p>` : ''}
            </div>
            <button type="button" class="yep-icon-close" data-yep-cancel aria-label="Đóng">✕</button>
          </div>
          <div class="yep-modal-body">
            ${o.message ? `<p class="yep-confirm-msg">${escapeHtml(o.message)}</p>` : ''}
            ${itemsHtml}
            ${warningHtml}
          </div>
          <div class="yep-modal-foot">
            <button type="button" class="yep-btn" data-yep-cancel>${escapeHtml(o.cancelText || 'Hủy')}</button>
            ${extraHtml}
            <button type="button" class="yep-btn ${o.danger ? 'danger' : 'primary'}" data-yep-ok>${escapeHtml(o.confirmText || 'Xác nhận')}</button>
          </div>
        </div>
      `;

      let done = false;
      function finish(val) {
        if (done) return;
        done = true;
        document.removeEventListener('keydown', onKey);
        overlay.remove();
        resolve(val);
      }

      function onKey(e) {
        if (e.key === 'Escape') {
          e.preventDefault();
          finish(false);
        }
      }

      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) finish(false);
      });
      overlay.querySelectorAll('[data-yep-cancel]').forEach((b) =>
        b.addEventListener('click', () => finish(false))
      );
      const okBtn = overlay.querySelector('[data-yep-ok]');
      if (okBtn) okBtn.addEventListener('click', () => finish(true));
      const exBtn = overlay.querySelector('[data-yep-extra]');
      if (exBtn && o.extraBtn) exBtn.addEventListener('click', () => finish(o.extraBtn.value || 'extra'));

      document.addEventListener('keydown', onKey);
      document.body.appendChild(overlay);
      if (okBtn) okBtn.focus();
    });
  }

  // ── Hub Return Confirmation Guard (Used by HUD + All In-Game Hub Links) ──
  async function confirmReturnHub(targetHref) {
    const href = targetHref || 'index.html';
    const warning = _pendingResult
      ? '⚠️ Kết quả vòng vừa rồi CHƯA được lưu hoặc xóa khỏi danh sách tổng!'
      : _roundActive
        ? '⚠️ Vòng chơi hiện tại đang diễn ra và sẽ bị hủy nếu bạn thoát.'
        : '';

    const ok = await confirmDialog({
      title: '🏠 Quay lại Hub tổng?',
      message: 'Bạn có chắc muốn thoát khỏi trò chơi hiện tại để quay về trang Hub tổng không?',
      warning,
      confirmText: '🏠 Xác nhận về Hub',
      cancelText: 'Ở lại game',
      danger: Boolean(_pendingResult),
    });

    if (ok === true) {
      _bypassUnload = true;
      _pendingResult = false;
      _roundActive = false;
      global.location.href = href;
    }
    return ok === true;
  }

  // Global delegated guard for any <a href="index.html"> or [data-yep-hub] on non-Hub pages
  function isHubPage() {
    const path = (global.location && global.location.pathname) || '';
    return /(^|\/)(index\.html)?$/.test(path);
  }

  if (typeof document !== 'undefined' && !isHubPage()) {
    document.addEventListener(
      'click',
      (e) => {
        const anchor = e.target && e.target.closest ? e.target.closest('a[href], [data-yep-hub]') : null;
        if (!anchor) return;
        const rawHref = anchor.getAttribute('href') || anchor.getAttribute('data-yep-hub') || '';
        if (/^(\.\/)?index\.html([?#].*)?$/i.test(rawHref.trim())) {
          e.preventDefault();
          e.stopPropagation();
          confirmReturnHub(rawHref.trim());
        }
      },
      true
    );

    global.addEventListener('beforeunload', (e) => {
      if (!_bypassUnload && (_pendingResult || _roundActive)) {
        e.preventDefault();
        e.returnValue = '';
      }
    });
  }

  // ── Unified End-Game Result & Master-Roster Removal Review Modal ──
  function showResultModal(opts) {
    const o = opts || {};
    const names = (Array.isArray(o.names) ? o.names : [o.names])
      .map((n) => String(n || '').trim())
      .filter(Boolean);
    if (!names.length || !document.body) return null;

    if (_activeResultModal) {
      try { _activeResultModal.remove(); } catch (_) {}
      _activeResultModal = null;
    }

    const st = loadState();
    const isElim = Boolean(o.isElimination);
    const masterListNow = getActivePlayers();
    const masterSetNow = new Set(masterListNow);

    let mode =
      o.defaultAction === 'keep' || o.defaultAction === 'remove'
        ? o.defaultAction
        : isElim || st.autoExcludeWinners
          ? 'remove'
          : 'keep';

    const checked = names.map(() => true);
    let committed = false;
    let commitSummary = '';
    setPendingResult(true);
    setRoundActive(false);

    const taEl =
      typeof o.textarea === 'string'
        ? document.querySelector(o.textarea)
        : o.textarea || null;

    const overlay = document.createElement('div');
    overlay.className = 'yep-overlay yep-result-layer';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    _activeResultModal = overlay;

    const heroTitle =
      o.title ||
      (isElim
        ? `🔥 KẾT QUẢ LOẠI NGƯỜI (${names.length})`
        : names.length === 1
          ? '🏆 CHÚC MỪNG NGƯỜI CHIẾN THẮNG'
          : `🏆 DANH SÁCH TRÚNG GIẢI (${names.length} NGƯỜI)`);

    const subText = [o.game || document.title, o.prize || ''].filter(Boolean).join(' · ');

    const heroContent =
      names.length === 1
        ? `<div class="yep-winner-hero-single">${escapeHtml(names[0])}</div>`
        : `<div class="yep-winner-pills">${names
            .map((n, i) => `<span class="yep-winner-pill">#${i + 1} · ${escapeHtml(n)}</span>`)
            .join('')}</div>`;

    overlay.innerHTML = `
      <div class="yep-modal">
        <div class="yep-modal-head">
          <div>
            <h3 class="yep-modal-title">${escapeHtml(heroTitle)}</h3>
            ${subText ? `<p class="yep-modal-sub">${escapeHtml(subText)}</p>` : ''}
          </div>
          <button type="button" class="yep-icon-close" data-res-close aria-label="Đóng">✕</button>
        </div>

        <div class="yep-modal-body">
          <div class="yep-winner-hero ${isElim ? 'elim' : ''}">
            <div class="yep-winner-hero-kicker">${
              isElim
                ? '🔥 ĐƯỢC CHỌN / BỊ LOẠI TRONG VÒNG NÀY'
                : names.length === 1
                  ? '🎉 NGƯỜI MAY MẮN NHẤT VÒNG NÀY'
                  : `🎉 ${names.length} NGƯỜI MAY MẮN NHẤT VÒNG NÀY`
            }</div>
            ${heroContent}
          </div>

          <div data-res-controls>
            <div class="yep-mode-grid">
              <button type="button" class="yep-mode-card" data-res-mode="remove">
                <strong>🗑️ Loại &amp; xóa khỏi danh sách tổng</strong>
                <span>Xem lại từng người rồi xác nhận xóa khỏi danh sách dùng chung (Hub &amp; mọi game).</span>
              </button>
              <button type="button" class="yep-mode-card" data-res-mode="keep">
                <strong>✅ Giữ trong danh sách tổng (Không loại)</strong>
                <span>Lưu lịch sử kết quả nhưng giữ nguyên tên trong danh sách để chơi tiếp.</span>
              </button>
            </div>
          </div>

          <div class="yep-review-box" data-res-review>
            <div class="yep-review-head">
              <span>📋 Review danh sách sẽ xóa khỏi danh sách tổng</span>
              ${
                names.length > 1
                  ? `<div class="yep-review-actions">
                       <button type="button" class="yep-mini-btn" data-res-all>Chọn tất cả</button>
                       <button type="button" class="yep-mini-btn" data-res-none>Bỏ chọn</button>
                     </div>`
                  : ''
              }
            </div>
            <div class="yep-review-list" data-res-list></div>
            <div class="yep-review-foot">
              <span data-res-stat></span>
              <span data-res-remain></span>
            </div>
          </div>

          <div class="yep-callout ok" data-res-done style="display:none;"></div>
        </div>

        <div class="yep-modal-foot" data-res-foot></div>
      </div>
    `;

    const modeBtns = overlay.querySelectorAll('[data-res-mode]');
    const controlsEl = overlay.querySelector('[data-res-controls]');
    const reviewBox = overlay.querySelector('[data-res-review]');
    const listEl = overlay.querySelector('[data-res-list]');
    const statEl = overlay.querySelector('[data-res-stat]');
    const remainEl = overlay.querySelector('[data-res-remain]');
    const doneEl = overlay.querySelector('[data-res-done]');
    const footEl = overlay.querySelector('[data-res-foot]');

    function getSelectedNames() {
      if (mode !== 'remove') return [];
      const out = [];
      names.forEach((n, idx) => {
        if (checked[idx]) out.push(n);
      });
      return out;
    }

    function syncGameRosterAfterCommit(activePlayers, removedNames) {
      const removedSet = new Set(removedNames || []);
      if (taEl) {
        if (removedSet.size > 0) {
          const currentLocal = parseNameLines(taEl.value);
          const masterNow = getActivePlayers();
          // If local textarea had custom entries not in master, filter locally too; otherwise use synced master list
          const nextList =
            currentLocal.length > 0 && currentLocal.some((n) => !masterSetNow.has(n))
              ? currentLocal.filter((n) => !removedSet.has(n))
              : masterNow;
          taEl.value = nextList.join('\n');
          taEl.dataset.yepLocalEdited = '0';
          taEl.dispatchEvent(new Event('input', { bubbles: true }));
          taEl.dispatchEvent(new Event('change', { bubbles: true }));
          taEl.dispatchEvent(new CustomEvent('yep:rostersync', { bubbles: true, detail: { players: nextList } }));
        }
      }
      if (typeof o.onSyncRoster === 'function') {
        try {
          o.onSyncRoster(activePlayers, removedNames);
        } catch (_) {}
      }
    }

    function render() {
      modeBtns.forEach((b) => {
        b.classList.remove('active-remove', 'active-keep');
        if (b.dataset.resMode === 'remove' && mode === 'remove') b.classList.add('active-remove');
        if (b.dataset.resMode === 'keep' && mode === 'keep') b.classList.add('active-keep');
      });

      if (committed) {
        controlsEl.style.display = 'none';
        reviewBox.style.display = 'none';
        doneEl.style.display = 'block';
        doneEl.textContent = commitSummary;
      } else {
        controlsEl.style.display = 'block';
        doneEl.style.display = 'none';
        reviewBox.style.display = mode === 'remove' ? 'block' : 'none';

        if (mode === 'remove') {
          listEl.innerHTML = names
            .map((n, i) => {
              const isInMaster = masterSetNow.has(n);
              const isChk = checked[i];
              return `
                <label class="yep-review-row">
                  <input type="checkbox" data-res-chk="${i}" ${isChk ? 'checked' : ''} />
                  <span class="yep-review-name">#${i + 1}. ${escapeHtml(n)}${
                    isInMaster ? '' : ' <small style="color:rgba(203,213,225,0.55);font-weight:600;">(cục bộ)</small>'
                  }</span>
                  <span class="yep-review-tag ${isChk ? 'del' : 'keep'}">${
                    isChk ? '🗑️ Sẽ xóa' : '✅ Giữ lại'
                  }</span>
                </label>
              `;
            })
            .join('');

          listEl.querySelectorAll('[data-res-chk]').forEach((chk) => {
            chk.addEventListener('change', () => {
              checked[Number(chk.dataset.resChk)] = chk.checked;
              render();
            });
          });

          const sel = getSelectedNames();
          const selInMaster = sel.filter((n) => masterSetNow.has(n)).length;
          const remainAfter = Math.max(0, masterListNow.length - selInMaster);
          statEl.textContent = `Đã chọn xóa: ${sel.length} / ${names.length} người`;
          remainEl.textContent = `Còn lại ở Hub: ${remainAfter} / ${masterListNow.length} người`;
        }
      }

      // Render Footer Buttons
      const copyHtml =
        o.showCopy !== false
          ? `<button type="button" class="yep-btn push-left" data-res-copy>📋 Copy kết quả</button>`
          : '';

      if (committed) {
        footEl.innerHTML = `
          ${copyHtml}
          <button type="button" class="yep-btn" data-res-hub>🏠 Về Hub</button>
          <button type="button" class="yep-btn" data-res-close>Đóng</button>
          ${
            typeof o.onReplay === 'function'
              ? `<button type="button" class="yep-btn primary" data-res-replay>${escapeHtml(o.replayLabel || '🔄 Chơi vòng tiếp theo')}</button>`
              : ''
          }
        `;
      } else {
        const sel = getSelectedNames();
        const actionBtn =
          mode === 'remove' && sel.length > 0
            ? `<button type="button" class="yep-btn danger" data-res-apply>🗑️ Xác nhận &amp; Xóa (${sel.length} người)</button>`
            : `<button type="button" class="yep-btn emerald" data-res-apply>💾 Lưu kết quả &amp; Giữ danh sách</button>`;

        footEl.innerHTML = `
          ${copyHtml}
          <button type="button" class="yep-btn" data-res-close>Đóng</button>
          ${actionBtn}
        `;
      }

      const copyBtn = footEl.querySelector('[data-res-copy]');
      if (copyBtn) {
        copyBtn.addEventListener('click', () => {
          const text = names.map((n, i) => `${i + 1}. ${n}`).join('\n');
          global.navigator?.clipboard?.writeText(text).then(() => {
            toast(`📋 Đã copy ${names.length} tên vào bộ nhớ tạm`);
          });
        });
      }

      const hubBtn = footEl.querySelector('[data-res-hub]');
      if (hubBtn) {
        hubBtn.addEventListener('click', () => confirmReturnHub('index.html'));
      }

      const replayBtn = footEl.querySelector('[data-res-replay]');
      if (replayBtn) {
        replayBtn.addEventListener('click', () => {
          closeNow();
          if (typeof o.onReplay === 'function') o.onReplay();
        });
      }

      const applyBtn = footEl.querySelector('[data-res-apply]');
      if (applyBtn) {
        applyBtn.addEventListener('click', handleApply);
      }

      footEl.querySelectorAll('[data-res-close]').forEach((b) =>
        b.addEventListener('click', handleTryClose)
      );
    }

    async function handleApply() {
      const sel = getSelectedNames();
      if (mode === 'remove' && sel.length > 0) {
        const selInMaster = sel.filter((n) => masterSetNow.has(n)).length;
        const remainAfter = Math.max(0, masterListNow.length - selInMaster);
        const warning =
          remainAfter < 2
            ? `⚠️ Lưu ý: Sau khi xóa, danh sách tổng chỉ còn ${remainAfter} người (dưới 2 người). Bạn có thể khôi phục lại từ mục "🏆 Đã trúng → Hoàn tác" ở Hub.`
            : `Danh sách tổng sẽ còn ${remainAfter} người sẵn sàng cho các vòng tiếp theo (có thể Hoàn tác ở Hub nếu cần).`;

        const ok = await confirmDialog({
          title: '🗑️ Xác nhận xóa khỏi danh sách tổng?',
          subtitle: `${o.game || 'YEP Game'}${o.prize ? ' · ' + o.prize : ''}`,
          message: `Bạn có chắc muốn XÓA ${sel.length} người sau khỏi danh sách tổng không?`,
          itemsLabel: `Danh sách sẽ bị xóa (${sel.length} người):`,
          items: sel,
          warning,
          confirmText: `✅ Xác nhận xóa (${sel.length} người)`,
          cancelText: 'Quay lại xem',
          danger: true,
        });
        if (ok !== true) return;

        const res = commitRoundResult({
          names,
          removeNames: sel,
          game: o.game || document.title,
          prize: o.prize || '',
          saveHistory: true,
        });
        committed = true;
        setPendingResult(false);
        syncGameRosterAfterCommit(res.activePlayers, sel);
        commitSummary = `✅ Đã xóa ${sel.length} người khỏi danh sách tổng · Còn lại ${res.remainingCount} người.`;
        toast(`🗑️ Đã xóa ${sel.length} người khỏi danh sách tổng`);
        render();
      } else {
        const res = commitRoundResult({
          names,
          removeNames: [],
          game: o.game || document.title,
          prize: o.prize || '',
          saveHistory: true,
        });
        committed = true;
        setPendingResult(false);
        syncGameRosterAfterCommit(res.activePlayers, []);
        commitSummary = `✅ Đã lưu kết quả vào lịch sử · Giữ nguyên toàn bộ ${res.remainingCount} người trong danh sách tổng.`;
        toast(`💾 Đã lưu kết quả (giữ nguyên danh sách tổng)`);
        render();
      }
    }

    function closeNow() {
      setPendingResult(false);
      document.removeEventListener('keydown', onKey);
      overlay.remove();
      if (_activeResultModal === overlay) _activeResultModal = null;
      if (typeof o.onClose === 'function') o.onClose();
    }

    async function handleTryClose() {
      if (committed) {
        closeNow();
        return;
      }
      const ok = await confirmDialog({
        title: '⚠️ Chưa xử lý kết quả vòng này',
        message: 'Bạn chưa bấm Xóa hay Lưu kết quả vòng vừa rồi. Nếu đóng bây giờ sẽ KHÔNG xóa ai khỏi danh sách tổng và không lưu lịch sử.',
        confirmText: 'Đóng & Bỏ qua',
        cancelText: 'Quay lại xem',
        danger: false,
      });
      if (ok === true) closeNow();
    }

    function onKey(e) {
      if (e.key === 'Escape' && !document.querySelector('.yep-confirm-layer')) {
        e.preventDefault();
        handleTryClose();
      }
    }

    modeBtns.forEach((b) => {
      b.addEventListener('click', () => {
        mode = b.dataset.resMode;
        render();
      });
    });

    const allBtn = overlay.querySelector('[data-res-all]');
    if (allBtn) {
      allBtn.addEventListener('click', () => {
        checked.fill(true);
        render();
      });
    }
    const noneBtn = overlay.querySelector('[data-res-none]');
    if (noneBtn) {
      noneBtn.addEventListener('click', () => {
        checked.fill(false);
        render();
      });
    }

    overlay.querySelector('[data-res-close]').addEventListener('click', handleTryClose);
    document.addEventListener('keydown', onKey);
    document.body.appendChild(overlay);
    render();

    return {
      close: closeNow,
      overlay,
    };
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
    let warmupFrames = 0;

    function frame(ts) {
      if (!running) return;
      rafId = global.requestAnimationFrame(frame);
      if (document.hidden) {
        lastTs = ts;
        return;
      }
      if (!lastTs) lastTs = ts;
      const maxDt = warmupFrames < 2 ? 0.033 : 0.05;
      if (warmupFrames < 2) warmupFrames++;
      const dt = Math.min((ts - lastTs) / 1000, maxDt);
      lastTs = ts;
      tickFpsSample();
      stepFn(dt, ts / 1000);
    }

    return {
      start() {
        if (running) return;
        running = true;
        lastTs = 0;
        warmupFrames = 0;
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
    homeLink.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      confirmReturnHub(homeLink.getAttribute('href') || 'index.html');
    });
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

    const saveHubBtn = document.createElement('button');
    saveHubBtn.type = 'button';
    saveHubBtn.className = 'yep-roster-chip';
    saveHubBtn.textContent = '💾 Lưu về Hub';
    saveHubBtn.title = 'Đồng bộ danh sách trong ô này ngược về danh sách tổng trên Hub';
    headerRow.appendChild(saveHubBtn);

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
        confirmAndApplyNumbers(n, prefixInput.value);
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
      const dirty = ta.dataset.yepLocalEdited === '1';
      saveHubBtn.classList.toggle('primary', dirty);
    }

    function applyList(list, silentEvent) {
      const arr = Array.isArray(list) ? list : [];
      ta.value = arr.join('\n');
      ta.dataset.yepLocalEdited = '0';
      if (!silentEvent) {
        ta.dispatchEvent(new Event('input', { bubbles: true }));
        ta.dispatchEvent(new Event('change', { bubbles: true }));
        ta.dispatchEvent(new CustomEvent('yep:rostersync', { bubbles: true, detail: { players: arr } }));
      }
      updateBadge();
    }

    function applyNumbers(total, prefix) {
      const list = generateNumberList(1, total, prefix);
      updateState((s) => {
        s.rosterMode = 'count';
        s.countConfig = { start: 1, total: Number(total) || 30, prefix: String(prefix) };
        s.excludedNames = [];
      });
      applyList(list);
      toast(`🎲 Đã tạo ${list.length} số người chơi`);
    }

    async function confirmAndApplyNumbers(total, prefix) {
      const current = parseNameLines(ta.value);
      const stNow = loadState();
      if (current.length >= 2 && (stNow.rosterMode === 'list' || ta.dataset.yepLocalEdited === '1')) {
        const ok = await confirmDialog({
          title: '🎲 Thay danh sách bằng Roll Theo Số?',
          message: `Danh sách hiện tại đang có ${current.length} người. Bạn có chắc muốn chuyển sang tạo ${Number(total) || 30} số ngẫu nhiên không?`,
          warning: 'Lưu ý: Chế độ trên Hub cũng sẽ chuyển sang Roll Theo Số (danh sách tên gốc trên Hub vẫn được giữ khi bạn chuyển lại tab Danh Sách Tên).',
          confirmText: `🎲 Tạo ${Number(total) || 30} số`,
          cancelText: 'Giữ danh sách cũ',
        });
        if (ok !== true) return;
      }
      applyNumbers(total, prefix);
    }

    genBtn.addEventListener('click', () => confirmAndApplyNumbers(countInput.value, prefixInput.value));
    syncBtn.addEventListener('click', async () => {
      const active = getActivePlayers();
      const current = parseNameLines(ta.value);
      if (ta.dataset.yepLocalEdited === '1' && current.join('\n') !== active.join('\n')) {
        const ok = await confirmDialog({
          title: '🔄 Đồng bộ lại danh sách từ Hub?',
          message: `Ô danh sách hiện tại có chỉnh sửa cục bộ (${current.length} người). Đồng bộ sẽ thay bằng ${active.length} người từ danh sách tổng trên Hub.`,
          confirmText: '🔄 Đồng bộ từ Hub',
          cancelText: 'Giữ bản hiện tại',
        });
        if (ok !== true) return;
      }
      applyList(active);
      toast(`🔄 Đã đồng bộ ${active.length} người từ Hub`);
    });

    saveHubBtn.addEventListener('click', async () => {
      const current = parseNameLines(ta.value);
      if (current.length < 2) {
        toast('⚠️ Cần ít nhất 2 người chơi để lưu về Hub!');
        return;
      }
      const stNow = loadState();
      const prevHubCount = getActivePlayers().length;
      if (prevHubCount > 0 && current.join('\n') !== getActivePlayers().join('\n')) {
        const ok = await confirmDialog({
          title: '💾 Lưu danh sách này về Hub tổng?',
          message: `Cập nhật danh sách tổng trên Hub từ ${prevHubCount} người thành ${current.length} người để toàn bộ 34 game cùng dùng?`,
          confirmText: `💾 Lưu ${current.length} người về Hub`,
          cancelText: 'Hủy',
        });
        if (ok !== true) return;
      }
      updateState((s) => {
        s.rosterMode = 'list';
        s.nameList = current;
        s.listCleared = false;
      });
      ta.dataset.yepLocalEdited = '0';
      updateBadge();
      toast(`💾 Đã lưu ${current.length} người về danh sách tổng trên Hub!`);
    });

    ta.addEventListener('input', (e) => {
      if (e && e.isTrusted) ta.dataset.yepLocalEdited = '1';
      updateBadge();
    });

    // ALWAYS pull authoritative Hub roster on initial bind (overrides legacy hardcoded textarea defaults!)
    if (options.autoFill !== false) {
      const active = getActivePlayers();
      applyList(active);
    } else {
      updateBadge();
    }

    // Live cross-tab & Back/Forward (bfcache) Hub -> Game auto-sync
    function syncFromHubIfClean() {
      if (ta.dataset.yepLocalEdited === '1' || _roundActive) return;
      const latest = getActivePlayers();
      const cur = parseNameLines(ta.value);
      if (latest.join('\n') !== cur.join('\n')) {
        applyList(latest);
      }
    }
    global.addEventListener('storage', (e) => {
      if (!e || !e.key || e.key === STORAGE_KEY) syncFromHubIfClean();
    });
    global.addEventListener('pageshow', syncFromHubIfClean);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) syncFromHubIfClean();
    });

    return { bar, applyList, applyNumbers, updateBadge, syncFromHub: syncFromHubIfClean };
  }

  // ── Per-Game Duration Input Binder (Clamping + Quick Stage Preset Chips + Persistence) ──
  function bindDurationInput(selectorOrEl, gameKey, opts) {
    const o = opts || {};
    const input = typeof selectorOrEl === 'string' ? document.querySelector(selectorOrEl) : selectorOrEl;
    if (!input || input.dataset.yepTimeBound === '1') return null;
    input.dataset.yepTimeBound = '1';

    const min = o.min != null ? Number(o.min) : (Number(input.min) || 1);
    const max = o.max != null ? Number(o.max) : (Number(input.max) || 300);
    const step = o.step != null ? Number(o.step) : (Number(input.step) || 1);
    const fallback = o.fallback != null ? Number(o.fallback) : (Number(input.value) || 15);
    const presets = Array.isArray(o.presets) ? o.presets : [];
    const key = String(gameKey || (global.location && global.location.pathname) || 'default');

    input.min = String(min);
    input.max = String(max);
    input.step = String(step);

    function clampVal(raw) {
      const n = Number(raw);
      if (!Number.isFinite(n)) return fallback;
      const clamped = Math.max(min, Math.min(max, n));
      return step < 1 ? Math.round(clamped / step) * step : Math.round(clamped);
    }

    // Restore per-game saved time if present
    const st = loadState();
    const saved = st.gameTimes && st.gameTimes[key];
    if (saved != null && Number.isFinite(Number(saved))) {
      input.value = String(clampVal(saved));
    } else if (o.fallback != null && (!input.value || o.overrideDefault)) {
      input.value = String(clampVal(fallback));
    }

    let chipsEl = null;
    const chipBtns = [];
    function refreshActiveChip() {
      const cur = clampVal(input.value);
      chipBtns.forEach(({ btn, val }) => {
        btn.classList.toggle('active', Math.abs(cur - val) < 0.01);
      });
    }

    function persist(val) {
      const v = clampVal(val);
      updateState((s) => {
        if (!s.gameTimes || typeof s.gameTimes !== 'object') s.gameTimes = {};
        s.gameTimes[key] = v;
      });
      refreshActiveChip();
      if (typeof o.onChange === 'function') o.onChange(v);
      return v;
    }

    if (presets.length > 0 && input.parentNode) {
      chipsEl = document.createElement('div');
      chipsEl.className = 'yep-time-chips';
      presets.forEach((val) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'yep-time-chip';
        btn.textContent = `${val}s`;
        btn.addEventListener('click', () => {
          input.value = String(val);
          persist(val);
          input.dispatchEvent(new Event('input', { bubbles: true }));
          input.dispatchEvent(new Event('change', { bubbles: true }));
        });
        chipsEl.appendChild(btn);
        chipBtns.push({ btn, val: Number(val) });
      });
      input.insertAdjacentElement('afterend', chipsEl);
    }

    input.addEventListener('change', () => {
      const v = persist(input.value);
      input.value = String(v);
    });
    input.addEventListener('input', () => {
      const n = Number(input.value);
      if (Number.isFinite(n) && n >= min && n <= max) persist(n);
      else refreshActiveChip();
    });

    refreshActiveChip();
    return {
      getValue: () => clampVal(input.value),
      setValue: (v) => {
        const cv = persist(v);
        input.value = String(cv);
        return cv;
      },
      chipsEl,
    };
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
    commitRoundResult,
    restorePlayer,
    clearWinners,
    confirm: confirmDialog,
    confirmReturnHub,
    showResultModal,
    setPendingResult,
    setRoundActive,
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
    bindDurationInput,
  };
})(window);
