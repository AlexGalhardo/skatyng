# Changelog

All notable changes to **Skatyng** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.2.0] - 2027-01-01

### Added

- **30° Downhill Alpine Slope & Winding Mountain Curves:** Steep 30-degree downhill camera framing, real-time Everest altitude descent starting from **8,849 m**, and continuous multi-harmonic mountain switchback curves (`shared/game/render/road-curve.ts`).
- **Procedural PBR 3D Graphics & Wider Highway:** Upgraded renderer to `MeshStandardMaterial` / `MeshPhysicalMaterial` with procedural asphalt, snow, granite, cedar wood, hazard stripe, and grip-tape textures (`pbr-materials.ts`), PMREM alpine IBL reflections, `PCFSoftShadowMap` shadows, and a wider 13.6 m 3-lane highway.
- **Dynamic Random Weather & Wildlife:** 15–30 second randomized weather cycles (Sunny, Cloudy with appearing/disappearing sun, Snowfall, and Alpine Rain with glossy wet tarmac) plus flying 3D alpine bird flocks (`shared/game/render/weather.ts`).
- **Gradual Difficulty Ramp & Roguelite Upgrades:** Welcoming 32 km/h start with 24 m chunk spacing scaling smoothly across km milestones up to 128 km/h, plus 5 permanent coin-funded roguelite upgrades (_Magnet Coils_, _Score Booster_, _Titanium Shield_, _Aero Springs_, _Turbo Thrusters_).
- **Everest-Grade Expert AI Bot & "See Bot Playing" Mode:** Dynamic-programming AI playtest bot reaching 8,849 m Everest summit (70% Lv 0 / 86.7% Lv 5 completion rate) with live browser spectator toggle in Settings and 6,200-run benchmark report (`docs/bot-benchmarks.md`).
- **Multi-Platform Monorepo Architecture:** Reorganized codebase into `shared/`, `web/`, `desktop/` (Electrobun CEF + Steamworks FFI bridge), `mobile/` (Capacitor Android wrapper), and `site/` (Astro 7.5.4 GitHub Pages landing site + CI workflow).
- **Bun 1.5+ Enforcement & Native Binary Compilation:** Added `.bun-version`, `packageManager`, `engines.bun >= 1.5.0`, and `bun run compile` standalone native binary builder.
- **Open-Source Community Standards:** Added `LICENSE.md`, `SECURITY.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, Desktop/Mobile build studies (`docs/desktop-build.md`, `docs/mobile-build.md`), and a 60-second Expert Bot gameplay showcase video.

### Fixed

- **Launch Ramp Orientation & Van Fit:** Fixed inverted ramp extrusion geometry so ramps slope smoothly upward from the approaching skater directly onto mountain van roofs with glowing neon-lime rails and upward chevron guides.
- **Simulation Event Queue Bug:** Fixed `SkatyngSimulation.step()` clearing queued `lane_switch`, `jump`, `duck`, and manual `shield_activate` events before returning them to audio and particle listeners.

## [0.1.0] - 2026-12-30

### Added

- Initial playable 3D downhill skateboarding endless runner prototype with Three.js r188, TypeScript 7.1, Tailwind CSS v4, and Bun 1.5.
- Deterministic 3-lane downhill simulation, solvable obstacle chunks, 5 power-ups, W3C Gamepad support, muted-by-default synthetic audio, and `localStorage` run history.
