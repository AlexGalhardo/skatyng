# Changelog

All notable changes to **Skatyng** will be documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) (`Added`, `Changed`, `Fixed`, `Removed`, `Security` only, with linked microcommits) and [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.3.0] - 2027-01-01

### Added

- **biomes:** Add 3 new environment biomes (`Amazon Rainforest` with lush green tropical canopy and no mountains, `Pantanal Wetlands` with flooded lakes, lily pads & low marsh plants, and `Sertão Drought` in yellow/orange/red/brown with mandacaru cacti) alongside `Alpine Snow`, switching randomly every 1,000 m per run seed without consecutive repeats ([523fcfa](https://github.com/AlexGalhardo/skatyng/commit/523fcfa98fa6ba2055924fa155eff9cef1d063b6), [8057531](https://github.com/AlexGalhardo/skatyng/commit/80575311887ba4650ac97e4e4bf057f69e909500))
- **renderer:** Add biome-themed 3D obstacles (fallen mossy logs, vine arches, Pantanal driftwood & Sertão sandstone slabs replacing alpine vans), drifting sky clouds, and frequent biome-colored flying bird flocks ([865e9c8](https://github.com/AlexGalhardo/skatyng/commit/865e9c83b2e8691ad6840bb14cea4afdbe4fe56e))
- **graphics:** Upgrade Three.js r188 renderer with Sobel tangent-space PBR normal maps, physically based Rayleigh/Mie `THREE.Sky` atmosphere, animated reflective Pantanal water ripples, rain-gloss clearcoat asphalt, icy sparkle snow, and selective HDR `UnrealBloomPass` + `OutputPass` post-processing ([40fe339](https://github.com/AlexGalhardo/skatyng/commit/40fe33954b43be94a9a18c084aa99d840faafd02))
- **settings:** Add 60 FPS default frame pacer, live FPS counter HUD badge, graphics presets (`Low`/`Medium`/`High`/`Ultra`), and individual toggles for Shadows, HDR Bloom, Branch/Leaf Wind, Weather Particles, High-DPI, and FPS Limit ([73211be](https://github.com/AlexGalhardo/skatyng/commit/73211bedef9985fe46047c9cd52c69f81cfa1fbd))
- **trees:** Remodel trees across all biomes with fixed anchored main trunks and articulated branches/foliage pivots so only leaves and branches sway in the wind ([73211be](https://github.com/AlexGalhardo/skatyng/commit/73211bedef9985fe46047c9cd52c69f81cfa1fbd))
- **packaging:** Add native macOS `.dmg` (`hdiutil` UDZO + `Skatyng.app`) and Linux `.AppImage` (`appimagetool`) packagers and GitHub Actions release jobs ([0ba51b3](https://github.com/AlexGalhardo/skatyng/commit/0ba51b3796e36602950a1b01c70ea3e20e47d844))
- **branding:** Add custom skateboard SVG app icon across site favicon, web app favicon, README hero title, Windows `.ico`, macOS `.icns`, Linux `.AppImage`, and Android launcher mipmaps ([0ba51b3](https://github.com/AlexGalhardo/skatyng/commit/0ba51b3796e36602950a1b01c70ea3e20e47d844))
- **docs:** Add photorealistic and ultra-realistic 3D graphics technical architecture guide in `docs/ultrarealists-graphics.md` ([53d8cd2](https://github.com/AlexGalhardo/skatyng/commit/53d8cd2ae94efe0630122ed05e9378a9fd0b20dd))

### Changed

- **gameplay:** Slow downhill speed ramp and difficulty milestone progression by 25% (`speedRampDistance` 4,200 m -> 5,600 m, gentler breathing-gap tightening) and cap max speed at **100 km/h on ground** and **150 km/h while flying (Turbo Glide)** ([523fcfa](https://github.com/AlexGalhardo/skatyng/commit/523fcfa98fa6ba2055924fa155eff9cef1d063b6), [e3cb50c](https://github.com/AlexGalhardo/skatyng/commit/e3cb50c1d2598e37a09d9a67d1d67d1fcd703aa4))
- **docs:** Align release changelog rules, PR title convention (`chore(release): vX.Y.Z`), and workflows to the clean linked-microcommit `stuarty` format ([c367866](https://github.com/AlexGalhardo/skatyng/commit/c3678660f94fc8c2179facb7caffcd8cc6aa97d0), [de118b5](https://github.com/AlexGalhardo/skatyng/commit/de118b5ff591f0231cd2e7f4f5328ed1c20ad129))

### Fixed

- **graphics:** Reduce upper horizon fog density and selective bloom haze for crystal-clear road visibility ahead ([35907f8](https://github.com/AlexGalhardo/skatyng/commit/35907f85a802092bd7753006a977b0a35d227b75))

## [0.2.0] - 2027-01-01

### Added

- **release:** 30° Everest (8,849 m) descent, winding curves, procedural PBR 3D graphics, dynamic weather, roguelite upgrades, Expert AI bot, Electrobun desktop, Capacitor Android, and Astro 7.5.4 site ([9633499](https://github.com/AlexGalhardo/skatyng/commit/96334996791c9739854a112603b757f05f77f1ed))
- **site:** Add playable browser build at `/play` and orange PLAY NOW hero CTA ([34085dc](https://github.com/AlexGalhardo/skatyng/commit/34085dcae38721d4b13d74ed95d893a6b659feeb))
- **ui:** Add Fullscreen button (Menu & Pause) with `F11` shortcut ([9eb16c9](https://github.com/AlexGalhardo/skatyng/commit/9eb16c9b0af7326e0dbdd57ff6396ac55b3a413d))
- **ui:** Display current release version badge in Main Menu and gameplay HUD ([b1d822d](https://github.com/AlexGalhardo/skatyng/commit/b1d822dcd8a5c63702f8d6a7adda56d6a2ffaee5))
- **ui:** Add GitHub icon link to Main Menu ([a6328b0](https://github.com/AlexGalhardo/skatyng/commit/a6328b01b74873f1738d96694556df3caa1488a2))
- **ci:** Add CI verify workflow, Inno Setup 7.1.1 Windows installer, Capacitor Android APK build, and `pre-commit`/`pre-push` githooks ([e33046f](https://github.com/AlexGalhardo/skatyng/commit/e33046f3bf2f4b9ac86680ab9fca7871770627f5))

### Changed

- **docs:** Update Game Design Document, Art Direction, Architecture, and Roadmap to `v0.2.0` ([890d1dc](https://github.com/AlexGalhardo/skatyng/commit/890d1dcbae1562c3db8f56f867c49ddbc383e384), [1c3e8aa](https://github.com/AlexGalhardo/skatyng/commit/1c3e8aab581863e1d51380cfda22209ac42371e0))

### Fixed

- **bot:** Smooth Expert AI lane carving with hysteresis and lane-settle cooldown ([e8e94e9](https://github.com/AlexGalhardo/skatyng/commit/e8e94e9431dcd959f1aea799241257a1e861d31f))
- **bot:** Eliminate sub-100ms ping-pong reversals while preserving Everest 8,849 m & coin hunting ([53a2f35](https://github.com/AlexGalhardo/skatyng/commit/53a2f3550b81fde1c0f9a4bfe3a9584ad40ff12a))
- **readme:** Replace GitHub-stripped `<video>` tag with rendered gameplay hero poster & player links ([2d21599](https://github.com/AlexGalhardo/skatyng/commit/2d215993a812325864b8a3b2ba817199ad4f3e34))

### Removed

- **media:** Remove redundant 7 MB README GIF in favor of hero poster & 60s MP4 ([1c3e8aa](https://github.com/AlexGalhardo/skatyng/commit/1c3e8aab581863e1d51380cfda22209ac42371e0))

## [0.1.0] - 2026-12-30

### Added

- **core:** Initial playable 3D downhill skateboarding endless runner prototype with Three.js r188, TypeScript 7.1, Tailwind CSS v4, and Bun 1.5
