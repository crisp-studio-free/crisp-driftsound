/*!
 * Crisp DriftSound — Free demo UI
 * Three presets, play / pause, master volume and the live 8D orbit. Runs in the browser only.
 */
(function () {
  'use strict';

  var DS = window.DriftSound;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var CHANNELS = DS.FREE_CHANNELS;
  var PRESETS = DS.FREE_PRESETS;
  var CH_IDS = CHANNELS.map(function (c) { return c.id; });
  var PRESET_BY_ID = {};
  PRESETS.forEach(function (p) { PRESET_BY_ID[p.id] = p; });

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function cloneGains(g) {
    var o = {};
    CH_IDS.forEach(function (id) { o[id] = g && typeof g[id] === 'number' ? g[id] : 0; });
    return o;
  }
  function mixLabel(gains) {
    return CH_IDS.filter(function (id) { return gains[id] > 0; })
      .sort(function (a, b) { return gains[b] - gains[a]; })
      .map(function (id) { return id + ' ' + gains[id]; }).join(' · ');
  }

  var state = {
    playing: false, starting: false, everPlayed: false,
    presetId: PRESETS[0].id,
    levels: cloneGains(PRESETS[0].gains),
    orbitOn: true, depth: 55, master: 80, muted: false, theme: 'light'
  };

  var engine = new DS.Engine({ channels: CHANNELS, orbit: DS.FREE_ORBIT, seed: DS.FREE_SEED });
  engine.masterVolume = state.master / 100;

  // ── theme ────────────────────────────────────────────────────────────────
  function applyTheme(t) {
    state.theme = t === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', state.theme);
    var btn = $('#btn-theme');
    var other = state.theme === 'dark' ? 'light' : 'dark';
    btn.setAttribute('aria-label', 'Switch to ' + other + ' theme');
    $('#theme-label').textContent = other === 'dark' ? 'Dark' : 'Light';
    drawScope();
  }

  // ── presets ──────────────────────────────────────────────────────────────
  function buildPresets() {
    var list = $('#preset-list');
    list.innerHTML = '';
    PRESETS.forEach(function (p) {
      var li = document.createElement('li');
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'preset';
      b.setAttribute('data-id', p.id);
      b.setAttribute('aria-pressed', 'false');
      b.innerHTML = '<span class="preset-name"></span><span class="preset-mood"></span><span class="preset-mix"></span>';
      b.querySelector('.preset-name').textContent = p.name;
      b.querySelector('.preset-mood').textContent = p.mood;
      b.querySelector('.preset-mix').textContent = mixLabel(p.gains);
      b.addEventListener('click', function () { selectPreset(p.id); });
      li.appendChild(b);
      list.appendChild(li);
    });
  }

  function markActivePreset() {
    $$('.preset').forEach(function (b) {
      var on = b.getAttribute('data-id') === state.presetId;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function selectPreset(id) {
    var p = PRESET_BY_ID[id];
    if (!p) return;
    state.presetId = id;
    state.levels = cloneGains(p.gains);
    CH_IDS.forEach(function (cid) { engine.setChannel(cid, state.levels[cid] / 100); });
    $('#now-title').textContent = p.name;
    markActivePreset();
  }

  // ── transport ────────────────────────────────────────────────────────────
  function updateTransport() {
    var btn = $('#btn-play');
    var el = $('#now-state');
    var txt = el.querySelector('span');
    btn.classList.toggle('playing', state.playing && !state.starting);
    btn.disabled = state.starting;
    el.classList.remove('on');
    if (state.starting) {
      $('#play-title').textContent = 'Preparing…';
      $('#play-sub').textContent = 'Synthesizing voices';
      btn.setAttribute('aria-label', 'Preparing sounds');
      txt.textContent = 'Preparing sounds';
    } else if (state.playing) {
      $('#play-title').textContent = 'Pause';
      $('#play-sub').textContent = 'Space';
      btn.setAttribute('aria-label', 'Pause');
      el.classList.add('on');
      txt.textContent = state.muted ? 'Muted' : (state.orbitOn ? 'Playing · 8D orbit' : 'Playing · stereo');
    } else {
      $('#play-title').textContent = 'Play';
      $('#play-sub').textContent = 'Space';
      btn.setAttribute('aria-label', 'Play');
      txt.textContent = state.everPlayed ? 'Paused' : 'Ready';
    }
  }

  async function togglePlay() {
    if (state.starting) return;
    if (state.playing) {
      await engine.pause();
      state.playing = false;
      updateTransport();
      stopScopeLoop();
      return;
    }
    state.starting = true;
    updateTransport();
    await new Promise(function (r) { setTimeout(r, 30); });
    try {
      await engine.init();
      engine.setLevels(levelFractions(), true);
      engine.setMasterVolume(state.master / 100);
      engine.setMuted(state.muted);
      engine.setOrbit(state.orbitOn, state.depth / 100);
      await engine.play();
      state.playing = true;
    } catch (err) {
      if (window.console) console.error('DriftSound: could not start audio —', err);
    }
    state.starting = false;
    state.everPlayed = true;
    updateTransport();
    if (state.playing) startScopeLoop(); else drawScope();
  }

  function levelFractions() {
    var o = {};
    CH_IDS.forEach(function (id) { o[id] = (state.levels[id] || 0) / 100; });
    return o;
  }

  function toggleMute() {
    state.muted = !state.muted;
    engine.setMuted(state.muted);
    updateMasterUI();
    updateTransport();
  }

  function updateMasterUI() {
    var slider = $('#master');
    slider.value = state.master;
    slider.style.setProperty('--fill', state.master + '%');
    $('#master-out').textContent = state.muted ? 'Muted' : String(state.master);
    $('#master-hint').textContent = state.muted ? 'M — unmute' : 'M — mute';
  }

  function syncOrbitUI() {
    $('#orbit-toggle').setAttribute('aria-checked', state.orbitOn ? 'true' : 'false');
    var d = $('#depth');
    d.value = state.depth;
    d.style.setProperty('--fill', state.depth + '%');
    $('#depth-out').textContent = String(state.depth);
  }

  // ── scope canvas ─────────────────────────────────────────────────────────
  var scope = { canvas: null, ctx: null, w: 0, h: 0, buf: null, raf: 0, reduced: false, running: false };

  function cssVar(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }

  function resizeScope() {
    var c = scope.canvas;
    if (!c) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var r = c.getBoundingClientRect();
    scope.w = Math.max(10, Math.round(r.width));
    scope.h = Math.max(10, Math.round(r.height));
    c.width = Math.round(scope.w * dpr);
    c.height = Math.round(scope.h * dpr);
    scope.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function drawScope() {
    if (!scope.ctx || !scope.w) return;
    var ctx = scope.ctx, w = scope.w, h = scope.h, mid = h / 2;
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = cssVar('--line');
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, Math.round(mid) + 0.5);
    ctx.lineTo(w, Math.round(mid) + 0.5);
    ctx.stroke();

    var active = state.playing && engine.analyser && !scope.reduced;
    ctx.strokeStyle = cssVar(active ? '--accent' : '--line-2');
    ctx.lineWidth = active ? 1.25 : 1;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    if (active) {
      engine.analyser.getFloatTimeDomainData(scope.buf);
      var n = 512, step = Math.floor(scope.buf.length / n);
      for (var i = 0; i < n; i++) {
        var v = scope.buf[i * step];
        var x = (i / (n - 1)) * w;
        var y = mid - v * (h * 0.42) * 1.5;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
    } else {
      for (var j = 0; j <= 120; j++) {
        var x2 = (j / 120) * w;
        var y2 = mid + Math.sin((j / 120) * Math.PI * 3) * 3.5;
        if (j === 0) ctx.moveTo(x2, y2); else ctx.lineTo(x2, y2);
      }
    }
    ctx.stroke();
  }

  function startScopeLoop() {
    if (scope.running) return;
    scope.running = true;
    if (scope.reduced) { drawScope(); return; }
    (function loop() {
      if (!scope.running) return;
      drawScope();
      scope.raf = requestAnimationFrame(loop);
    })();
  }
  function stopScopeLoop() {
    scope.running = false;
    if (scope.raf) cancelAnimationFrame(scope.raf);
    scope.raf = 0;
    drawScope();
  }

  function initScope() {
    scope.canvas = $('#scope');
    scope.ctx = scope.canvas.getContext('2d');
    scope.buf = new Float32Array(2048);
    scope.reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    resizeScope();
    drawScope();
    window.addEventListener('resize', function () { resizeScope(); drawScope(); });
  }

  function onKeyDown(e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    var t = e.target || {};
    var tag = (t.tagName || '').toUpperCase();
    if (tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (tag === 'INPUT' && t.type !== 'range') return;
    if (e.code === 'Space' || e.key === ' ') {
      if (tag === 'BUTTON' || tag === 'A') return;
      e.preventDefault();
      togglePlay();
    } else if (e.key === 'm' || e.key === 'M') {
      e.preventDefault();
      toggleMute();
    }
  }

  function init() {
    buildPresets();
    syncOrbitUI();
    updateMasterUI();
    markActivePreset();
    applyTheme(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    initScope();
    updateTransport();

    CH_IDS.forEach(function (cid) { engine.setChannel(cid, (state.levels[cid] || 0) / 100); });
    engine.setOrbit(state.orbitOn, state.depth / 100);
    engine.setMasterVolume(state.master / 100);

    $('#btn-play').addEventListener('click', togglePlay);
    $('#master').addEventListener('input', function () {
      state.master = clamp(Math.round(Number(this.value)), 0, 100);
      engine.setMasterVolume(state.master / 100);
      updateMasterUI();
    });
    $('#depth').addEventListener('input', function () {
      state.depth = clamp(Math.round(Number(this.value)), 0, 100);
      engine.setOrbit(state.orbitOn, state.depth / 100);
      syncOrbitUI();
    });
    $('#orbit-toggle').addEventListener('click', function () {
      state.orbitOn = !state.orbitOn;
      engine.setOrbit(state.orbitOn, state.depth / 100);
      syncOrbitUI();
      updateTransport();
    });
    $('#btn-theme').addEventListener('click', function () { applyTheme(state.theme === 'dark' ? 'light' : 'dark'); });
    document.addEventListener('keydown', onKeyDown);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  window.DriftSoundFree = { state: state, engine: engine, togglePlay: togglePlay, selectPreset: selectPreset };
})();
