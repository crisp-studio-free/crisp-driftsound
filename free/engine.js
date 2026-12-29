/*!
 * Crisp DriftSound — core audio engine
 * 100% browser-local procedural audio via the Web Audio API. Zero dependencies.
 * No audio files are loaded: every voice is synthesized from math on this device.
 */
(function (global) {
  'use strict';

  // ── seeded PRNG (mulberry32) + gaussian ────────────────────────────────────
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function makeGauss(rand) {
    let spare = null;
    return function () {
      if (spare !== null) { const v = spare; spare = null; return v; }
      let u = 0;
      while (u === 0) u = rand();
      const v = rand();
      const r = Math.sqrt(-2 * Math.log(u));
      spare = r * Math.sin(2 * Math.PI * v);
      return r * Math.cos(2 * Math.PI * v);
    };
  }

  // ── tiny DSP toolkit: RBJ biquad filters, in place ─────────────────────────
  function biquad(type, f0, q, sr, gainDb) {
    const w0 = 2 * Math.PI * f0 / sr;
    const cos = Math.cos(w0);
    const sin = Math.sin(w0);
    const alpha = sin / (2 * q);
    let b0 = 1, b1 = 0, b2 = 0, a0 = 1, a1 = 0, a2 = 0;
    if (type === 'lowpass') {
      b0 = (1 - cos) / 2; b1 = 1 - cos; b2 = (1 - cos) / 2;
      a0 = 1 + alpha; a1 = -2 * cos; a2 = 1 - alpha;
    } else if (type === 'highpass') {
      b0 = (1 + cos) / 2; b1 = -(1 + cos); b2 = (1 + cos) / 2;
      a0 = 1 + alpha; a1 = -2 * cos; a2 = 1 - alpha;
    } else if (type === 'bandpass') {
      b0 = alpha; b1 = 0; b2 = -alpha;
      a0 = 1 + alpha; a1 = -2 * cos; a2 = 1 - alpha;
    } else if (type === 'peak') {
      const A = Math.pow(10, (gainDb || 0) / 40);
      b0 = 1 + alpha * A; b1 = -2 * cos; b2 = 1 - alpha * A;
      a0 = 1 + alpha / A; a1 = -2 * cos; a2 = 1 - alpha / A;
    }
    return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0 };
  }

  function filterInPlace(x, c) {
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < x.length; i++) {
      const xi = x[i];
      const yi = c.b0 * xi + c.b1 * x1 + c.b2 * x2 - c.a1 * y1 - c.a2 * y2;
      x2 = x1; x1 = xi; y2 = y1; y1 = yi;
      x[i] = yi;
    }
  }

  function bq(x, type, freq, q, sr, gainDb) {
    filterInPlace(x, biquad(type, freq, q, sr, gainDb));
  }

  function rmsOf(x) {
    let s = 0;
    for (let i = 0; i < x.length; i++) s += x[i] * x[i];
    return Math.sqrt(s / Math.max(1, x.length));
  }

  function normalizeTo(x, v) {
    const r = rmsOf(x);
    if (r > 1e-12) { const k = v / r; for (let i = 0; i < x.length; i++) x[i] *= k; }
  }

  // ── noise fills (white / Paul Kellet pink / leaky-integrator brown) ────────
  function fillNoise(dest, kind, gauss, rand) {
    const n = dest.length;
    if (kind === 'white') {
      for (let i = 0; i < n; i++) dest[i] = gauss();
    } else if (kind === 'pink') {
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < n; i++) {
        const w = gauss();
        b0 = 0.99886 * b0 + w * 0.0555179;
        b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.96900 * b2 + w * 0.1538520;
        b3 = 0.86650 * b3 + w * 0.3104856;
        b4 = 0.55000 * b4 + w * 0.5329522;
        b5 = -0.7616 * b5 - w * 0.0168980;
        dest[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362;
        b6 = w * 0.115926;
      }
    } else if (kind === 'brown') {
      let b = 0;
      for (let i = 0; i < n; i++) {
        b = (b + 0.02 * gauss()) / 1.02;
        dest[i] = b * 3.5;
      }
    }
  }

  // smooth random LFO in [0,1], exactly periodic over loopLen samples
  function smoothLfo(n, loopLen, rand, cycles, power) {
    const out = new Float32Array(n);
    const parts = [];
    let sumW = 0;
    for (let k = 0; k < cycles.length; k++) {
      const c = cycles[k];
      const w = 1 / Math.pow(c, power == null ? 0.6 : power);
      sumW += w;
      parts.push({ c: c, w: w, ph: rand() * 2 * Math.PI });
    }
    let mn = Infinity, mx = -Infinity;
    for (let i = 0; i < n; i++) {
      const t = i / loopLen;
      let s = 0;
      for (let k = 0; k < parts.length; k++) {
        const p = parts[k];
        s += (p.w / sumW) * Math.sin(2 * Math.PI * p.c * t + p.ph);
      }
      out[i] = s;
      if (s < mn) mn = s;
      if (s > mx) mx = s;
    }
    const span = (mx - mn) || 1;
    for (let i = 0; i < n; i++) out[i] = (out[i] - mn) / span;
    return out;
  }

  /**
   * Build a stereo looping AudioBuffer. `build(rand, gauss, total, loopLen, sr)` returns
   * a mono Float32Array of length `total` (= loopLen + crossfade). The tail is
   * equal-power cross-faded back into the head, so the buffer loops without a click.
   */
  function makeLoop(ctx, seconds, xfade, seed, build) {
    const sr = ctx.sampleRate;
    const loopLen = Math.round(seconds * sr);
    const xf = Math.round(xfade * sr);
    const total = loopLen + xf;
    const buf = ctx.createBuffer(2, loopLen, sr);
    for (let ch = 0; ch < 2; ch++) {
      const rand = mulberry32((seed + ch * 7919) >>> 0);
      const gauss = makeGauss(rand);
      const tmp = build(rand, gauss, total, loopLen, sr, ch);
      const fin = new Float32Array(xf), fout = new Float32Array(xf);
      for (let i = 0; i < xf; i++) {
        const t = i / xf;
        fin[i] = Math.sin(0.5 * Math.PI * t);
        fout[i] = Math.cos(0.5 * Math.PI * t);
      }
      for (let i = 0; i < xf; i++) {
        tmp[i] = tmp[i] * fin[i] + tmp[loopLen + i] * fout[i];
      }
      buf.getChannelData(ch).set(tmp.subarray(0, loopLen));
    }
    return buf;
  }

  function normalizeBuffer(buf, targetRms, peakCap) {
    let sum = 0, n = 0, peak = 0;
    for (let ch = 0; ch < buf.numberOfChannels; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < d.length; i++) { sum += d[i] * d[i]; peak = Math.max(peak, Math.abs(d[i])); }
      n += d.length;
    }
    const r = Math.sqrt(sum / Math.max(1, n)) || 1e-9;
    let k = targetRms / r;
    if (peakCap != null && peak * k > peakCap) k = peakCap / peak;
    for (let ch = 0; ch < buf.numberOfChannels; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < d.length; i++) d[i] *= k;
    }
    return buf;
  }

  // ── master limiter settings (shared with the offline exporter) ─────────────
  const LIMITER = { threshold: -6, knee: 6, ratio: 12, attack: 0.003, release: 0.25 };

  function attachLimiter(ctx, node, dest) {
    const lim = ctx.createDynamicsCompressor();
    lim.threshold.value = LIMITER.threshold;
    lim.knee.value = LIMITER.knee;
    lim.ratio.value = LIMITER.ratio;
    lim.attack.value = LIMITER.attack;
    lim.release.value = LIMITER.release;
    node.connect(lim);
    lim.connect(dest);
    return lim;
  }

  // ── the mixer engine ───────────────────────────────────────────────────────
  function DriftEngine(config) {
    this.config = config;                       // { channels:[{id,cpm,build}], orbit:{depth,am}, seed }
    this.ctx = null;
    this.ready = false;
    this.playing = false;
    this.levels = {};
    this.masterVolume = 0.8;
    this.muted = false;
    this.orbitOn = true;
    this.orbitDepth = config.orbit.depth;
    this.channels = {};
    this.analyser = null;
    this._fadeTimer = null;
  }

  DriftEngine.LIMITER = LIMITER;

  DriftEngine.prototype.init = function () {
    if (this.ctx) return Promise.resolve();
    const AC = global.AudioContext || global.webkitAudioContext;
    const ctx = new AC({ latencyHint: 'playback' });
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = this.masterVolume * (this.muted ? 0 : 1);
    this.masterGain = master;
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0.75;
    this.analyser = analyser;
    attachLimiter(ctx, master, analyser);
    analyser.connect(ctx.destination);

    const t0 = ctx.currentTime + 0.08;
    const count = this.config.channels.length;
    const seedBase = this.config.seed || 1;
    for (let i = 0; i < count; i++) {
      const def = this.config.channels[i];
      const gain = ctx.createGain();
      gain.gain.value = this.levels[def.id] != null ? this.levels[def.id] : 0;
      const mod = ctx.createGain();
      mod.gain.value = 1;
      const panner = ctx.createStereoPanner();
      panner.pan.value = 0;
      gain.connect(mod);
      mod.connect(panner);
      panner.connect(master);

      def.build(ctx, gain, (seedBase + i * 131) >>> 0);

      // 8D orbit: pan = depth·sin(θ), level = 1 + am·depth·sin(2θ + 90°)  (figure-8)
      const f = def.cpm / 60;
      const panOsc = ctx.createOscillator();
      panOsc.frequency.value = f;
      const panDepth = ctx.createGain();
      panDepth.gain.value = 0;
      panOsc.connect(panDepth);
      panDepth.connect(panner.pan);
      const amOsc = ctx.createOscillator();
      amOsc.frequency.value = f * 2;
      const amDepth = ctx.createGain();
      amDepth.gain.value = 0;
      amOsc.connect(amDepth);
      amDepth.connect(mod.gain);
      const phaseDelay = (i / count) / f;
      panOsc.start(t0 + phaseDelay);
      amOsc.start(t0 + phaseDelay + 1 / (8 * f));

      this.channels[def.id] = { def: def, gain: gain, mod: mod, panner: panner, panDepth: panDepth, amDepth: amDepth };
    }
    this._applyOrbit(true);
    this.ready = true;
    return Promise.resolve();
  };

  DriftEngine.prototype._applyOrbit = function (immediate) {
    if (!this.ctx) return;
    const d = this.orbitOn ? this.orbitDepth : 0;
    const am = d * this.config.orbit.am;
    const t = this.ctx.currentTime;
    const ids = Object.keys(this.channels);
    for (let i = 0; i < ids.length; i++) {
      const ch = this.channels[ids[i]];
      if (immediate) {
        ch.panDepth.gain.value = d;
        ch.amDepth.gain.value = am;
      } else {
        ch.panDepth.gain.setTargetAtTime(d, t, 0.15);
        ch.amDepth.gain.setTargetAtTime(am, t, 0.15);
      }
    }
  };

  DriftEngine.prototype.setChannel = function (id, level01, immediate) {
    this.levels[id] = level01;
    if (!this.ctx || !this.channels[id]) return;
    const p = this.channels[id].gain.gain;
    const t = this.ctx.currentTime;
    p.cancelScheduledValues(t);
    if (immediate) p.setValueAtTime(level01, t);
    else p.setTargetAtTime(level01, t, 0.09);
  };

  DriftEngine.prototype.setLevels = function (gains01, immediate) {
    const ids = Object.keys(this.channels);
    for (let i = 0; i < ids.length; i++) this.setChannel(ids[i], gains01[ids[i]] || 0, immediate);
  };

  DriftEngine.prototype.setMasterVolume = function (v01) {
    this.masterVolume = v01;
    if (!this.ctx) return;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : v01, this.ctx.currentTime, 0.04);
  };

  DriftEngine.prototype.setMuted = function (m) {
    this.muted = !!m;
    if (!this.ctx) return;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.masterVolume, this.ctx.currentTime, 0.03);
  };

  DriftEngine.prototype.setOrbit = function (enabled, depth) {
    this.orbitOn = !!enabled;
    if (typeof depth === 'number') this.orbitDepth = depth;
    this._applyOrbit(false);
  };

  DriftEngine.prototype.play = async function () {
    await this.init();
    if (this.ctx.state !== 'running') await this.ctx.resume();
    this.playing = true;
  };

  DriftEngine.prototype.pause = async function () {
    if (!this.ctx) return;
    if (this.ctx.state === 'running') await this.ctx.suspend();
    this.playing = false;
  };

  /** Smoothly fade the master to silence over `seconds`, leaving playback suspended. */
  DriftEngine.prototype.fadeOutAndPause = function (seconds) {
    if (!this.ctx) return Promise.resolve();
    const self = this;
    const t = this.ctx.currentTime;
    const g = this.masterGain.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(0, t + seconds);
    return new Promise(function (resolve) {
      self._fadeTimer = setTimeout(async function () {
        self._fadeTimer = null;
        await self.pause();
        g.cancelScheduledValues(self.ctx.currentTime);
        g.setValueAtTime(self.muted ? 0 : self.masterVolume, self.ctx.currentTime);
        resolve();
      }, Math.max(0, seconds * 1000 - 30));
    });
  };

  DriftEngine.prototype.cancelFade = function () {
    if (this._fadeTimer) { clearTimeout(this._fadeTimer); this._fadeTimer = null; }
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const g = this.masterGain.gain;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(this.muted ? 0 : this.masterVolume, t, 0.05);
  };

  DriftEngine.prototype.spectrum = function (arr) {
    if (!this.analyser) return false;
    if (arr.length !== this.analyser.fftSize) arr = new Float32Array(this.analyser.fftSize);
    this.analyser.getFloatTimeDomainData(arr);
    return arr;
  };

  // ── export ─────────────────────────────────────────────────────────────────
  global.DriftSound = global.DriftSound || {};
  global.DriftSound.dsp = {
    mulberry32: mulberry32,
    makeGauss: makeGauss,
    biquad: biquad,
    bq: bq,
    rms: rmsOf,
    normalizeTo: normalizeTo,
    normalizeBuffer: normalizeBuffer,
    fillNoise: fillNoise,
    smoothLfo: smoothLfo,
    makeLoop: makeLoop,
  };
  global.DriftSound.LIMITER = LIMITER;
  global.DriftSound.attachLimiter = attachLimiter;
  global.DriftSound.Engine = DriftEngine;
})(typeof window !== 'undefined' ? window : globalThis);
