<div align="center">

<h1>
  <a href="https://alexgalhardo.github.io/skatyng" target="_blank" rel="noopener noreferrer">
    <img src="site/public/favicon.svg" alt="Skatyng icon" width="40" height="40" align="absmiddle" />
    SKATYNG
  </a>
</h1>

<a href="https://github.com/AlexGalhardo/skatyng/releases"><img src="https://img.shields.io/github/v/release/AlexGalhardo/skatyng?include_prereleases&label=version" alt="Version"></a>
<a href="package.json"><img src="https://img.shields.io/badge/bun-1.5+-f9f1e1?logo=bun&logoColor=14151a" alt="Bun 1.5+"></a>
<a href="package.json"><img src="https://img.shields.io/badge/three.js-r188-000000?logo=threedotjs&logoColor=white" alt="Three.js r188"></a>
<a href="package.json"><img src="https://img.shields.io/badge/typescript-7.1-3178C6?logo=typescript&logoColor=white" alt="TypeScript 7.1"></a>
<a href="LICENSE.md"><img src="https://img.shields.io/github/license/AlexGalhardo/skatyng" alt="MIT License"></a>

### 3D Alpine Downhill Skateboard Runner — Drop 8,849 m Down Mount Everest

Free and open source for **Web, Desktop + Steam (macOS, Windows, Linux via Electrobun), and Android Mobile (Capacitor)**.

**[Website](https://alexgalhardo.github.io/skatyng)**<br/>
**[Releases](https://github.com/AlexGalhardo/skatyng/releases)**<br/>
**[Changelog](CHANGELOG.md)**<br/>
**[Game Design Document](docs/gdd.md)**

<br/>

<p align="center">
  <a href="https://alexgalhardo.github.io/skatyng/play/">
    <img src="site/public/media/gameplay-poster.png" alt="Skatyng — 3D Alpine Downhill Skateboard Runner on Mount Everest (click to play live in browser)" width="100%">
  </a>
  <br/>
  <strong>
    <a href="https://alexgalhardo.github.io/skatyng/play/">▶ Play Live in Browser</a>
    &nbsp;•&nbsp;
    <a href="https://alexgalhardo.github.io/skatyng/">🎬 Watch 60s Expert Bot Video</a>
    &nbsp;•&nbsp;
    <a href="site/public/media/expert-bot-gameplay.mp4">⬇ MP4 (9.1 MB)</a>
  </strong>
</p>

</div>

---

## Highlights

- **30° Winding Mountain Descent (8,849 m Everest Goal):** Carve down a steep 30-degree wide 3-lane alpine highway that curves smoothly around mountain switchbacks across 4 transitioning biomes (_Alpine Summit_, _Pine Ridge_, _Sunset Canyon_, _Twilight Valley_).
- **Procedural PBR 3D Graphics (Three.js r188):** Procedural weathered asphalt, alpine snow, striated granite cliffs, cedar planks, clearcoat mountain vans, PMREM sky IBL reflections, ACES Filmic tone mapping, and real-time `PCFSoftShadowMap` shadows.
- **Dynamic Weather & Wildlife:** Randomized 15–30 second weather cycles — _Sunny_, _Cloudy_ (sun appearing and fading behind clouds), _Snowfall_, and _Alpine Rain_ (wet glossy tarmac) — plus flying 3D alpine bird flocks.
- **Gradual Difficulty Ramp & Roguelite Upgrades:** Welcoming 32 km/h warmup scaling smoothly across km milestones to 128 km/h, paired with 5 permanent coin-funded upgrades (_Magnet Coils_, _Score Booster_, _Titanium Shield_, _Aero Springs_, _Turbo Thrusters_) and 5 in-run perks.
- **Everest-Grade Expert AI Bot (`See Bot Playing`):** Watch the dynamic-programming Expert AI bot skate live in your browser (Settings -> _See Bot Playing_) or run thousands of headless benchmark simulations (`bun run bot:benchmark`).
- **Full Controls:** Keyboard (`WASD` / Arrows / `Space` / `E` / `P`), W3C Standard Gamepad (PS4, PS5 DualSense, Xbox, Switch Pro + dual-rumble), and Touch Swipes.

---

## Architecture (Multi-Platform Monorepo)

```text
skatyng/
├── shared/     # Shared 3D renderer, deterministic simulation, AI bot, audio, input, UI, storage
├── web/        # Bun 1.5 web server, browser entry point, and standalone `bun compile` target
├── desktop/    # Native Desktop + Steam build (Electrobun CEF + Bun FFI Steamworks bridge)
├── mobile/     # Native Android build (Capacitor + Haptics + Immersive StatusBar)
├── site/       # GitHub Pages landing site (Astro 7.5.4 -> alexgalhardo.github.io/skatyng)
├── tests/      # Deterministic unit, solvability, storage, gamepad, and AI bot tests
└── docs/       # GDD, architecture, desktop/mobile build studies, and 6,200-run bot benchmarks
```

---

## Quick Start

### Requirements

- **Bun >= 1.5.0** (`bun upgrade`)

### Run Web Dev Server

```bash
bun install
bun run dev
# Open http://localhost:3000/
```

### Build Production Bundle & Native Standalone Binary

```bash
bun run verify     # fmt:check + lint + check + test + build
bun run compile    # Creates standalone native binary at dist/skatyng
./dist/skatyng     # Launches embedded game server and opens browser
```

### Desktop + Steam (Electrobun)

```bash
cd desktop
bun install
bun run dev        # Launches native Electrobun CEF window
```

### Mobile Android (Capacitor)

```bash
cd mobile
bun install
bun run android:add
bun run sync
bun run android:open
```

### Landing Site (Astro 7.5.4)

```bash
cd site
bun install
bun run dev
```

---

## Documentation & Benchmarks

- [Game Design Document](docs/gdd.md)
- [Architecture Overview](docs/architecture.md)
- [Automated Bot Benchmarks (6,200 Runs)](docs/bot-benchmarks.md)
- [Desktop + Steam Port Study (Electrobun vs Electron)](docs/desktop-build.md)
- [Mobile Android Port Study (Capacitor)](docs/mobile-build.md)

---

## Contributing & Community

Please read [CONTRIBUTING.md](CONTRIBUTING.md), [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md), and [SECURITY.md](SECURITY.md) before submitting a pull request.

## License

Released under the [MIT License](LICENSE.md).
