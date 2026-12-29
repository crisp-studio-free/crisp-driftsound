# Crisp DriftSound — Free demo

![Crisp DriftSound — 8D ambient mixer and audio pack](assets/card.png)

**Ambient sound that drifts around you — synthesized in your browser with the Web Audio API. Zero audio files, zero dependencies, zero network requests.**

This repository is the **Free demo** of Crisp DriftSound v1.0.0: three calm presets (Rain + Brown Noise, Soft Wind, Deep Ocean) with a live **8D orbit** — a figure-8 pan that moves left to right at one rate and near to far at twice that rate.

- **Live demo (same files, hosted):** https://crisp-studio-hub.pages.dev/crisp-driftsound/demo/
- **Product page:** https://crisp-studio-hub.pages.dev/p/crisp-driftsound/
- **Pro — US$15 one-time, lifetime, 5 devices per key:** [buy on Polar](https://buy.polar.sh/polar_cl_TeP7iPFwTqTViVil6OZoOUAeI2WA7rgGsdfjo19qtvj) or [buy on Gumroad](https://8563461999652.gumroad.com/l/crisp-driftsound)

![Crisp DriftSound free demo](assets/demo-free.png)

## What's in this repository

| Path | What it is |
| --- | --- |
| `free/index.html` | Open this file in any modern browser — works offline from `file://`, no build step |
| `free/engine.js` | Web Audio core: seeded PRNG, RBJ biquad filters, white / pink / brown noise fills, equal-power loop cross-fade buffer builder, the `DriftEngine` voice mixer and the figure-8 orbit modulation |
| `free/channels.js` | The 4 free voices (rain, brown, wind, ocean) and the 3 free presets |
| `free/app.js` | Play / pause, master volume, 8D orbit switch + depth, light / dark theme, live scope |
| `free/styles.css` | Warm-paper light theme and deep-green dark theme, both WCAG AA (≥ 4.5:1) |
| `assets/` | Card image, free demo screenshot and a Pro mixer screenshot |

## Run it

Download or clone this repository, then open `free/index.html` in Chrome, Edge, Firefox or Safari — or serve the folder with any static server (`python3 -m http.server`) and visit `/free/`.

- **Space** — play / pause · **M** — mute
- Pick one of the three presets, move the **Master** and **8D depth** sliders, toggle **8D Orbit**

## How the 8D orbit works

Every voice runs through its own `StereoPannerNode`, modulated by an LFO at 3–8 cycles per minute. For depth `d` and phase `θ`:

- `pan = d · sin(θ)` — left to right at frequency `f`
- `level = 1 + 0.10 · d · sin(2θ + 90°)` — near to far at `2f`

The eight Pro voices start with phases `2π·i/8`, so they drift around you like a figure-8 instead of all panning together. The same integer-cycle LFO grid is used for the 60-second WAV export, so the loop has no seam.

## Free demo vs Pro — US$15 one-time

| | Free demo (this repository) | Pro — US$15 one-time |
| --- | --- | --- |
| Voices | 4 (rain, brown noise, wind, ocean) | **8** (+ fireplace, thunder, warm pad, pink noise) |
| Presets | 3 | **9** |
| 8D orbit switch + depth | ✅ | ✅ |
| 8-channel mixer (8 faders) | — | ✅ |
| Sleep timer 15 / 30 / 60 / 90 min with 45 s fade-out | — | ✅ |
| Export WAV (30 s or 60 s, 16-bit 44.1 kHz stereo, seamless 60 s loop) | — | ✅ |
| My mixes (save / load / JSON export & import) | — | ✅ |
| Offline Audio Pack — 10 × 60 s seamless MP3 loops (192 kbps, 44.1 kHz stereo) | — | ✅ |
| License | Free | Lifetime key (`CDFS-…`), 5 devices per key |

**Not in this repository:** the Pro mixer, the other 5 voices and 6 presets, `export.js`, the edition / license code, the 10-track `audio-pack/`, the tests and the build scripts. Those ship only with the Pro purchase as `crisp-driftsound-1.0.0.zip`.

![Crisp DriftSound Pro mixer](assets/demo-pro.png)

## About the audio

All sound is original and procedural — synthesized from oscillators and filtered noise by Crisp Studio's own DSP code (numpy / scipy for the pack, Web Audio API in the browser). Zero samples, zero third-party recordings. The sounds are ambient audio for focus, relaxation and sleep; they are not a medical device and make no medical claim.

## Verification (v1.0.0)

- `verify.mjs` — **129 / 129** (source consistency, Free ZIP contains zero Pro code or audio, ZIP hashes)
- Playwright browser run — **82 / 82** (desktop 1440×900, mobile 390×844, playback + analyser signal, presets, orbit, timer, WAV export, My mixes, WCAG AA contrast)
- Audio pack analysis — **197 / 197** (60.000 s gapless decode, peak ≤ −1 dBFS, 0 clipped samples, loop seam, checksums)

**Not verified:** no human listening check was possible (waveform / peak / RMS / spectral / loop analysis only), and a real checkout → license key → activation round trip has not been exercised yet.

## Links

- Product page: https://crisp-studio-hub.pages.dev/p/crisp-driftsound/
- Live free demo: https://crisp-studio-hub.pages.dev/crisp-driftsound/demo/
- Store: https://crisp-studio-hub.pages.dev/
- Pro checkout (US$15 one-time): https://buy.polar.sh/polar_cl_TeP7iPFwTqTViVil6OZoOUAeI2WA7rgGsdfjo19qtvj
- Gumroad ($15 unlocked Pro): https://8563461999652.gumroad.com/l/crisp-driftsound
- Support: a27685608@gmail.com
