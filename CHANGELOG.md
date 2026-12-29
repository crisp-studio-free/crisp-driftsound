# Changelog — Free demo

## 1.0.0 — 2026-12-29

First public release of the Free demo.

- Web Audio engine: 100 % procedural synthesis — seeded PRNG, RBJ biquad filters, white / pink / brown noise fills and an equal-power loop cross-fade buffer builder. No audio files, no dependencies, no network requests
- 4 free voices — rain, brown noise, wind, ocean — and 3 free presets: Rain + Brown Noise, Soft Wind, Deep Ocean
- Live 8D orbit: per-voice `StereoPannerNode` LFO — `pan = depth·sin(θ)`, `level = 1 + 0.10·depth·sin(2θ + 90°)` at 3–8 cycles per minute; switch + depth slider (0–100)
- Play / pause (Space), master volume, M mute, live analyser scope, light / dark theme (both WCAG AA)
- Works offline from `file://`
- Zero Pro code, zero license stubs, zero audio pack files

The Pro edition adds an 8-voice mixer, 9 presets, a sleep timer with 45 s fade-out, WAV export (30 s / 60 s seamless loop), My mixes, and a 10-track Offline Audio Pack of 60-second seamless MP3 loops.
