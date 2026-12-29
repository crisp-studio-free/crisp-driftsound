/*!
 * Crisp DriftSound — Free demo voices & presets
 * Four procedurally synthesized voices (rain, brown noise, wind, ocean) mixed into
 * three free presets. Everything is generated on this device with the Web Audio API.
 */
(function (global) {
  'use strict';

  const DS = global.DriftSound = global.DriftSound || {};

  function q() { return 0.70710678; }

  function startBuffer(ctx, out, buf) {
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.connect(out);
    src.start();
    return src;
  }

  // ── Rain ───────────────────────────────────────────────────────────────────
  function buildRain(ctx, out, seed) {
    const dsp = DS.dsp, sr = ctx.sampleRate;
    const buf = dsp.makeLoop(ctx, 6, 0.6, seed, function (rand, gauss, n, loopLen) {
      const sig = new Float32Array(n);
      const driftPh = rand() * Math.PI * 2;
      for (let i = 0; i < n; i++) {
        const ph = i / loopLen;
        const drift = 0.86 + 0.14 * (0.5 + 0.5 * Math.sin(2 * Math.PI * 3 * ph + driftPh));
        sig[i] = gauss() * drift * 0.55;
      }
      const dropCount = Math.round(34 * (n / sr));
      for (let k = 0; k < dropCount; k++) {
        const start = Math.floor(rand() * (n - sr * 0.05));
        const dur = Math.floor(sr * (0.004 + rand() * 0.012));
        const f = 1500 + rand() * 3700;
        const tau = 0.0015 + rand() * 0.0035;
        const amp = (0.06 + rand() * 0.36) * 1.25;
        for (let j = 0; j < dur && start + j < n; j++) {
          const tt = j / sr;
          sig[start + j] += amp * Math.sin(2 * Math.PI * f * tt) * Math.exp(-tt / tau);
        }
      }
      dsp.bq(sig, 'highpass', 650, q(), sr);
      dsp.bq(sig, 'lowpass', 5200, q(), sr);
      const wash = new Float32Array(n);
      dsp.fillNoise(wash, 'pink', gauss, rand);
      dsp.bq(wash, 'highpass', 180, q(), sr);
      dsp.bq(wash, 'lowpass', 1400, q(), sr);
      const kk = 0.24 * dsp.rms(sig) / (dsp.rms(wash) + 1e-12);
      for (let i = 0; i < n; i++) sig[i] += wash[i] * kk;
      return sig;
    });
    dsp.normalizeBuffer(buf, 0.15);
    return startBuffer(ctx, out, buf);
  }

  // ── Brown Noise ────────────────────────────────────────────────────────────
  function buildBrown(ctx, out, seed) {
    const dsp = DS.dsp, sr = ctx.sampleRate;
    const buf = dsp.makeLoop(ctx, 6, 0.5, seed, function (rand, gauss, n) {
      const x = new Float32Array(n);
      dsp.fillNoise(x, 'brown', gauss, rand);
      dsp.bq(x, 'lowpass', 520, q(), sr);
      dsp.bq(x, 'highpass', 28, q(), sr);
      return x;
    });
    dsp.normalizeBuffer(buf, 0.15);
    return startBuffer(ctx, out, buf);
  }

  // ── Soft Wind ──────────────────────────────────────────────────────────────
  function buildWind(ctx, out, seed) {
    const dsp = DS.dsp, sr = ctx.sampleRate;
    const buf = dsp.makeLoop(ctx, 20, 2.0, seed, function (rand, gauss, n, loopLen) {
      const base = new Float32Array(n); dsp.fillNoise(base, 'pink', gauss, rand); dsp.normalizeTo(base, 1);
      const centers = [[230, 1.4], [460, 1.6], [880, 1.8]];
      const layers = centers.map(function (cq) {
        const l = new Float32Array(base);
        dsp.bq(l, 'bandpass', cq[0], cq[1], sr);
        dsp.normalizeTo(l, 1);
        return l;
      });
      const w1 = dsp.smoothLfo(n, loopLen, rand, [1, 2, 3], 0.6);
      const w2 = dsp.smoothLfo(n, loopLen, rand, [1, 2, 3], 0.6);
      const w3 = dsp.smoothLfo(n, loopLen, rand, [1, 2], 0.6);
      const gust = dsp.smoothLfo(n, loopLen, rand, [1, 2], 0.6);
      const body = new Float32Array(base); dsp.bq(body, 'lowpass', 280, q(), sr); dsp.normalizeTo(body, 1);
      const sig = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const tot = w1[i] + w2[i] + w3[i] + 1e-9;
        const g = 0.45 + 0.55 * gust[i];
        sig[i] = (layers[0][i] * (w1[i] / tot) * 1.2 + layers[1][i] * (w2[i] / tot) * 1.2 + layers[2][i] * (w3[i] / tot) + body[i] * 0.35) * g;
      }
      return sig;
    });
    dsp.normalizeBuffer(buf, 0.15);
    return startBuffer(ctx, out, buf);
  }

  // ── Ocean ──────────────────────────────────────────────────────────────────
  function buildOcean(ctx, out, seed) {
    const dsp = DS.dsp, sr = ctx.sampleRate;
    const buf = dsp.makeLoop(ctx, 10, 1.2, seed, function (rand, gauss, n, loopLen) {
      const base = new Float32Array(n); dsp.fillNoise(base, 'pink', gauss, rand); dsp.bq(base, 'lowpass', 700, q(), sr); dsp.normalizeTo(base, 1);
      const crash = new Float32Array(n); dsp.fillNoise(crash, 'white', gauss, rand); dsp.bq(crash, 'highpass', 300, q(), sr); dsp.bq(crash, 'lowpass', 3200, q(), sr); dsp.normalizeTo(crash, 1);
      const foam = new Float32Array(n); dsp.fillNoise(foam, 'white', gauss, rand); dsp.bq(foam, 'highpass', 3800, q(), sr); dsp.normalizeTo(foam, 1);
      const rumble = new Float32Array(n); dsp.fillNoise(rumble, 'brown', gauss, rand); dsp.bq(rumble, 'lowpass', 130, q(), sr); dsp.normalizeTo(rumble, 1);
      const sig = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const ph = (i / loopLen) % 1;
        const E = Math.pow(Math.sin(Math.PI * Math.pow(ph, 0.78)), 2);
        const E2 = E * E;
        sig[i] = base[i] * (0.50 + 0.22 * E) + crash[i] * (0.30 + 0.90 * E2) + foam[i] * (0.06 * E2) + rumble[i] * (0.26 + 0.12 * E);
      }
      dsp.bq(sig, 'lowpass', 4200, q(), sr);
      return sig;
    });
    dsp.normalizeBuffer(buf, 0.15);
    return startBuffer(ctx, out, buf);
  }

  DS.FREE_ORBIT = { depth: 0.55, am: 0.10 };
  DS.FREE_SEED = 20261229;

  DS.FREE_CHANNELS = [
    { id: 'rain', name: 'Rain', cpm: 3, build: buildRain },
    { id: 'brown', name: 'Brown Noise', cpm: 4, build: buildBrown },
    { id: 'wind', name: 'Soft Wind', cpm: 6, build: buildWind },
    { id: 'ocean', name: 'Ocean', cpm: 5, build: buildOcean },
  ];

  DS.FREE_PRESETS = [
    { id: 'rain-and-brown-noise', name: 'Rain + Brown Noise',
      mood: 'Soft rainfall over deep brown noise — the everyday focus layer.',
      gains: { rain: 78, brown: 55 } },
    { id: 'soft-wind', name: 'Soft Wind',
      mood: 'A slow, open wind moving through three wandering bands.',
      gains: { wind: 85, brown: 18 } },
    { id: 'deep-ocean', name: 'Deep Ocean',
      mood: 'Six long swells per minute over a low tidal rumble.',
      gains: { ocean: 85, brown: 42 } },
  ];
})(typeof window !== 'undefined' ? window : globalThis);
